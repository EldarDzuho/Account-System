import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseDb";
import { requireAdmin } from "@/lib/auth/adminGuard";
import { PLATFORM_CATALOG } from "@/lib/platforms";

async function ensurePlatforms(codes: string[]) {
  const uniqueCodes = [...new Set(codes)].filter(Boolean);
  if (!uniqueCodes.length) return;

  for (const code of uniqueCodes) {
    const platformMeta = PLATFORM_CATALOG.find((platform) => platform.code === code);
    if (!platformMeta) continue;

    const { data: existing } = await supabaseAdmin
      .from('platforms')
      .select('id')
      .eq('code', code)
      .single();

    if (!existing) {
      await supabaseAdmin.from('platforms').insert({
        code,
        name: platformMeta.name,
        type: platformMeta.type,
      });
    }
  }
}

export async function GET(request: NextRequest) {
  const maybeAdmin = await requireAdmin(request);
  if (maybeAdmin instanceof NextResponse) return maybeAdmin;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");
  const status = searchParams.get("status");

  let query = supabaseAdmin
    .from('accounts')
    .select('*')
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(100);

  if (status) {
    query = query.eq('status', status);
  }

  if (search) {
    query = query.or(`email.ilike.%${search}%,name.ilike.%${search}%`);
  }

  const { data: accounts, error } = await query;

  if (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fetch related data separately
  if (accounts && accounts.length > 0) {
    const accountIds = accounts.map(a => a.id);

    const [
      { data: wallets },
      { data: xpProfiles },
      { data: memberships }
    ] = await Promise.all([
      supabaseAdmin.from('coin_wallets').select('*').in('account_id', accountIds),
      supabaseAdmin.from('xp_profiles').select('*').in('account_id', accountIds),
      supabaseAdmin
        .from('platform_memberships')
        .select('*, platform:platform_id(*)')
        .in('account_id', accountIds),
    ]);

    // Merge data
    const enrichedAccounts = accounts.map(account => ({
      ...account,
      wallet: wallets?.find(w => w.account_id === account.id) || null,
      xp_profile: xpProfiles?.find(xp => xp.account_id === account.id) || null,
      memberships: memberships?.filter(m => m.account_id === account.id) || [],
    }));

    return NextResponse.json({ data: enrichedAccounts });
  }

  return NextResponse.json({ data: accounts });
}

export async function POST(request: NextRequest) {
  const adminUser = await requireAdmin(request);
  if (adminUser instanceof NextResponse) return adminUser;

  const body = await request.json();
  const {
    supabaseUserId,
    email,
    name,
    status = "ACTIVE",
    initialBalance = 0,
    platformCodes = [],
  } = body ?? {};
  const numericBalance = Number(initialBalance ?? 0);

  if (!email) {
    return NextResponse.json({ error: "email is required" }, { status: 400 });
  }

  try {
    await ensurePlatforms(platformCodes);
    
    // Create or get Supabase Auth user if supabaseUserId not provided
    let userId = supabaseUserId;
    
    if (!userId) {
      // Create a user in Supabase Auth
      const tempPassword = crypto.randomUUID(); // Random password
      const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          name: name || '',
        },
      });

      if (authError) {
        console.error('Auth user creation error:', authError);
        return NextResponse.json({ error: `Failed to create auth user: ${authError.message}` }, { status: 500 });
      }

      userId = authUser.user.id;
    }
    
    // Create account
    const { data: account, error: accountError } = await supabaseAdmin
      .from('accounts')
      .insert({
        supabase_user_id: userId,
        email,
        name,
        status,
      })
      .select()
      .single();

    if (accountError || !account) {
      console.error('Account creation error:', accountError);
      return NextResponse.json({ error: accountError?.message || 'Failed to create account' }, { status: 500 });
    }

    // Create wallet - try with minimal columns first
    const { data: walletData, error: walletError } = await supabaseAdmin
      .from('coin_wallets')
      .insert({
        account_id: account.id,
      })
      .select();

    if (walletError) {
      console.error('Wallet creation error:', walletError);
    }

    // Update balance if wallet was created and initialBalance is non-zero
    if (walletData && walletData.length > 0 && numericBalance !== 0) {
      await supabaseAdmin
        .from('coin_wallets')
        .update({ balance: numericBalance })
        .eq('account_id', account.id);
    }

    // Create XP profile - try with minimal columns first
    const { error: xpError } = await supabaseAdmin
      .from('xp_profiles')
      .insert({
        account_id: account.id,
      })
      .select();

    if (xpError) {
      console.error('XP profile creation error:', xpError);
    }

    // Create platform memberships
    if (platformCodes.length > 0) {
      const { data: platforms } = await supabaseAdmin
        .from('platforms')
        .select('id, code')
        .in('code', platformCodes);

      if (platforms && platforms.length > 0) {
        await supabaseAdmin.from('platform_memberships').insert(
          platforms.map(p => ({
            account_id: account.id,
            platform_id: p.id,
          }))
        );
      }
    }

    // Create audit log
    await supabaseAdmin.from('admin_audit_logs').insert({
      account_id: account.id,
      actor_email: adminUser.email!,
      action: "ACCOUNT_CREATED",
      metadata: body,
    });

    // Fetch the complete account with relations
    const [
      { data: wallet },
      { data: xpProfile },
      { data: memberships }
    ] = await Promise.all([
      supabaseAdmin.from('coin_wallets').select('*').eq('account_id', account.id).single(),
      supabaseAdmin.from('xp_profiles').select('*').eq('account_id', account.id).single(),
      supabaseAdmin
        .from('platform_memberships')
        .select('*, platform:platform_id(*)')
        .eq('account_id', account.id),
    ]);

    const fullAccount = {
      ...account,
      wallet: wallet || null,
      xp_profile: xpProfile || null,
      memberships: memberships || [],
    };

    return NextResponse.json({ data: fullAccount }, { status: 201 });
  } catch (error) {
    console.error('Account creation failed:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Failed to create account" }, { status: 500 });
  }
}

