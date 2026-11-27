# Plan: Platform Simplification, Subscription Update & License-Key Auth

**Status**: Implemented (2026-11-27)

## Summary
Simplify the Rugpulltool website and platform according to the `DOC-20261123-WA0010.docx` technical brief. This updates paid subscriptions from `2-Month` / `Lifetime` to `1-Month` (30 days, $350) and `1-Year` (365 days, $2,000) across Prisma, billing, and UI; removes `Launch Desk`, `Privacy Best Practices`, `Docs`, `Resources`, `Legal`, and unwanted promotional copy (`"Built on Solana"`, `"Bolt Sign In"`, `"Start Lunch"`, `"Watch How It Works"`); moves the Rugs token list to the homepage as `Recently Rugpulled Tokens` and reorders homepage sections (`Hero` → `Recently Rugpulled Tokens` → `Features` → `How It Works` → `Pricing` → `ClosingCta`); replaces email/password & Google OAuth login with `Username` + `License Key` authentication and a referral-based signup flow that records referrals in MySQL and redirects to Telegram (`https://t.me/Rugpulltooldev`); and updates copy across Exchange Partners, Done-with-you Launch, Reviews, Launch Studio, Liquidity/Authority descriptions, and the Final CTA.

## Scope
- **In-Scope**:
  - Prisma schema & SQL migration (`Plan` enum `ONE_MONTH` / `ONE_YEAR`, `User.username`, `User.licenseKeyHash`, `ReferralRequest` model) + `prisma/seed.mjs`.
  - Backend billing & plan logic (`lib/plans.ts`, `lib/billing.ts`, `lib/admin.ts`, `app/api/billing/*`, `app/api/admin/*`).
  - Authentication & referral signup (`lib/auth.ts`, `types/next-auth.d.ts`, `app/api/auth/referral/route.ts`, `components/auth/AuthForm.tsx`, `app/(shell)/login/page.tsx`).
  - Admin panel updates (`app/(shell)/admin/page.tsx`, `components/admin/*`) to manage `username`, `licenseKey`, `ONE_MONTH` / `ONE_YEAR` plans, and view referral requests.
  - Route & component removals (`app/(shell)/docs/page.tsx`, `app/(shell)/terms/page.tsx`, `components/landing/LaunchDesk.tsx`).
  - Homepage restructure & new `RecentlyRuggedTokens` section (`app/page.tsx`, `components/landing/RecentlyRuggedTokens.tsx`, `components/landing/Sections.tsx`, `components/landing/Pricing.tsx`).
  - Navbar, Footer, Reviews, Launch Studio, and Token/Position disclosures (`components/Navbar.tsx`, `components/Footer.tsx`, `app/(shell)/reviews/page.tsx`, `app/(shell)/launch/page.tsx`, `components/launch/LaunchStudio.tsx`, `app/(shell)/token/[mint]/page.tsx`).
- **Out-of-Scope**:
  - Changing USD prices ($350 and $2,000 remain unchanged).
  - Adding automated Telegram bot provisioning (team provisions accounts manually via `/admin` after receiving the Telegram DM).
  - Keeping `/docs` or `/terms` as standalone routes (both are deleted; essential disclosures remain inline).

## Implementation Steps

### Phase 1: Database Schema, Plans & Billing Engine
1. **Update Prisma Schema & Manual Migration**
   - *Details*: In `prisma/schema.prisma`, update `enum Plan` from `FREE | TWO_MONTH | LIFETIME` to `FREE | ONE_MONTH | ONE_YEAR`. On `User`, add `username String? @unique @db.VarChar(64)` and `licenseKeyHash String? @db.VarChar(255)` (making `email` optional `String? @unique` for legacy/admin compatibility). Update `enum AdminAction` (`PASSWORD_RESET` → `LICENSE_KEY_RESET` or keep/add `LICENSE_KEY_RESET`). Add `model ReferralRequest` (`id`, `referrer String?`, `discoverySource String?`, `contactHint String?`, `createdAt`). Create a manual SQL migration in `prisma/manual-migrations/` to migrate `TWO_MONTH` → `ONE_MONTH`, `LIFETIME` → `ONE_YEAR` (setting `planExpiresAt = DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 365 DAY)` where `NULL`), add `username` / `licenseKeyHash`, and create `referral_requests`. Update `prisma/seed.mjs` with sample `username` + `licenseKey` users and `ONE_MONTH` / `ONE_YEAR` plans.
   - *Dependencies*: None.

