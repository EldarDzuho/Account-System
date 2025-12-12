import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseDb";
import { requireAdmin } from "@/lib/auth/adminGuard";

export async function PATCH(request: NextRequest, { params }: { params: { accountId: string } }) {
  const adminUser = await requireAdmin(request);
  if (adminUser instanceof NextResponse) return adminUser;

  const body = await request.json();
  const { status, name, avatarUrl, balanceDelta, xpDelta } = body ?? {};

  try {
    // Update account
    const updates: any = {};
    if (status) updates.status = status;
    if (name) updates.name = name;
    if (avatarUrl) updates.avatar_url = avatarUrl;

    if (Object.keys(updates).length > 0) {
      await supabaseAdmin
        .from('accounts')
        .update(updates)
        .eq('id', params.accountId);
    }

    // Update balance if specified
    if (balanceDelta) {
      const { data: wallet } = await supabaseAdmin
        .from('coin_wallets')
        .select('balance')
        .eq('account_id', params.accountId)
        .single();

      if (wallet) {
        await supabaseAdmin
          .from('coin_wallets')
          .update({ balance: wallet.balance + balanceDelta })
          .eq('account_id', params.accountId);
      }
    }

    // Update XP if specified
    if (xpDelta) {
      const { data: xpProfile } = await supabaseAdmin
        .from('xp_profiles')
        .select('xp')
        .eq('account_id', params.accountId)
        .single();

      if (xpProfile) {
        await supabaseAdmin
          .from('xp_profiles')
          .update({ xp: xpProfile.xp + xpDelta })
          .eq('account_id', params.accountId);
      }
    }

    // Create audit log
    await supabaseAdmin.from('admin_audit_logs').insert({
      account_id: params.accountId,
      actor_email: adminUser.email!,
      action: "ACCOUNT_UPDATED",
      metadata: body,
    });

    // Fetch updated account with relations
    const [
      { data: account },
      { data: wallet },
      { data: xpProfile },
      { data: memberships }
    ] = await Promise.all([
      supabaseAdmin.from('accounts').select('*').eq('id', params.accountId).single(),
      supabaseAdmin.from('coin_wallets').select('*').eq('account_id', params.accountId).single(),
      supabaseAdmin.from('xp_profiles').select('*').eq('account_id', params.accountId).single(),
      supabaseAdmin
        .from('platform_memberships')
        .select('*, platform:platform_id(*)')
        .eq('account_id', params.accountId),
    ]);

    const fullAccount = {
      ...account,
      wallet: wallet || null,
      xp_profile: xpProfile || null,
      memberships: memberships || [],
    };

    return NextResponse.json({ data: fullAccount });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to update account" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { accountId: string } }) {
  const adminUser = await requireAdmin(request);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    await supabaseAdmin
      .from('accounts')
      .update({
        status: "DELETED",
        is_deleted: true,
      })
      .eq('id', params.accountId);

    // Create audit log
    await supabaseAdmin.from('admin_audit_logs').insert({
      account_id: params.accountId,
      actor_email: adminUser.email!,
      action: "ACCOUNT_DELETED",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
