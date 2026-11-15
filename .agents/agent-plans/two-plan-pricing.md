# Plan: Two-Plan Pricing and Subscription Model

**Status**: Done

## Summary

Collapse the product's pricing to exactly **two paid plans** and rebuild the landing page's "Start with a launch plan" section around them:

| Plan | Price basis | Term | Access |
| --- | --- | --- | --- |
| **2-Month** | $350 total | 60 days | Paid subscription |
| **Lifetime** | $2,000 one-time | No expiry | Paid subscription |

Prices are displayed as the **live SOL equivalent** of the USD amount (CoinGecko via the existing `/api/rates` endpoint, refreshed every 60 seconds). Buying stays on the **mailto "Apply"** flow (manual activation); landing cards do **not** link to `/checkout`. The duplicate "Launch desk pricing" sub-block is removed. The database `Plan` enum, seed data, session typing, paywall, checkout internals and docs are collapsed to `FREE` / `TWO_MONTH` / `LIFETIME` so every entitlement check recognizes only the two plans.

## Scope

- **In-Scope**:
  - Landing pricing section rewrite (2 cards, live SOL, mailto CTAs).
  - Removal of Tester / Basic / Advanced / Premium / Boost addon from the landing pricing UI.
  - Removal of the "Launch desk pricing" sub-block inside `LaunchDesk` (keep features, steps, collaborate).
  - `lib/plans.ts` catalog rewrite to two plans.
  - Server-side live SOL rate helper for checkout amounts.
  - Prisma `Plan` enum collapse + data migration notes.
  - Seed, `types/next-auth.d.ts`, Paywall, checkout page/client, login, reviews labels.
  - README and `doc/auth-and-billing.md` updates.
- **Out-of-Scope**:
  - No new landing → `/checkout` purchase links (buying remains mailto/manual).
  - No auto-renewal, Stripe, card processing, or fiat rails.
  - No changes to the radar pipeline, launch transaction logic, or portfolio logic beyond plan labels.
  - No changes to `doc/prompt.md` (product backlog) or the daisyUI skill files.

## Implementation Steps

### Phase 1: Plan catalog and rates

