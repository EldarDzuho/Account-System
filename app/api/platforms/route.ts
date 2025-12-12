import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseDb";
import { requirePlatform } from "@/lib/auth/platformGuard";
import { PLATFORM_CATALOG } from "@/lib/platforms";

async function ensurePlatform(code: string) {
  const meta = PLATFORM_CATALOG.find((p) => p.code === code);
  if (!meta) return null;

  const { data: existing } = await supabaseAdmin
    .from('platforms')
    .select('id')
    .eq('code', code)
    .single();

  if (!existing) {
    const { data: newPlatform } = await supabaseAdmin
      .from('platforms')
      .insert({
        code,
        name: meta.name,
        type: meta.type,
      })
      .select()
      .single();
    return newPlatform;
  }

  return existing;
}

export async function POST(request: NextRequest) {
  const platform = requirePlatform(request);
  if (platform instanceof NextResponse) return platform;

  const body = await request.json();
  const { accountId, eventType, metadata, xpChange = 0, coinsChange = 0 } = body ?? {};

  if (!accountId || !eventType) {
    return NextResponse.json({ error: "accountId and eventType are required" }, { status: 400 });
  }

  const platformData = await ensurePlatform(platform.code);
  if (!platformData) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  }

  try {
    // Create activity event
    const { data: activity } = await supabaseAdmin
      .from('activity_events')
      .insert({
        account_id: accountId,
        platform_id: platformData.id,
        event_type: eventType,
        coins_change: coinsChange,
        xp_change: xpChange,
        metadata,
      })
      .select()
      .single();

    // Update wallet if coins changed
    if (coinsChange !== 0) {
      const { data: wallet } = await supabaseAdmin
        .from('coin_wallets')
        .select('balance')
        .eq('account_id', accountId)
        .single();

      if (wallet) {
        await supabaseAdmin
          .from('coin_wallets')
          .update({ balance: wallet.balance + coinsChange })
          .eq('account_id', accountId);
      }
    }

    // Update XP if changed
    if (xpChange !== 0) {
      const { data: xpProfile } = await supabaseAdmin
        .from('xp_profiles')
        .select('xp, level')
        .eq('account_id', accountId)
        .single();

      if (xpProfile) {
        const newXp = xpProfile.xp + xpChange;
        const newLevel = Math.floor(newXp / 1000) + 1; // Simple level calculation
        
        await supabaseAdmin
          .from('xp_profiles')
          .update({ 
            xp: newXp,
            level: newLevel,
          })
          .eq('account_id', accountId);
      }
    }

    return NextResponse.json({ data: activity });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to record activity" }, { status: 500 });
  }
}

