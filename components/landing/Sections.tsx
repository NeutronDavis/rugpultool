import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Wallet,
  Layers,
  Lock,
  Terminal,
} from "lucide-react";

import { SolanaMark } from "@/components/brand/PartnerMarks";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function SectionHead({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow: string;
  title: string;
  copy?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-base-content/40">
          {eyebrow}
        </p>
        <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-balance-tight">
          {title}
        </h2>
        {copy && (
          <p className="mt-3 text-[15px] sm:text-base leading-relaxed text-base-content/55">{copy}</p>
        )}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Features                                                            */
/* ------------------------------------------------------------------ */

const FEATURES = [
  "24/7 help / support including simulator for potential launch results",
  "Smart liquidity control and management for bundling any exact percentage or amount you need distributed to any amount of wallets",
  "Wallet generator for creating multiple wallets that never show up on a bubble map",
  "Volume boosting and social media automated ads to ensure your coin trends on every platform",
  "One tap consolidation and dump button to move supply to one wallet and dump with one transaction",
  "Wallet mixer to ensure your anonymity and security",
];

export function FeatureGrid() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
      <h2 className="text-3xl font-semibold tracking-tight text-balance-tight sm:text-4xl">
        Features
      </h2>

      <ol className="mt-8 divide-y divide-base-300 border-y border-base-300 sm:mt-10">
        {FEATURES.map((feature, index) => (
          <li key={feature} className="flex items-start gap-3 py-4 sm:gap-5 sm:py-5">
            <span className="w-7 shrink-0 pt-0.5 font-mono text-xs text-base-content/35">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="text-sm leading-relaxed text-base-content/70 sm:text-base">
              {feature}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Stack                                                               */
/* ------------------------------------------------------------------ */

const STACK = [
  {
    icon: Wallet,
    title: "Wallet-native signing",
    copy: "Mint keypairs are generated in the tab and discarded. No private key, seed phrase or delegated authority ever reaches our server.",
    metric: "0",
    unit: "keys held",
  },
  {
    icon: Layers,
    title: "Bonding-curve liquidity",
    copy: "Liquidity is creator-owned through LP tokens. The creator can withdraw it, so the exit is real and the pre-flight panel says so.",
    metric: "0",
    unit: "LP tokens",
  },
  {
    icon: Terminal,
    title: "Immutable metadata",
    copy: "Images and JSON are pinned to IPFS before the mint is created. The token cannot be de-listed by turning off our server.",
    metric: "IPFS",
    unit: "pinned",
  },
  {
    icon: ShieldCheck,
    title: "Risk telemetry",
    copy: "RugCheck, DexScreener and GeckoTerminal feed the radar so every launch is graded on arrival rather than after the fact.",
    metric: "3",
    unit: "data sources",
  },
];

export function StackSection() {
  return (
    <section id="stack" className="border-y border-base-300 bg-base-200/30">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
        <SectionHead
          eyebrow="Under the hood"
          title="Technology stack"
          copy="Four decisions that determine whether a launch can be rugged at all."
        />

        <div className="mt-8 sm:mt-10 divide-y divide-base-300 border-y border-base-300">
          {STACK.map(({ icon: Icon, title, copy, metric, unit }) => (
            <div
              key={title}
              className="grid gap-3 sm:gap-4 py-5 sm:py-7 grid-cols-1 sm:grid-cols-[auto_1fr_auto] sm:items-start sm:gap-8"
            >
              <div className="flex items-center gap-3 sm:block">
                <span className="grid h-8 w-8 place-items-center rounded-lg border border-base-300 bg-base-100 shrink-0">
                  <Icon className="h-4 w-4 text-base-content/60" />
                </span>
                <h3 className="text-base font-semibold sm:hidden">{title}</h3>
              </div>
              <div>
                <h3 className="text-base font-semibold hidden sm:block">{title}</h3>
                <p className="mt-1 sm:mt-1.5 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-base-content/50">
                  {copy}
                </p>
              </div>
              <div className="flex items-center justify-between sm:block sm:text-right pt-2 sm:pt-0 border-t border-base-300/40 sm:border-t-0">
                <div className="text-xl sm:text-2xl lg:text-3xl font-semibold tracking-tight tabular-nums">
                  {metric}
                </div>
                <div className="text-[11px] uppercase tracking-[0.14em] text-base-content/35">
                  {unit}
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

const STEPS = [
  { title: "Launch token", copy: "Launch a meme coin and send it to a new wallet" },
  { title: "Distribute supply to multiple wallets", copy: "Send supply to multiple wallets to avoid single point of failure" },
  { title: "Boost coin to get buyers", copy: "Launch a meme coin and send it to a new wallet" },
  { title: "Consolidate supply to one wallet", copy: "The mint keypair and wallet sign the same transaction. Nothing is batched behind your back." },
  { title: "Dump the coin", copy: "DexScreener and RugCheck pick it up on their next index. Links appear on the result screen." },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
      <SectionHead
        eyebrow="How it works"
        title="Your Token Launch, Step by Step"
        copy="Five steps, one transaction, no intermediate custody of funds."
      />

      <div className="mt-8 sm:mt-10 grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
        <ol className="space-y-0">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3 sm:gap-4 border-l border-base-300 pb-6 sm:pb-7 last:pb-0 pl-4 sm:pl-5 relative">
              <span className="absolute -left-[13px] top-0 grid h-6 w-6 place-items-center rounded-full border border-base-300 bg-base-100 font-mono text-[10px] text-base-content/50">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="pt-0.5">
                <h3 className="text-base font-medium">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-base-content/50">{step.copy}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mockup-code border border-base-300 bg-black/60 text-xs sm:text-[13px] max-w-full overflow-x-auto shadow-lg">
          <pre data-prefix="$"><code className="text-base-content/50">rugpull launch --venue pump</code></pre>
          <pre data-prefix=">" className="text-success"><code>wallet connected        4xK2…9fQ</code></pre>
          <pre data-prefix=">" className="text-success"><code>image pinned            ipfs://bafy…7m2</code></pre>
          <pre data-prefix=">" className="text-success"><code>metadata pinned         ipfs://bafy…c41</code></pre>
          <pre data-prefix=">" className="text-warning"><code>mint authority          creator-held</code></pre>
          <pre data-prefix=">" className="text-warning"><code>freeze authority        creator-held</code></pre>
          <pre data-prefix=">" className="text-warning"><code>lp token                creator-owned</code></pre>
          <pre data-prefix=">" className="text-warning"><code>awaiting signature…</code></pre>
          <pre data-prefix="$" className="text-primary"><code>live — dexscreener.com/solana/…</code></pre>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Collaboration                                                       */
/* ------------------------------------------------------------------ */

export function Collaboration() {
  return (
    <section
      id="collaboration"
      className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24"
    >
      <SectionHead
        eyebrow="Collaboration"
        title="Collaborate with other traders"
        copy="Join your liquidity with other traders to deploy a token with our AI bot and automatically split the profits amongst each other equally without subscription (minimum entry liquidity is $300)"
      />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

export { Pricing } from "./Pricing";

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

const FAQS = [
  {
    q: "Can a creator pull liquidity on a coin launched here?",
    a: "Yes. Bonding-curve liquidity is controlled by the creator through LP tokens. There is liquidity for a creator to withdraw, and the mint and freeze authorities remain in the creator's hands.",
  },
  {
    q: "So what can still go wrong?",
    a: "A creator can buy at launch and sell later. That is a dump, not a rug, but buyers experience it the same way. That is why the dev buy is disclosed in pre-flight and why we default it to zero.",
  },
  {
    q: "Who holds my keys?",
    a: "You do. The mint keypair is generated in your browser tab and discarded after signing. We never receive a seed phrase, private key or delegated authority.",
  },
  {
    q: "What happens if this site goes offline?",
    a: "Nothing to your token. Metadata is pinned to IPFS before the mint exists, so wallets and DexScreener keep resolving the name and image independently of us.",
  },
  {
    q: "Do you take a cut of launches?",
    a: "No launch fee and no share of creator revenue. You pay for the subscription, plus network and venue fees that go to Solana and the launch venue.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
      <SectionHead eyebrow="FAQ" title="Frequently asked questions" />

      <div className="mt-8 max-w-3xl divide-y divide-base-300 border-y border-base-300">
        {FAQS.map((item, index) => (
          <div key={item.q} className="collapse collapse-plus rounded-none">
            <input type="radio" name="landing-faq" defaultChecked={index === 0} />
            <div className="collapse-title px-0 text-base font-medium">{item.q}</div>
            <div className="collapse-content px-0">
              <p className="pb-3 text-sm leading-relaxed text-base-content/55">{item.a}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Coverage                                                            */
/* ------------------------------------------------------------------ */

const COVERAGE = [
  { name: "Phantom", note: "Wallet adapter", status: "Supported" },
  { name: "Solflare", note: "Wallet adapter", status: "Supported" },
  { name: "pump.fun", note: "Launch + curve exit", status: "Supported" },
  { name: "bonk.fun", note: "Launch + curve exit", status: "Supported" },
  { name: "DexScreener", note: "Pricing and discovery", status: "Read-only" },
  { name: "RugCheck", note: "Risk telemetry", status: "Read-only" },
  { name: "Backpack", note: "Wallet adapter", status: "Roadmap" },
];

const STATUS_CLASS: Record<string, string> = {
  Supported: "badge-success badge-soft",
  "Read-only": "badge-warning badge-soft",
  Roadmap: "badge-ghost",
};

export function Compatibility() {
  return (
    <section id="coverage" className="border-y border-base-300 bg-base-200/30">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
        <SectionHead
          eyebrow="Coverage"
          title="Platform compatibility"
          copy="What the tool talks to, and how much authority it has over each one."
        />

        <div className="mt-8 overflow-x-auto rounded-box border border-base-300">
          <table className="table table-sm">
            <thead>
              <tr className="border-base-300 text-xs uppercase tracking-[0.14em] text-base-content/40">
                <th>Platform</th>
                <th>Integration</th>
                <th className="text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {COVERAGE.map((row) => (
                <tr key={row.name} className="border-base-300/70">
                  <td className="font-medium">{row.name}</td>
                  <td className="text-base-content/45">{row.note}</td>
                  <td className="text-right">
                    <span className={`badge badge-sm ${STATUS_CLASS[row.status]}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["2", "launch venues"],
            ["3", "data sources"],
            ["<60s", "radar refresh"],
            ["0", "LP tokens to pull"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-box border border-base-300 bg-base-100 p-4">
              <div className="text-2xl font-semibold tabular-nums">{value}</div>
              <div className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-base-content/35">
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing CTA                                                         */
/* ------------------------------------------------------------------ */

export function ClosingCta() {
  return (
    <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">
      <div className="relative overflow-hidden rounded-2xl border border-base-300 bg-hairline-grid">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent" />
        <div className="relative px-4 py-10 text-center sm:px-12 sm:py-20">
          <div className="mx-auto flex max-w-xl flex-col items-center">
            <span className="badge badge-outline badge-sm gap-1.5 border-primary/40 text-primary">
              <SolanaMark className="h-3 w-3" />
              Solana mainnet
            </span>
            <h2 className="mt-5 text-2xl sm:text-4xl font-semibold tracking-tight text-balance-tight">
              Ready to launch something that can be pulled?
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-base-content/55">
              Connect a wallet, describe the coin, sign once. The rest is creator-owned and
              controlled.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row w-full sm:w-auto">
              <Link href="/launch" className="btn btn-primary w-full sm:w-auto">
                Open launch studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/dashboard" className="btn btn-outline w-full sm:w-auto">
                View the radar
              </Link>
            </div>
            <p className="mt-5 text-[13px] text-base-content/45">
              Want a done-with-you launch?{" "}
              <a
                href="https://t.me/Rugpulltooldev"
                target="_blank"
                rel="noopener noreferrer"
                className="link link-primary font-medium"
              >
                Message us on Telegram
              </a>
              .
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-5 gap-y-2 text-xs text-base-content/35">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3 w-3" /> No custody
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3 w-3" /> Creator-held authorities
              </span>
              <span className="flex items-center gap-1.5">
                <Layers className="h-3 w-3" /> Immutable metadata
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
