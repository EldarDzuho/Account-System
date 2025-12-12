import Link from "next/link";
import { ArrowRight, ShieldCheck, Users, Zap } from "lucide-react";

const featureCards = [
  {
    icon: ShieldCheck,
    label: "Supabase Native",
    description: "Auth, storage, and auditing stay in sync with your Supabase project.",
  },
  {
    icon: Users,
    label: "Unified Accounts",
    description: "Control wallets, XP, and platform entitlements from one surface.",
  },
  {
    icon: Zap,
    label: "Realtime Signals",
    description: "Activity events stream into the dashboard for high-signal monitoring.",
  },
];

export default function LandingPage() {
  return (
    <main className="px-6 py-16 md:px-12 lg:px-24">
      <section className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-8">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-1 text-xs uppercase tracking-[0.35em] text-white/70">
            Saraya Accounts OS
          </p>
          <h1 className="text-4xl font-semibold leading-tight text-white md:text-5xl lg:text-6xl">
            Orchestrate every customer experience through one account graph.
          </h1>
          <p className="text-lg text-white/70 md:text-xl">
            The Saraya Accounts console merges Supabase auth, Prisma data, and platform webhooks into one
            auditable workspace. Built for ops teams that need velocity without sacrificing governance.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/admin"
              className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-brand.primary to-brand.accent px-6 py-3 text-sm font-semibold uppercase tracking-wide text-white transition hover:shadow-lg hover:shadow-brand.primary/40"
            >
              Enter Console
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <span className="text-sm text-white/60">Supabase linked · SOC2 ready · Deploy via Coolify</span>
          </div>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-card backdrop-blur">
          <div className="grid gap-6">
            {featureCards.map(({ icon: Icon, label, description }) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-slate-900/40 p-5">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand.primary/60 to-brand.accent/60 text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="text-base font-semibold text-white">{label}</p>
                </div>
                <p className="mt-3 text-sm text-white/70">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
