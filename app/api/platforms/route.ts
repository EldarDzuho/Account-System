import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseDb";
import { requirePlatform } from "@/lib/auth/platformGuard";
import { PLATFORM_CATALOG } from "@/lib/platforms";
import { randomUUID } from "crypto";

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
        id: randomUUID(),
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
  const { accountId, eventType, metadata, xpChange = 0, coinsChange = 0, tokensChange = 0 } = body ?? {};

  if (!accountId || !eventType) {
    return NextResponse.json({ error: "accountId and eventType are required" }, { status: 400 });
  }

  const platformData = await ensurePlatform(platform.code);
  if (!platformData) {
    return NextResponse.json({ error: "Invalid platform" }, { status: 400 });
  }

  try {
    // Create activity event - use 'OTHER' as the event type since custom types aren't in the enum
    const { data: activity, error: activityError } = await supabaseAdmin
      .from('activity_events')
      .insert({
        account_id: accountId,
        platform_id: platformData.id,
        event_type: 'OTHER', // Custom event types stored in metadata
        coins_delta: coinsChange,
        tokens_delta: tokensChange,
        xp_delta: xpChange,
        metadata: { ...metadata, original_event_type: eventType },
      })
      .select()
      .single();

    if (activityError) {
      console.error('Activity insert error:', activityError);
    }

    // Update wallet if coins or tokens changed
    if (coinsChange !== 0 || tokensChange !== 0) {
      const { data: wallet } = await supabaseAdmin
        .from('coin_wallets')
        .select('coins_balance, tokens_balance')
        .eq('account_id', accountId)
        .single();

      if (wallet) {
        const updates: any = {};
        if (coinsChange !== 0) {
          updates.coins_balance = (wallet.coins_balance || 0) + coinsChange;
        }
        if (tokensChange !== 0) {
          updates.tokens_balance = (wallet.tokens_balance || 0) + tokensChange;
        }
        
        await supabaseAdmin
          .from('coin_wallets')
          .update(updates)
          .eq('account_id', accountId);
      }
    }

    // Update XP if changed
    if (xpChange !== 0) {
      const { data: xpProfile } = await supabaseAdmin
        .from('xp_profiles')
        .select('xp_total, xp_current_level, xp_next_level, level')
        .eq('account_id', accountId)
        .single();

      if (xpProfile) {
        const newXpTotal = (xpProfile.xp_total || 0) + xpChange;
        let newXpCurrentLevel = (xpProfile.xp_current_level || 0) + xpChange;
        let newLevel = xpProfile.level || 1;
        let newXpNextLevel = xpProfile.xp_next_level || 1000;
        
        // Check for level up
        while (newXpCurrentLevel >= newXpNextLevel) {
          newXpCurrentLevel -= newXpNextLevel;
          newLevel += 1;
          newXpNextLevel = newLevel * 1000; // Each level requires level * 1000 XP
        }
        
        await supabaseAdmin
          .from('xp_profiles')
          .update({ 
            xp_total: newXpTotal,
            xp_current_level: newXpCurrentLevel,
            xp_next_level: newXpNextLevel,
            level: newLevel,
          })
          .eq('account_id', accountId);
      }
    }

    return NextResponse.json({ 
      success: true,
      data: activity,
      rewards: {
        coins: coinsChange,
        tokens: tokensChange,
        xp: xpChange
      }
    });
  } catch (error) {
    console.error('Platform activity error:', error);
    return NextResponse.json({ error: "Failed to record activity" }, { status: 500 });
  }
}

