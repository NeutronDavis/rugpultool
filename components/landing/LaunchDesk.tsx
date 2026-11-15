import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Check,
  Headphones,
  LineChart,
  Lock,
  Megaphone,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";

const FEATURES: {
  icon: LucideIcon;
  title: string;
  body: string;
}[] = [
  {
    icon: Headphones,
    title: "24/7 Support & Launch Simulation",
    body: "Round-the-clock assistance with built-in simulation tools to help predict potential launch outcomes and prepare for a successful launch.",
  },
  {
    icon: Wallet,
    title: "Multi-Wallet Generator",
    body: "Generate and manage multiple wallets for flexible token distribution and wallet management, with privacy-focused controls.",
  },
  {
    icon: LineChart,
    title: "Volume & Marketing Automation",
    body: "Automate promotional campaigns and social media advertising to increase visibility, drive engagement, and help your coin gain traction across platforms.",
  },
  {
    icon: Megaphone,
    title: "Social launch kit",
    body: "Generate shareable assets and schedule announcements across X, Telegram, and Discord. Real reach, not automated engagement.",
  },
  {
    icon: Lock,
    title: "Wallet Privacy & Security",
    body: "Advanced wallet-mixing capabilities designed to enhance transaction privacy and protect wallet activity.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy best practices",
    body: "Fresh wallets, RPC hygiene, and clear disclosure. We do not support mixers or obscured fund flows.",
  },
];

const STEPS = [
  {
    title: "Launch the token",
    body: "Configure the coin and launch on a bonding curve with one signed transaction.",
  },
  {
    title: "Publish the allocation",
    body: "Split supply across disclosed wallets and publish lock schedules before buyers enter.",
  },
  {
    title: "Share the launch",
    body: "Use the social kit and live radar to reach real buyers and track real demand.",
  },
  {
    title: "Manage the treasury",
    body: "Run exits through multisig approvals and the sell rules you published upfront.",
  },
];

function CheckRow({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-[13px] leading-relaxed text-base-content/65">
      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/15">
        <Check className="h-2.5 w-2.5 text-primary" strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}

export function LaunchDesk() {
  return (
    <section id="launch-desk" className="border-y border-base-300 bg-base-200/30">
      <div className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
            Launch desk
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance-tight sm:text-3xl">
            Everything you need to launch — with nothing hidden
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-base-content/55">
            A done-with-you launch desk for teams that want speed without the stealth. Every
            allocation, wallet, and sell rule is disclosed before buyers enter.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="badge badge-outline badge-sm border-base-300 text-[10px] uppercase tracking-[0.08em] text-base-content/45">
              No stealth bundling
            </span>
            <span className="badge badge-outline badge-sm border-base-300 text-[10px] uppercase tracking-[0.08em] text-base-content/45">
              No fake volume
            </span>
            <span className="badge badge-outline badge-sm border-base-300 text-[10px] uppercase tracking-[0.08em] text-base-content/45">
              No dump button
            </span>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card card-border bg-base-200/50">
              <div className="card-body gap-3 p-4 sm:p-5">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10">
                  <Icon className="h-4 w-4 text-primary" />
                </span>
                <h3 className="text-sm font-semibold">{title}</h3>
                <p className="text-[13px] leading-relaxed text-base-content/50">{body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="card card-border bg-base-200/50">
            <div className="card-body gap-4 p-4 sm:p-6">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
                  How it works
                </p>
                <h3 className="mt-1.5 text-lg font-semibold">From mint to managed treasury</h3>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {STEPS.map((step, index) => (
                  <div key={step.title} className="flex gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 font-mono text-[10px] text-primary">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-sm font-medium">{step.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-base-content/50">
                        {step.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card card-border bg-base-200/50">
            <div className="card-body gap-3 p-4 sm:p-6">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10">
                <Users className="h-4 w-4 text-primary" />
              </span>
              <h3 className="text-base font-semibold">Collaborate with other traders</h3>
              <p className="text-[13px] leading-relaxed text-base-content/50">
                Open a co-launch room, agree contributions and split terms upfront, and keep the
                record transparent. Equal splits are available when both sides sign off.
              </p>
              <ul className="mt-1 space-y-2.5">
                <CheckRow>Invite a partner by link</CheckRow>
                <CheckRow>Written split terms before funds move</CheckRow>
                <CheckRow>Public contribution and allocation record</CheckRow>
              </ul>
              <a
                href="mailto:support@rugpulltool.dev?subject=Co-launch%20room"
                className="btn btn-outline btn-sm mt-2 w-fit"
              >
                Start a co-launch
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <p className="text-[11px] leading-relaxed text-base-content/35">
                Pooled launches can create legal obligations. Have the terms reviewed before funds
                move.
              </p>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