2. **Update Plan Definitions & Billing Duration Calculations**
   - *Details*: In `lib/plans.ts`, replace `PAID_PLANS = ["ONE_MONTH", "ONE_YEAR"]`, `ONE_MONTH_DURATION_DAYS = 30`, `ONE_YEAR_DURATION_DAYS = 365`, `PLAN_RANK`, `PLANS` (`name: "1-Month"`, `usd: 350`, `termDays: 30`; `name: "1-Year"`, `usd: 2000`, `termDays: 365`), and `isLivePlan` (both paid plans now require `planExpiresAt` > `now`). Remove Launch Desk references from `PLANS` features. In `lib/billing.ts`, update `applyPlanChange` so `ONE_MONTH` adds 30 days and `ONE_YEAR` adds 365 days (extending from `user.planExpiresAt` if renewing the same active plan, or from `now`).
   - *Dependencies*: Depends on Step 1.

3. **Update Billing UI & Checkout**
   - *Details*: Update `app/(shell)/checkout/page.tsx`, `components/billing/CheckoutClient.tsx`, `components/billing/Paywall.tsx`, and `components/landing/Pricing.tsx` to use `ONE_MONTH` / `ONE_YEAR` (`"30 days of full access."` / `"365 days of full access."`). Replace Launch Desk mention in `Pricing.tsx` with `"Need a done-with-you launch?"` and clickable link to `https://t.me/Rugpulltooldev`.
   - *Dependencies*: Depends on Step 2.

### Phase 2: Authentication, Referral Signup & Admin Management
4. **Replace Login with Username + License Key in NextAuth**
   - *Details*: In `lib/auth.ts`, remove `GoogleProvider` and email/password login. Configure `CredentialsProvider` with `username` and `licenseKey`. Normalize `username` (`trim().toLowerCase()`), look up `prisma.user.findUnique({ where: { username } })`, verify `!user.disabled` and `bcryptjs.compare(licenseKey, user.licenseKeyHash)`. Update `jwt` and `session` callbacks to key off `token.uid` / `username` instead of `email`, and update `types/next-auth.d.ts` (`PlanTier = "FREE" | "ONE_MONTH" | "ONE_YEAR"`, `username?: string | null`).
   - *Dependencies*: Depends on Step 1 & Step 2.

5. **Implement Referral-Based Signup & Telegram Redirection**
   - *Details*: Create `POST /api/auth/referral` (`app/api/auth/referral/route.ts`) to validate and persist `{ referrer?: string, discoverySource?: string }` into `prisma.referralRequest`. Remove `app/api/auth/signup/route.ts`. Update `components/auth/AuthForm.tsx` and `app/(shell)/login/page.tsx`:
     - **Sign in tab**: `Username` + `License Key` inputs only (remove Google OAuth button, Email, Password, and `"Bolt Sign In"` styling).
     - **Sign up / Request Access tab**: Collects who referred the user (`referrer`) or where they discovered Rugpulltool (`discoverySource`), submits to `POST /api/auth/referral`, then redirects/opens `https://t.me/Rugpulltooldev?text=i%20want%20to%20get%20access%20to%20use%20your%20tool` (compatible with both mobile and desktop).
   - *Dependencies*: Depends on Step 4.

6. **Update Admin Backend & UI for Username, License Keys & Referrals**
   - *Details*: Update `lib/admin.ts`, `app/(shell)/admin/page.tsx`, `app/api/admin/users/[id]/plan/route.ts`, `app/api/admin/users/[id]/password/route.ts` (or replace/extend with license key generation/reset), `components/admin/types.ts`, `components/admin/AdminBadges.tsx`, and `components/admin/UserEditorModal.tsx` to support `ONE_MONTH` / `ONE_YEAR` (30d / 365d), editing `username`, generating/resetting `licenseKey`, and listing `ReferralRequest` entries.
   - *Dependencies*: Depends on Step 1, Step 2, Step 4.

