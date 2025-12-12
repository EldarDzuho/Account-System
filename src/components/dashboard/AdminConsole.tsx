"use client";

import { useEffect, useMemo, useState, FormEvent } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, BadgeCheck, Loader2, RefreshCcw, Shield, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { PLATFORM_CATALOG } from "@/lib/platforms";

type AccountRecord = {
  id: string;
  email: string;
  name?: string | null;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  createdAt: string;
  wallet?: { balance: number } | null;
  xpProfile?: { xp: number } | null;
  memberships: { platform: { code: string; name: string } }[];
};

type ActivityRecord = {
  id: string;
  summary: string;
  createdAt: string;
  platform?: { code: string } | null;
  account?: { email: string } | null;
};

const statusPills: Record<AccountRecord["status"], string> = {
  ACTIVE: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30",
  SUSPENDED: "text-amber-300 bg-amber-500/10 border-amber-500/30",
  DELETED: "text-rose-300 bg-rose-500/10 border-rose-500/30",
};

const adminHeader = new Headers({ "x-admin-email": (process.env.NEXT_PUBLIC_DEFAULT_ADMIN ?? "eldardzuho2000@gmail.com") });

export default function AdminConsole() {
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [metrics, setMetrics] = useState({ accounts: 0, suspended: 0, treasury: 0 });
  const [loading, setLoading] = useState(true);
  const [formState, setFormState] = useState({
    supabaseUserId: "",
    email: "",
    name: "",
    initialBalance: 0,
    platformCodes: [] as string[],
  });
  const [message, setMessage] = useState<string | null>(null);

  const fetchAccounts = async () => {
    const res = await fetch("/api/accounts", { headers: adminHeader, cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load accounts");
    const data = await res.json();
    setAccounts(data.data ?? []);
  };

  const fetchAdminSnapshot = async () => {
    const res = await fetch("/api/admin", { headers: adminHeader, cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load admin metrics");
    const payload = await res.json();
    setMetrics(payload.data?.totals ?? metrics);
    setActivities(payload.data?.recentActivities ?? []);
  };

  const bootstrap = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchAccounts(), fetchAdminSnapshot()]);
    } catch (error) {
      console.error(error);
      setMessage("Unable to load data. Ensure admin headers are configured.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    const response = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...Object.fromEntries(adminHeader.entries()) },
      body: JSON.stringify(formState),
    });

    if (!response.ok) {
      const payload = await response.json();
      setMessage(payload.error ?? "Failed to create account");
      return;
    }

    setFormState({ supabaseUserId: "", email: "", name: "", initialBalance: 0, platformCodes: [] });
    setMessage("Account created");
    await bootstrap();
  };

  const togglePlatform = (code: string) => {
    setFormState((prev) => ({
      ...prev,
      platformCodes: prev.platformCodes.includes(code)
        ? prev.platformCodes.filter((c) => c !== code)
        : [...prev.platformCodes, code],
    }));
  };

  const handleStatusChange = async (accountId: string, nextStatus: AccountRecord["status"]) => {
    await fetch(`/api/accounts/${accountId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...Object.fromEntries(adminHeader.entries()) },
      body: JSON.stringify({ status: nextStatus }),
    });
    await bootstrap();
  };

  const overviewCards = useMemo(
    () => [
      {
        label: "Accounts",
        value: metrics.accounts,
        icon: BadgeCheck,
        accent: "from-emerald-500/40 to-emerald-500/10",
      },
      {
        label: "Suspended",
        value: metrics.suspended,
        icon: Shield,
        accent: "from-amber-500/40 to-amber-500/10",
      },
      {
        label: "Treasury",
        value: metrics.treasury.toLocaleString(),
        icon: Wallet,
        accent: "from-sky-500/40 to-sky-500/10",
      },
    ],
    [metrics],
  );

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-white/60">Control Plane</p>
          <h1 className="text-4xl font-semibold text-white">Saraya Admin</h1>
        </div>
        <button
          type="button"
          onClick={bootstrap}
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm text-white hover:border-white"
        >
          <RefreshCcw className="h-4 w-4" />
          Refresh
        </button>
      </header>

      {message && <p className="text-sm text-amber-300">{message}</p>}

      <section className="grid gap-6 md:grid-cols-3">
        {overviewCards.map((card) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, translateY: 12 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ duration: 0.3 }}
            className={cn(
              "rounded-3xl border border-white/10 bg-white/5 p-5 shadow-card backdrop-blur",
              "bg-gradient-to-br",
              card.accent,
            )}
          >
            <card.icon className="h-6 w-6 text-white/80" />
            <p className="mt-4 text-sm text-white/70">{card.label}</p>
            <p className="text-3xl font-semibold text-white">{card.value}</p>
          </motion.div>
        ))}
      </section>

      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-slate-950/60 p-6 shadow-card backdrop-blur">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Accounts</h2>
              {loading && <Loader2 className="h-4 w-4 animate-spin text-white/60" />}
            </div>
            <div className="mt-6 divide-y divide-white/5">
              {accounts.map((account) => (
                <div key={account.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">{account.name ?? "Unnamed"}</p>
                      <p className="text-sm text-white/60">{account.email}</p>
                    </div>
                    <span className={cn("rounded-full border px-3 py-1 text-xs", statusPills[account.status])}>
                      {account.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-white/70">
                    <span>Coins: {account.wallet?.balance ?? 0}</span>
                    <span>XP: {account.xpProfile?.xp ?? 0}</span>
                    <div className="flex flex-wrap gap-1">
                      {account.memberships.map((membership) => (
                        <span key={membership.platform.code} className="rounded-full bg-white/5 px-2 py-1 text-xs">
                          {membership.platform.code}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-white/60">
                    {account.status !== "ACTIVE" && (
                      <button onClick={() => handleStatusChange(account.id, "ACTIVE")} className="underline">
                        Mark Active
                      </button>
                    )}
                    {account.status !== "SUSPENDED" && (
                      <button onClick={() => handleStatusChange(account.id, "SUSPENDED")} className="underline">
                        Suspend
                      </button>
                    )}
                    {account.status !== "DELETED" && (
                      <button onClick={() => handleStatusChange(account.id, "DELETED")} className="underline">
                        Soft Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {!accounts.length && !loading && <p className="py-10 text-center text-sm text-white/50">No accounts yet.</p>}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-card backdrop-blur"
          >
            <h2 className="text-xl font-semibold">Create Account</h2>
            <div className="mt-4 grid gap-4">
              <input
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm focus:border-brand.primary focus:outline-none"
                placeholder="Supabase user id (optional)"
                value={formState.supabaseUserId}
                onChange={(e) => setFormState((prev) => ({ ...prev, supabaseUserId: e.target.value }))}
              />
              <input
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm focus:border-brand.primary focus:outline-none"
                placeholder="Email"
                type="email"
                value={formState.email}
                onChange={(e) => setFormState((prev) => ({ ...prev, email: e.target.value }))}
                required
              />
              <input
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm focus:border-brand.primary focus:outline-none"
                placeholder="Display name"
                value={formState.name}
                onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
              />
              <label className="text-xs uppercase tracking-[0.3em] text-white/50">Initial Balance</label>
              <input
                type="number"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm focus:border-brand.primary focus:outline-none"
                value={formState.initialBalance}
                onChange={(e) => setFormState((prev) => ({ ...prev, initialBalance: Number(e.target.value) }))}
              />
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">Platforms</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {PLATFORM_CATALOG.map((platform) => (
                    <button
                      key={platform.code}
                      type="button"
                      onClick={() => togglePlatform(platform.code)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs",
                        formState.platformCodes.includes(platform.code)
                          ? "border-brand.primary bg-brand.primary/20"
                          : "border-white/20",
                      )}
                    >
                      {platform.code}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand.primary to-brand.accent px-4 py-3 text-sm font-semibold uppercase tracking-wider"
            >
              Create Account
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </form>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-card backdrop-blur">
            <h2 className="text-xl font-semibold">Activity</h2>
            <div className="mt-4 space-y-3">
              {activities.map((activity) => (
                <div key={activity.id} className="rounded-2xl border border-white/5 bg-black/20 p-4">
                  <p className="text-sm font-medium text-white">
                    {activity.summary}
                    <span className="ml-2 text-xs text-white/50">{activity.platform?.code ?? "SYSTEM"}</span>
                  </p>
                  <p className="text-xs text-white/60">{activity.account?.email ?? "n/a"}</p>
                  <p className="text-[11px] text-white/40">
                    {new Date(activity.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
              {!activities.length && <p className="py-6 text-center text-sm text-white/50">No activity captured.</p>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
