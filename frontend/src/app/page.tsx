import Link from "next/link";
import { Activity, ArrowUpRight, LockKeyhole, Shield, type LucideIcon } from "lucide-react";

type PortalCardProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  label: string;
  iconClassName: string;
  iconGlowClassName: string;
  hoverClassName: string;
};

function PortalCard({
  icon: Icon,
  title,
  description,
  label,
  iconClassName,
  iconGlowClassName,
  hoverClassName,
}: PortalCardProps) {
  return (
    <div
      className={[
        "relative overflow-hidden rounded-[32px] border border-slate-800 bg-slate-900/40 p-6 backdrop-blur-md transition-all duration-300",
        "hover:-translate-y-1 hover:shadow-2xl sm:p-8",
        hoverClassName,
      ].join(" ")}
    >
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.12),transparent_40%)] opacity-70" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />

      <div className="relative flex h-full min-h-[280px] flex-col justify-between gap-10">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-4">
            <span className="inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.3em] text-slate-300">
              {label}
            </span>

            <div
              className={[
                "relative flex size-16 items-center justify-center rounded-2xl border border-white/10 bg-slate-950/80",
                iconGlowClassName,
              ].join(" ")}
            >
              <Icon className={["size-8", iconClassName].join(" ")} />
            </div>
          </div>

          <div className="flex size-12 items-center justify-center rounded-full border border-white/10 bg-slate-950/80 text-slate-400 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white">
            <ArrowUpRight className="size-5" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
              {title}
            </h2>
            <p className="max-w-md text-sm leading-7 text-slate-300/80">
              {description}
            </p>
          </div>

          <div className="flex items-center gap-3 text-sm text-slate-400">
            <span className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent" />
            <span>Enter portal</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-50">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.18),transparent_32%),radial-gradient(circle_at_85%_20%,rgba(59,130,246,0.12),transparent_22%),radial-gradient(circle_at_15%_100%,rgba(244,63,94,0.10),transparent_28%)]" />
        <div className="absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-10 top-24 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="absolute left-1/2 top-8 h-56 w-56 -translate-x-1/2 rounded-full bg-cyan-400/10 blur-3xl" />
      </div>

      <Link
        href="/doctor"
        className="absolute top-6 right-6 z-10 flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-cyan-400"
      >
        <LockKeyhole className="size-4" />
        Provider Login
      </Link>

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-6 py-14 sm:px-8 lg:px-10">
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-3 rounded-full border border-cyan-400/15 bg-cyan-400/5 px-4 py-2 text-xs font-medium uppercase tracking-[0.35em] text-cyan-200/80">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400/70" />
              <span className="relative inline-flex size-2.5 rounded-full bg-cyan-300" />
            </span>
            Smart Triage Gateway
          </div>

          <div className="mt-8 space-y-6">
            <h1 className="text-5xl font-semibold tracking-[-0.06em] text-slate-50 sm:text-6xl lg:text-7xl">
              <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                MED-TRIAGE
              </span>
            </h1>
            <p className="mx-auto max-w-2xl text-base leading-8 text-slate-300/80 sm:text-lg">
              One entry point for urgent care coordination. Route citizens into
              instant triage flows or send ASHA workers into the operational hub
              managing local case queues and pharmacy visibility.
            </p>
          </div>
        </section>

        <section className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Link
            href="/citizen"
            className="group block rounded-[32px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            <PortalCard
              icon={Activity}
              title="Citizen Portal"
              description="Direct emergency access. Request medical triage and record symptoms instantly."
              label="Emergency Access"
              iconClassName="text-rose-300"
              iconGlowClassName="shadow-[0_0_40px_rgba(251,113,133,0.22)]"
              hoverClassName="hover:border-rose-400/50 hover:shadow-rose-500/20"
            />
          </Link>

          <Link
            href="/asha"
            className="group block rounded-[32px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            <PortalCard
              icon={Shield}
              title="ASHA Worker Hub"
              description="Secure login for health workers. View local triage queues and update pharmacy radar."
              label="Field Operations"
              iconClassName="text-cyan-300"
              iconGlowClassName="shadow-[0_0_40px_rgba(34,211,238,0.22)]"
              hoverClassName="hover:border-cyan-500/50 hover:shadow-cyan-500/20"
            />
          </Link>
        </section>
      </div>
    </main>
  );
}