### Phase 3: Remove Unwanted Sections & Update Navigation / Footer
7. **Delete Unwanted Pages & Components**
   - *Details*: Delete `app/(shell)/docs/page.tsx`, `app/(shell)/terms/page.tsx`, and `components/landing/LaunchDesk.tsx`. Remove all imports and references across the codebase.
   - *Dependencies*: None (parallel with Phase 1–2).

8. **Update Navbar & Footer**
   - *Details*: In `components/Navbar.tsx`, remove `Docs` (`/docs`) link; keep `Rugs` (`/dashboard` or `/#rugs`), `Reviews` (`/reviews`), `Pricing` (`/#pricing`), `FAQ` (`/#faq` if kept, or remove if FAQ removed), plus authenticated `Launch`, `Positions`, `Admin`. In `components/Footer.tsx`, remove `Resources`, `Legal`, `Docs`, `"Built on Solana"`, and `PartnerStrip`; replace Exchange Partner section with `"Every token launched can be traded on every memecoin trading terminal."` Keep footer clean and mobile-responsive.
   - *Dependencies*: Depends on Step 7.

### Phase 4: Homepage Restructure & Content Updates
9. **Create `RecentlyRuggedTokens` Component & Reorder Homepage**
   - *Details*: Create `components/landing/RecentlyRuggedTokens.tsx` (reusing `/api/rugs` or `lib/scan.ts` data) displaying only the heading `"Recently Rugpulled Tokens"` and a clean, clickable list of recently rugpulled tokens linking to `/token/[mint]` — no extra promotional copy, descriptions, or graphics.
   - *Details*: Update `app/page.tsx` to remove `"Built on Solana"`, `<Zap />` / `"Bolt Sign In"`, `"Watch how it works"`, `"Start Lunch"` / `"Start launching"` labels, `LaunchDesk`, and `TraderResults`. Order homepage sections strictly as:
     1. Main Hero Section
     2. Recently Rugpulled Tokens (`RecentlyRuggedTokens`)
     3. Features (`FeatureGrid`)
     4. How It Works (`HowItWorks`)
     5. Pricing (`Pricing`)
     6. Final Call-to-Action (`ClosingCta`)
   - *Dependencies*: Depends on Step 3 & Step 7.

10. **Update Landing Sections, Reviews, Launch Studio & Disclosures**
    - *Details*:
      - `components/landing/Sections.tsx`: Ensure `FeatureGrid`, `HowItWorks`, and `ClosingCta` are exported and active; fix any UTF-8 encoding artifacts; update `ClosingCta` to `"Ready to launch something that can be pulled?"` and `"Connect a wallet, describe the coin, sign once. The rest is creator-owned and controlled."` Update liquidity/authority description to `"Yes. Bonding-curve liquidity is controlled by the creator through LP tokens. There is liquidity for a creator to withdraw, and the mint and freeze authorities remain in the creator's hands."` Add `"Need a done-with-you launch?"` with clickable `https://t.me/Rugpulltooldev` link where appropriate.
      - `app/(shell)/reviews/page.tsx`: Simplify heading to `"Reviews from Rugpulltool Users"`, remove `"Reviews are opening back up soon"` / disabled `"Write a review"` banner and promotional copy, update `PLAN_LABEL` to `ONE_MONTH: "1-Month"` and `ONE_YEAR: "1-Year"`, and display genuine user reviews cleanly.
      - `app/(shell)/launch/page.tsx` & `components/launch/LaunchStudio.tsx`: Update Launch Studio write-up to `"Mint a token on a bonding curve. Liquidity is creator-owned, so LP tokens can be withdrawn — the creator can pull liquidity from the contract. Your dev buy is not disclosed in pre-flight before you sign."` Ensure Pre-flight clearly displays `devBuySol`, `estimatedCost`, creator-controlled liquidity / LP token status, and mint/freeze authority status before wallet signature.
      - `app/(shell)/about/page.tsx`: Remove repetitive legal/risk-notice clutter while preserving essential creator-liquidity/authority clarity if `/about` remains linked.
    - *Dependencies*: Depends on Step 2 & Step 7.

