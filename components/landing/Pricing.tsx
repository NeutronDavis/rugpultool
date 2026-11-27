import Link from "next/link";
import { Check } from "lucide-react";

import { SolanaMark } from "@/components/brand/PartnerMarks";
import { LiveSolPrice } from "@/components/landing/LiveSolPrice";
import { PLANS } from "@/lib/plans";

/**
 * "Start with a launch plan" — two paid plans, priced in live SOL.
 * Choosing a plan starts the sign-in → Solana Pay checkout flow.
 */
export function Pricing() {
  return (
    <section id="pricing" className="border-y border-base-300 bg-base-200/30">
      <div className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
            Self-serve plans
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance-tight sm:text-3xl">
            Start with a launch plan
          </h2>
          <p className="mt-3 text-sm text-base-content/55">
            Two plans. Pay in SOL at the live rate.
          </p>
          <p className="mt-2 text-sm text-primary/80">
            Unlock launch and position controls.{" "}
            <a
              href="https://t.me/Rugpulltooldev"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline underline-offset-2 hover:no-underline"
            >
              Need a done-with-you launch?
            </a>
          </p>
        </div>

        <div className="mt-8 flex items-center justify-center gap-3">
          <span className="text-[11px] text-base-content/40">Display prices in</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/15 px-3 py-1.5 text-[11px] font-medium text-primary ring-1 ring-primary/40">
            <SolanaMark className="h-3 w-3" />
            Live SOL
          </span>
        </div>

        <div className="mx-auto mt-8 grid max-w-4xl gap-4 lg:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              key={plan.code}
              className={`card card-border relative h-full ${
                plan.highlight
                  ? "border-primary/60 bg-base-200 shadow-[0_0_60px_-20px_rgb(255_43_43/0.5)]"
                  : "bg-base-200/50"
              }`}
            >
              {plan.badge && (
                <span className="badge badge-primary badge-sm absolute right-3 top-3 uppercase tracking-[0.08em]">
                  {plan.badge}
                </span>
              )}

              <div className="card-body gap-0 p-6">
                <div className="text-center">
                  <h3 className="text-lg font-semibold tracking-tight">{plan.name}</h3>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-base-content/35">
                    {plan.termDays} days
                  </p>
                </div>

                <div className="mt-5">
                  <LiveSolPrice usd={plan.usd} />
                </div>

                <p className="mt-4 text-center text-[13px] text-base-content/50">{plan.blurb}</p>

                <ul className="mt-6 divide-y divide-base-300/60">
                  {plan.features.map((feature) => (
                    <li key={feature.label} className="flex items-center gap-3 py-2.5 text-[13px]">
                      <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-primary/15">
                        <Check className="h-2.5 w-2.5 text-primary" strokeWidth={3} />
                      </span>
                      <span className="text-base-content/75">{feature.label}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={`/checkout?plan=${plan.code.toLowerCase()}`}
                  className={`btn btn-block mt-6 ${
                    plan.highlight ? "btn-primary" : "btn-outline"
                  }`}
                >
                  Get {plan.name}
                </Link>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-5 text-center text-[11px] text-base-content/30">
          Prices are quoted in SOL from the live rate and locked for 20 minutes at checkout.
          You&apos;ll sign in before paying. Network fees are separate.
        </p>
      </div>
    </section>
  );
}
