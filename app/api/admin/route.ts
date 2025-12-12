import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseDb";
import { requireAdmin } from "@/lib/auth/adminGuard";

export async function GET(request: NextRequest) {
  const adminUser = await requireAdmin(request);
  if (adminUser instanceof NextResponse) return adminUser;

  const [
    { count: accountCount },
    { count: suspendedCount },
    { data: wallets },
    { data: recentActivities }
  ] = await Promise.all([
    supabaseAdmin
      .from('accounts')
      .select('*', { count: 'exact', head: true })
      .eq('is_deleted', false),
    supabaseAdmin
      .from('accounts')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'SUSPENDED'),
    supabaseAdmin
      .from('coin_wallets')
      .select('balance'),
    supabaseAdmin
      .from('activity_events')
      .select(`
        *,
        account:accounts(*),
        platform:platforms(*)
      `)
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  const treasury = wallets?.reduce((sum, w) => sum + (w.balance || 0), 0) || 0;

  return NextResponse.json({
    data: {
      totals: {
        accounts: accountCount || 0,
        suspended: suspendedCount || 0,
        treasury,
      },
      recentActivities: recentActivities || [],
    },
  });
}