## Relevant Files & Symbols
- `prisma/schema.prisma` (`enum Plan`, `model User`, `model ReferralRequest`)
- `prisma/seed.mjs`
- `lib/plans.ts` (`PAID_PLANS`, `PLANS`, `ONE_MONTH_DURATION_DAYS`, `ONE_YEAR_DURATION_DAYS`, `isLivePlan`)
- `lib/billing.ts` (`applyPlanChange`, `createCheckout`)
- `lib/auth.ts` (`authOptions`, `CredentialsProvider`)
- `lib/admin.ts` (`AdminPlan`, `setUserPlan`)
- `types/next-auth.d.ts` (`PlanTier`)
- `app/api/auth/referral/route.ts` (new)
- `app/api/auth/signup/route.ts` (remove)
- `components/auth/AuthForm.tsx`
- `app/(shell)/login/page.tsx`
- `app/(shell)/admin/page.tsx` & `components/admin/*`
- `app/page.tsx`
- `components/landing/RecentlyRuggedTokens.tsx` (new)
- `components/landing/Sections.tsx` (`FeatureGrid`, `HowItWorks`, `ClosingCta`)
- `components/landing/Pricing.tsx`
- `components/landing/LaunchDesk.tsx` (delete)
- `components/Navbar.tsx`
- `components/Footer.tsx`
- `app/(shell)/docs/page.tsx` (delete)
- `app/(shell)/terms/page.tsx` (delete)
- `app/(shell)/reviews/page.tsx`
- `app/(shell)/launch/page.tsx` & `components/launch/LaunchStudio.tsx`

## Verification Plan
1. **Automated Checks**:
   - `npx prisma validate` and `npx prisma generate`
   - `npx tsc --noEmit` (must exit 0 with zero TypeScript errors)
   - `npm run lint` (if configured)
   - Search repo for removed strings (`"Launch Desk"`, `"Privacy Best Practices"`, `"Built on Solana"`, `"Watch How It Works"`, `"2-Month"`, `"Lifetime"`, `/docs`, `/terms`) to confirm zero stale references.
2. **Manual Verification**:
   - Test homepage section order and `Recently Rugpulled Tokens` links to `/token/[mint]`.
   - Test `Username` + `License Key` login and referral-based signup → MySQL `referral_requests` insert → Telegram DM redirect (`https://t.me/Rugpulltooldev?text=...`).
   - Test `1-Month` (30d) and `1-Year` (365d) checkout & admin plan/license-key management.
   - Test Launch Studio pre-flight disclosure values and mobile responsiveness (`320px`, tablet, desktop).

## Context & Decisions Log
- **2026-11-27**: User confirmed keeping current USD prices ($350 for 1-Month, $2,000 for 1-Year).
- **2026-11-27**: User confirmed replacing Email/Password & Google OAuth with `Username` + `License Key`, and allowing Admins to create/manage `Username` & `License Key` in `/admin`.
- **2026-11-27**: User confirmed deleting `/docs`, `/terms`, and `LaunchDesk` completely, keeping essential risk disclosures inline on Launch Studio, Token pages, and Checkout.
- **2026-11-27**: User confirmed keeping Reviews on `/reviews` (linked in Navbar) with simplified layout, while homepage strictly follows the 5-section order + Final CTA.

## Key Decisions & Trade-offs
- **Prisma `Plan` Enum Migration**: Renaming `TWO_MONTH` → `ONE_MONTH` and `LIFETIME` → `ONE_YEAR` directly in Prisma keeps backend and frontend naming 100% consistent, paired with a manual SQL migration script for existing MySQL rows.
- **License Key Storage**: Store `licenseKeyHash` (bcrypt) on `User` for secure authentication, while letting Admins generate and copy a plaintext key once upon creation/reset in `/admin`.