1. **Rewrite `lib/plans.ts`** as the single source of truth for the two plans.
   - *Details*:
     - `export type PlanCode = "TWO_MONTH" | "LIFETIME";`
     - `export type PaidPlan = PlanCode;`
     - `export const PAID_PLANS = ["TWO_MONTH", "LIFETIME"] as const;`
     - `export const PLAN_RANK: Record<"FREE" | PaidPlan, number> = { FREE: 0, TWO_MONTH: 1, LIFETIME: 2 };`
     - `export const TWO_MONTH_DURATION_DAYS = 60;`
     - `export type PlanPackage = { code: PaidPlan; name: string; usd: number; termDays: number | null; badge?: string; highlight?: boolean; blurb: string; features: PlanFeature[] };`
     - `export const PLANS: PlanPackage[]` with:
       - `{ code: "TWO_MONTH", name: "2-Month", usd: 350, termDays: 60, blurb: "60 days of full access.", features: [...] }`
       - `{ code: "LIFETIME", name: "Lifetime", usd: 2000, termDays: null, badge: "Best value", highlight: true, blurb: "One payment, no renewals.", features: [...] }`
     - Reuse the feature copy currently in `components/landing/LaunchDesk.tsx` (`MONTHLY_FEATURES` / `LIFETIME_FEATURES`) so the two surfaces stay consistent.
     - `export const PLAN_PRICES: { code: PaidPlan; name: string; usd: number; note: string }[]` built from `PLANS`.
     - `normalizePaidPlan(value)` — trim, uppercase, replace `-` and spaces with `_`; return `TWO_MONTH` / `LIFETIME` or `null`.
     - `planUsd(plan)` — returns the USD number for a paid plan.
     - `planDisplayName(plan)` — returns `"2-Month"` / `"Lifetime"`.
     - Keep `isPaidPlan` and `isLivePlan` unchanged in behavior.
     - Delete `TESTER`, `planPriceSol`, `TESTER_DURATION_DAYS`, and the old `Plan` type (rename to `PlanPackage` to avoid confusion with Prisma's `Plan` in `lib/billing.ts`).
   - *Dependencies*: None.

2. **Add `lib/rates.ts`** (server-only helper).
   - *Details*:
     - `import "server-only";`
     - `export class RatesUnavailableError extends Error {}`
     - `export async function getSolUsd(): Promise<number>` — fetch `https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd` with `{ headers: { accept: "application/json" }, next: { revalidate: 60 } }`; throw `RatesUnavailableError` if `!res.ok` or `data.solana?.usd` is missing.
     - `export function usdToSol(usd: number, solUsd: number): number` — guard `solUsd > 0`.
     - Do **not** cache a stale value beyond Next's 60s revalidation window.
   - *Dependencies*: Parallel with Step 1.

3. **Optionally simplify `app/api/rates/route.ts`.**
   - *Details*: Reuse `getSolUsd()` for the SOL leg while keeping the existing BNB lookup and response shape `{ sol, bnb, updatedAt }`. If the refactor risks regressions, leave the route as-is — it already returns the `sol` field the client component needs.
   - *Dependencies*: Depends on Step 2.

### Phase 2: Landing UI

4. **Add `components/landing/LiveSolPrice.tsx`** (client component).
   - *Details*:
     - `"use client";`
     - Props: `{ usd: number; className?: string }`.
     - Mirror the fetch/interval pattern in `components/landing/LiveCryptoQuote.tsx`: `fetch("/api/rates", { cache: "no-store" })` on mount, then every `60_000` ms; cancel on unmount.
     - While loading: render muted `"Fetching live quote…"`.
     - On failure: render the USD basis only (e.g. `"$350"`) plus a muted `"live SOL quote unavailable"`.
     - On success: render the SOL amount as the primary value (`≈ {(usd / sol).toFixed(2)} SOL`) and a small muted `"$" + usd + " at live rate"` reference. Add `aria-live="polite"`.
   - *Dependencies*: None.

5. **Rewrite `components/landing/Pricing.tsx`** around the two plans.
   - *Details*:
     - Remove imports of `TESTER`/`PLANS` old shape, `useState`, the Boost toggle, `BOOST`, and the `DiscordMark` / `XMark` / `TikTokMark` helpers.
     - Header: keep eyebrow "Self-serve plans" and `<h2>Start with a launch plan</h2>`; change the subcopy to state "Two plans. Pay in SOL at the live rate." Keep the "Unlock launch and position controls…" line.
     - Replace the "Display prices in" badge with a compact "Live SOL pricing" indicator (keep the `SolanaMark`).
     - Delete the Tester wide row.
     - Render `PLANS` in a `mt-4 grid gap-4 lg:grid-cols-2` (not 3 columns). Each card:
       - Name, badge (Lifetime → "Best value"), `plan.blurb`.
       - `<LiveSolPrice usd={plan.usd} />` as the price, with the plan term label ("60 days" / "Lifetime").
       - Feature list using the existing `Check`/`X` row pattern.
       - CTA: `<Link href={`/checkout?plan=${plan.code.toLowerCase()}`}>` styled `btn btn-primary` for Lifetime and `btn btn-outline` for 2-Month. Signed-out visitors are redirected to `/login?plan=…` and returned to checkout after sign-in.
     - Delete the Boost addon card entirely.
     - Footer note: "Prices are quoted in SOL from the live rate and locked for 20 minutes at checkout. You'll sign in before paying. Network fees are separate."
   - *Dependencies*: Depends on Steps 1 and 4.

6. **Trim `components/landing/LaunchDesk.tsx`.**
   - *Details*:
     - Delete the entire "Launch desk pricing" sub-block — the `<div className="mt-10">` that starts with "Launch desk pricing" and ends with the "Crypto amounts move with the market…" paragraph.
     - Remove now-unused imports (`Calculator`, `LiveCryptoQuote`) and constants (`MONTHLY_FEATURES`, `LIFETIME_FEATURES`) after confirming they are moved into `lib/plans.ts`.
     - Keep the section header, feature grid, "How it works", and "Collaborate with other traders" cards.
     - `app/page.tsx` continues to render `<Pricing />` then `<LaunchDesk />`; no change required there.
   - *Dependencies*: Depends on Step 5 (feature copy moved first).

### Phase 3: Subscription model and backend

7. **Collapse the Prisma `Plan` enum.**
   - *Details*: In `prisma/schema.prisma`, change `enum Plan` to `FREE`, `TWO_MONTH`, `LIFETIME`. Update the `User.planExpiresAt` comment to "Null = lifetime; set for the 60-day plan."
   - *Dependencies*: None (schema edit).

8. **Migrate existing data, then push the enum.**
   - *Details* (MySQL; run before `db push` narrows the enum):
     ```sql
     ALTER TABLE users    MODIFY plan ENUM('FREE','TESTER','BASIC','ADVANCED','PREMIUM','TWO_MONTH','LIFETIME') NOT NULL DEFAULT 'FREE';
     ALTER TABLE payments MODIFY plan ENUM('FREE','TESTER','BASIC','ADVANCED','PREMIUM','TWO_MONTH','LIFETIME') NOT NULL;
     ALTER TABLE reviews  MODIFY plan ENUM('FREE','TESTER','BASIC','ADVANCED','PREMIUM','TWO_MONTH','LIFETIME') NULL;

     UPDATE users    SET plan='TWO_MONTH' WHERE plan='TESTER';
     UPDATE users    SET plan='LIFETIME'  WHERE plan IN ('BASIC','ADVANCED','PREMIUM');
     UPDATE payments SET plan='TWO_MONTH' WHERE plan='TESTER';
     UPDATE payments SET plan='LIFETIME'  WHERE plan IN ('BASIC','ADVANCED','PREMIUM');
     UPDATE reviews  SET plan='TWO_MONTH' WHERE plan='TESTER';
     UPDATE reviews  SET plan='LIFETIME'  WHERE plan IN ('BASIC','ADVANCED','PREMIUM');
     ```
     Then run `npx prisma db push` and `npx prisma generate`. Dev-only shortcut: `npx prisma db push --force-reset && npm run db:seed` (destroys data — do not use on production).
   - *Dependencies*: Depends on Step 7.

9. **Update `prisma/seed.mjs`.**
   - *Details*:
     - Header comment → `(FREE / TWO_MONTH / LIFETIME)`.
     - Users: `demo@…` → `LIFETIME`; `free@…` → `FREE`; replace `tester/basic/advanced/premium` with `twomonth@rugpulltool.dev` (`TWO_MONTH`, `new Date(now + 60 * DAY)`) and `lifetime@rugpulltool.dev` (`LIFETIME`, `null`). Keep `google.user@…` as `FREE`. Update passwords accordingly.
     - Historical `payments` row: `plan: "LIFETIME"`; keep an illustrative lamport amount (e.g. `13_333_000_000n` for ~$2,000 at $150/SOL) and comment that seed amounts are illustrative, not live.
     - Reviews: map `ADVANCED/PREMIUM/BASIC` → `LIFETIME`; `TESTER` → `TWO_MONTH`. Rewrite the two seed review bodies that mention "Tester plan"/"7 days" so they reference the 2-Month plan instead.
   - *Dependencies*: Depends on Step 8.

10. **Update `types/next-auth.d.ts`.**
    - *Details*: `PlanTier = "FREE" | "TWO_MONTH" | "LIFETIME"`.
    - *Dependencies*: Parallel with Step 9.

11. **Update `lib/billing.ts`.**
    - *Details*:
      - Replace `planPriceSol` / `TESTER_DURATION_DAYS` imports with `planUsd`, `TWO_MONTH_DURATION_DAYS`, and `getSolUsd` from `@/lib/rates`.
      - `amountLamportsFor(plan)` becomes `async (plan: PaidPlan): Promise<bigint>`: `const sol = planUsd(plan) / (await getSolUsd()); return BigInt(Math.round(sol * LAMPORTS_PER_SOL));`
      - `createCheckout`: `await amountLamportsFor(plan)`; compute the displayed `amountSol` from the stored lamports (`Number(payment.amountLamports) / 1e9`) and format to a stable string (e.g. `toFixed(4)` trimmed) instead of `String(planPriceSol(plan))`.
      - `applyPlanChange`: remove the `TESTER` branch; for `TWO_MONTH`, extend `planExpiresAt` by 60 days when the user already holds a live `TWO_MONTH` plan (`base = user.planExpiresAt ?? now`), otherwise `now + 60 days`; for `LIFETIME`, set `planExpiresAt = null`.
      - Keep the no-downgrade rule driven by `PLAN_RANK`.
      - In `createCheckout`, catch `RatesUnavailableError` and surface it as a `PaymentError`/`BillingConfigError` (503) with a clear "Live SOL rate unavailable" message.
    - *Dependencies*: Depends on Steps 1, 2, and 7.

12. **Update the checkout surface.**
    - *Details*:
      - `app/api/billing/checkout/route.ts`: update the JSDoc example to `{ plan: "TWO_MONTH" | "LIFETIME" }`; logic unchanged.
      - `app/(shell)/checkout/page.tsx`: remove the `TESTER` renewal special case; keep renewal allowed for a live `TWO_MONTH` buyer (`!(plan === "TWO_MONTH" && currentPlan === "TWO_MONTH")`). Update the comment.
      - `components/billing/CheckoutClient.tsx`: replace `TESTER` checks with `TWO_MONTH`; copy becomes "60 days of full access." and "for the next 60 days" vs "for life"; update the `activatedPlan` comparison.
      - `components/billing/Paywall.tsx`: `PLAN_PRICES` now returns two rows with `usd`; render `$350` / `$2,000` as the price and link each row to `/checkout?plan=…`. Keep the "View packages" button pointing at `/#pricing`.
    - *Dependencies*: Depends on Steps 1 and 11.

13. **Update remaining plan references.**
    - *Details*:
      - `app/(shell)/login/page.tsx`: `plan.toLowerCase()` yields `two_month` for `TWO_MONTH`; `normalizePaidPlan` already accepts underscores. Update the sign-in copy to use `planDisplayName(plan)`.
      - `components/auth/AuthForm.tsx`: the callback URL uses `plan.toLowerCase()`; confirm `two_month` round-trips through `normalizePaidPlan` (add `_` normalization in Step 1). No other change.
      - `app/(shell)/reviews/page.tsx`: `PLAN_LABEL = { FREE: "Free", TWO_MONTH: "2-Month", LIFETIME: "Lifetime" }`.
    - *Dependencies*: Depends on Step 1.

### Phase 4: Docs and verification

14. **Update documentation.**
    - *Details*:
      - `README.md`: demo login line → `(LIFETIME, lifetime)`; any plan mentions updated to the two-plan model.
      - `doc/auth-and-billing.md`: seed table (2-Month + Lifetime rows), `Plan` enum line, pricing table, "Safety rules" (`TWO_MONTH` purchases extend expiry by 60 days), and a note that the landing cards use the mailto apply flow while `/checkout` remains an internal/dormant path.
    - *Dependencies*: Parallel with Step 13.

15. **Verification.**
    - *Details*: See the Verification Plan below.
    - *Dependencies*: Depends on all prior steps.

## Relevant Files & Symbols

- `lib/plans.ts`: rewrite `Plan` → `PlanPackage`, `PLANS`, `PLAN_PRICES`, `PAID_PLANS`, `PLAN_RANK`, `TWO_MONTH_DURATION_DAYS`, `normalizePaidPlan`, `planUsd`, `planDisplayName`, `isLivePlan`.
- `lib/rates.ts` *(new)*: `getSolUsd()`, `usdToSol()`, `RatesUnavailableError`.
- `app/api/rates/route.ts`: optional reuse of `getSolUsd()`; keeps `{ sol, bnb, updatedAt }`.
- `components/landing/Pricing.tsx`: two-card rewrite; remove `TESTER`, `BOOST`, toggle, brand-mark helpers.
- `components/landing/LiveSolPrice.tsx` *(new)*: client live SOL display.
- `components/landing/LaunchDesk.tsx`: delete the pricing sub-block; drop `Calculator`/`LiveCryptoQuote`/`MONTHLY_FEATURES`/`LIFETIME_FEATURES`.
- `components/landing/LiveCryptoQuote.tsx`: reference pattern for polling `/api/rates`; may remain for other callers.
- `prisma/schema.prisma`: `enum Plan { FREE TWO_MONTH LIFETIME }`.
- `prisma/seed.mjs`: new users/payment/review plan values.
- `types/next-auth.d.ts`: `PlanTier` union.
- `lib/billing.ts`: async `amountLamportsFor`, 60-day `applyPlanChange`, rate error handling.
- `app/api/billing/checkout/route.ts`: JSDoc plan values.
- `app/(shell)/checkout/page.tsx`: renewal/rank logic.
- `components/billing/CheckoutClient.tsx`: `TWO_MONTH` copy.
- `components/billing/Paywall.tsx`: two-plan list + mailto links.
- `app/(shell)/login/page.tsx`, `components/auth/AuthForm.tsx`: plan slug round-trip.
- `app/(shell)/reviews/page.tsx`: `PLAN_LABEL`.
- `README.md`, `doc/auth-and-billing.md`: docs.
- Reference only (no change expected): `app/(shell)/launch/page.tsx`, `app/(shell)/portfolio/page.tsx`, `app/api/launch/route.ts`, `app/api/sell/route.ts` all gate on `session.user.entitled`, which is plan-agnostic.

## Verification Plan

1. **Automated checks**:
   - `npx tsc --noEmit`
   - `npm run lint`
   - `npm run build`
   - After the enum migration: `npm run db:seed` (expect "Seed complete" with the new plan values).
   - `npx prisma validate`
2. **Manual verification**:
   - Load `/`: the "Start with a launch plan" section shows **exactly two** cards — "2-Month" and "Lifetime" — with live SOL amounts (`≈ 2.xx SOL` / `≈ 13.xx SOL` at ~$150/SOL), no Tester row, no Basic/Advanced/Premium, no Boost addon.
   - Wait 60+ seconds: the SOL numbers refresh from `/api/rates`.
   - Stop the network or force `/api/rates` to fail: both cards degrade to the USD fallback without layout breakage.
   - Confirm both card CTAs link to `/checkout?plan=two_month` and `/checkout?plan=lifetime`; signed-out clicks redirect to `/login?plan=…`.
   - Scroll to the Launch Desk: the feature grid, "How it works" and "Collaborate" cards remain; the "Launch desk pricing" block is gone.
   - Sign in as the seeded `LIFETIME` user: `/launch` and `/portfolio` are unlocked. Sign in as `FREE`: both show the Paywall with exactly two plan rows, each linking to `/checkout?plan=…`.
   - Sign in as `twomonth@rugpulltool.dev`: `entitled` is true until the 60-day expiry.
   - Direct-navigate to `/checkout?plan=two_month` and `?plan=lifetime`: both render without an enum/type error and quote a live SOL amount.
   - `/reviews`: plan badges render "2-Month" / "Lifetime".

## Context & Decisions Log

- **2026-11-15**: "the Start with a launch plan section in the landing page should have just two payment plan 2 month and lifetime. The 2 month plan shpuld show the SOL proce of $350 and the lifetime plan shoul show the Sol price worth $2000"
- **2026-11-15**: "2 month" = **a fixed 2-month term** (60 days).
- **2026-11-15**: SOL display = **live conversion** (existing `/api/rates`, 60s refresh).
- **2026-11-15**: Purchase flow originally set to **display-only mailto "Apply"** (superseded by the follow-up below).
- **2026-11-15**: "make sure that the section in the client app that checks if the user has made a subscriptin should also be modified. Also maks all subscription setting and rule to follow and check subscriptin for just the 2 plan"
- **2026-11-15**: Subscription backend = **collapse model to two plans** (`FREE` / `TWO_MONTH` / `LIFETIME`); buying later switched to the Solana Pay checkout.
- **2026-11-15**: "$350 total for 60 days" (not $350/month).
- **2026-11-15**: "remove the Launch desk pricing section entirly from the landing page" = **only the pricing sub-block**; keep the rest of the Launch Desk.
- **2026-11-15 (follow-up)**: "why is the button ... trying to send me to my email app instead of making the user to sign in so the user will pay using the sol pay gateway" → **switched the landing and Paywall CTAs to the sign-in → Solana Pay checkout flow** (`/checkout?plan=two_month` / `?plan=lifetime`). The `mailto` apply links were removed.

## Key Decisions & Trade-offs

- **Live SOL, not fixed SOL**: prices track the market through `/api/rates`; the checkout intent locks the lamport amount for its 20-minute TTL. If CoinGecko is down, the landing degrades to the USD basis and checkout returns a clear 503 rather than guessing a rate.
- **USD anchor retained as a caption**: the primary number is SOL (as requested), with the `$350` / `$2,000` basis shown muted so the plan value stays legible when SOL moves.
- **Self-serve Solana Pay checkout (updated)**: the landing and Paywall CTAs link to `/checkout?plan=two_month` or `?plan=lifetime`. Unauthenticated visitors are redirected to `/login?plan=…`, then returned to checkout after sign-in. The `mailto:` apply links were removed.
- **Enum collapse instead of relabelling**: matching `TESTER/BASIC/ADVANCED/PREMIUM` to two plans in the UI alone would leave the gate able to grant access to tiers that no longer exist. Collapsing the enum makes entitlement (`plan !== "FREE" && (planExpiresAt == null || planExpiresAt > now)`) correct by construction.
- **`PLAN_RANK` order**: `LIFETIME` outranks `TWO_MONTH`, so the existing no-downgrade rule keeps a lifetime holder from being moved down by a 2-Month purchase.
- **Migration is destructive-safe only with the two-step enum widen → remap → narrow sequence**; the `--force-reset` shortcut is dev-only.

## Execution Notes (2026-11-15)

- All steps implemented. `app/api/rates/route.ts` now serves the shared cached rates helper in `lib/rates.ts` (60s in-memory cache + 30s stale-on-error backoff) and is a dynamic route.
- The DB migration was applied directly through the Prisma client because `prisma db execute` intermittently returned `P1001`; the connection itself worked. The live enum is now `enum('FREE','TWO_MONTH','LIFETIME')`.
- Legacy mapping applied to `users`, `payments` and `reviews`: `TESTER → TWO_MONTH`, `BASIC/ADVANCED/PREMIUM → LIFETIME`. Existing non-seed accounts were preserved (one was a legacy `ADVANCED`/`PREMIUM` holder and is now `LIFETIME`).
- Rollback snapshots were created before the remap: `_users_plan_backup`, `_payments_plan_backup`, `_reviews_plan_backup`. Drop them once the change is accepted:
  ```sql
  DROP TABLE IF EXISTS _users_plan_backup, _payments_plan_backup, _reviews_plan_backup;
  ```
- `npm run db:seed` completed: 12 users, 2 payments, 8 reviews.
- `npx tsc --noEmit` and `npm run build` both pass.
- Landing verification via rendered HTML: the `#pricing` section contains exactly the two cards ("2-Month", "Lifetime"), `Launch desk pricing`/`Two ways to work with us` are absent, and `/api/rates` returned a live `sol` value. `/login?plan=two_month` and `/reviews` render the new plan labels; `/checkout?plan=two_month` redirects to sign-in as expected.
- The dev server was restarted on port 3001 after the Prisma client regeneration.
- **Vercel deploy fix (2026-11-15)**: the first deploy failed with `Type 'Plan' is not assignable to type 'PlanTier'` because Vercel reused a cached `@prisma/client` generated from the old five-value enum. `package.json` now runs `prisma generate` in both `postinstall` and before `next build`, so the client always matches `prisma/schema.prisma`.
- `/api/rates` was additionally hardened after CoinGecko returned `429` during local testing: it keeps a 60s in-memory quote and serves the last known rate for a 30s backoff window instead of failing the pricing cards.
- **Checkout CTA follow-up (2026-11-15)**: the landing cards and the Paywall now link to `/checkout?plan=two_month` / `?plan=lifetime` instead of opening a `mailto:`. Verified the rendered `#pricing` section contains both checkout links and no `mailto:`; an unauthenticated `/checkout?plan=two_month` returns `307 → /login?plan=two_month`; and an authenticated `POST /api/billing/checkout` for `TWO_MONTH` returned `amountSol=4.9178` plus a valid `solana:` URL and QR. The test payment intent was deleted afterwards.
