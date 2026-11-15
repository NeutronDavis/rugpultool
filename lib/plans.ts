/**
 * Single source of truth for package pricing.
 *
 * Two paid plans only:
 *   - TWO_MONTH: $350 total for a 60-day term.
 *   - LIFETIME:  $2,000 one-time, no expiry.
 *
 * The USD amount is the anchor. The SOL amount is quoted from the live rate
 * (see lib/rates.ts) at checkout and displayed live on the landing page.
 */

export type PlanFeature = { label: string; included: boolean };

export const PAID_PLANS = ["TWO_MONTH", "LIFETIME"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

export type PlanPackage = {
  code: PaidPlan;
  name: string;
  usd: number;
  /** Number of days of access, or null for lifetime. */
  termDays: number | null;
  badge?: string;
  highlight?: boolean;
  blurb: string;
  features: PlanFeature[];
};

export const PLANS: PlanPackage[] = [
  {
    code: "TWO_MONTH",
    name: "2-Month",
    usd: 350,
    termDays: 60,
    blurb: "60 days of full access.",
    features: [
      { label: "Full launch desk access", included: true },
      { label: "Launch simulator and 24/7 support", included: true },
      { label: "Transparent allocation manager", included: true },
      { label: "Live radar and social launch kit", included: true },
      { label: "Treasury controls and co-launch room", included: true },
      { label: "60 days of access, then renew", included: true },
    ],
  },
  {
    code: "LIFETIME",
    name: "Lifetime",
    usd: 2000,
    termDays: null,
    badge: "Best value",
    highlight: true,
    blurb: "One payment, no renewals.",
    features: [
      { label: "Everything in the 2-Month plan", included: true },
      { label: "One-time payment, no renewals", included: true },
      { label: "Lifetime access to the launch desk", included: true },
      { label: "Price locked for life", included: true },
      { label: "Direct line to the launch operator", included: true },
    ],
  },
];

/** Compact list for the paywall and other summaries. */
export const PLAN_PRICES: { code: PaidPlan; name: string; usd: number; note: string }[] =
  PLANS.map((plan) => ({
    code: plan.code,
    name: plan.name,
    usd: plan.usd,
    note: plan.termDays ? `${plan.termDays}-day access` : "lifetime access",
  }));

/* ------------------------------------------------------------------ */
/* Billing helpers — shared by the pricing UI and the checkout server. */
/* ------------------------------------------------------------------ */

export const PLAN_RANK: Record<"FREE" | PaidPlan, number> = {
  FREE: 0,
  TWO_MONTH: 1,
  LIFETIME: 2,
};

/** The 2-Month plan is time-boxed; Lifetime never expires. */
export const TWO_MONTH_DURATION_DAYS = 60;

export function normalizePaidPlan(value: string | null | undefined): PaidPlan | null {
  if (!value) return null;
  const upper = value.trim().toUpperCase().replace(/[-\s]+/g, "_");
  return (PAID_PLANS as readonly string[]).includes(upper) ? (upper as PaidPlan) : null;
}

export function isPaidPlan(value: string | null | undefined): value is PaidPlan {
  return normalizePaidPlan(value) !== null;
}

export function planUsd(plan: PaidPlan): number {
  return PLANS.find((entry) => entry.code === plan)?.usd ?? 0;
}

export function planDisplayName(plan: PaidPlan): string {
  return PLANS.find((entry) => entry.code === plan)?.name ?? plan;
}

/** A live paid plan is anything above FREE whose expiry has not passed. */
export function isLivePlan(
  plan: "FREE" | PaidPlan | string,
  planExpiresAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  if (plan === "FREE" || !plan) return false;
  if (!planExpiresAt) return true; // lifetime
  const expiry = planExpiresAt instanceof Date ? planExpiresAt : new Date(planExpiresAt);
  return expiry.getTime() > now.getTime();
}
