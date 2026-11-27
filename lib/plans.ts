/**
 * Single source of truth for package pricing.
 *
 * Two paid plans only:
 *   - ONE_MONTH: $350 total for a 30-day term.
 *   - ONE_YEAR:  $2,000 total for a 365-day term.
 *
 * The USD amount is the anchor. The SOL amount is quoted from the live rate
 * (see lib/rates.ts) at checkout and displayed live on the landing page.
 */

export type PlanFeature = { label: string; included: boolean };

export const PAID_PLANS = ["ONE_MONTH", "ONE_YEAR"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];

export type PlanPackage = {
  code: PaidPlan;
  name: string;
  usd: number;
  /** Number of days of access. */
  termDays: number;
  badge?: string;
  highlight?: boolean;
  blurb: string;
  features: PlanFeature[];
};

export const PLANS: PlanPackage[] = [
  {
    code: "ONE_MONTH",
    name: "1-Month",
    usd: 350,
    termDays: 30,
    blurb: "30 days of full access.",
    features: [
      { label: "Full launch studio access", included: true },
      { label: "Pre-flight dev-buy and authority disclosure", included: true },
      { label: "Launch simulator and 24/7 support", included: true },
      { label: "Transparent allocation manager", included: true },
      { label: "Live radar and social launch kit", included: true },
      { label: "30 days of access, then renew", included: true },
    ],
  },
  {
    code: "ONE_YEAR",
    name: "1-Year",
    usd: 2000,
    termDays: 365,
    badge: "Best value",
    highlight: true,
    blurb: "365 days of full access.",
    features: [
      { label: "Everything in the 1-Month plan", included: true },
      { label: "One payment for a full year", included: true },
      { label: "365 days of launch studio access", included: true },
      { label: "Price locked for the term", included: true },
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
    note: `${plan.termDays}-day access`,
  }));

/* ------------------------------------------------------------------ */
/* Billing helpers — shared by the pricing UI and the checkout server. */
/* ------------------------------------------------------------------ */

export const PLAN_RANK: Record<"FREE" | PaidPlan, number> = {
  FREE: 0,
  ONE_MONTH: 1,
  ONE_YEAR: 2,
};

/** Both paid plans are time-boxed. */
export const ONE_MONTH_DURATION_DAYS = 30;
export const ONE_YEAR_DURATION_DAYS = 365;

export function planDurationDays(plan: PaidPlan): number {
  return plan === "ONE_YEAR" ? ONE_YEAR_DURATION_DAYS : ONE_MONTH_DURATION_DAYS;
}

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

/** A live paid plan is a paid tier whose expiry is still in the future. */
export function isLivePlan(
  plan: "FREE" | PaidPlan | string,
  planExpiresAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  if (plan === "FREE" || !plan) return false;
  if (!planExpiresAt) return false;
  const expiry = planExpiresAt instanceof Date ? planExpiresAt : new Date(planExpiresAt);
  return expiry.getTime() > now.getTime();
}
