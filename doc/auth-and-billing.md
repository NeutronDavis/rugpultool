# Auth, Database & Subscription Guide

This document covers the three operational pieces of rugpulltool:

1. Username + license-key sign-in and referral access requests
2. Database publishing + seed data
3. A subscription strategy that fits the existing `Plan` model

---

## 1. Username + license-key sign-in

The code is **already implemented**:

- `lib/auth.ts` registers a single `CredentialsProvider` with `username` and
  `licenseKey`. Google OAuth and email/password login are removed.
- Usernames are normalized to lowercase and looked up in `users.username`.
- `users.licenseKeyHash` stores a bcrypt hash of the key; plaintext keys are
  shown once in `/admin` when an account is created or reset.
- `components/auth/AuthForm.tsx` has **Sign in** and **Request access** tabs.

### Provisioning flow

1. A visitor submits the **Request access** tab.
2. `POST /api/auth/referral` stores the referral in `referral_requests`.
3. The browser opens `https://t.me/Rugpulltooldev` so the visitor can message
   the team.
4. An admin opens `/admin`, provisions a username + plan, and copies the
   generated license key once.
5. The user signs in with that username and key.

### Production checklist

- Set `NEXTAUTH_URL` to the exact public origin, e.g. `https://your-domain.com`.
- Keep `NEXTAUTH_SECRET` stable — changing it logs everyone out.
- Apply `prisma/manual-migrations/2026-11-27-license-key-auth.sql` before
  deploying the new Prisma client to an existing database.
- Generate license keys in `/admin`; never send them over a public channel.

---

## 2. Database publishing & seed data

### Schema

`prisma/schema.prisma` defines the account, billing, and review tables:

| Table                   | Purpose                                                                  |
| ----------------------- | ------------------------------------------------------------------------ |
| `users`               | Account, `username`, `licenseKeyHash`, `plan` / `planExpiresAt`, `role`, `disabled` |
| `accounts`            | Legacy NextAuth provider links                                           |
| `sessions`            | NextAuth session rows (unused while JWT strategy is on)                  |
| `verification_tokens` | Email verification tokens (legacy)                                       |
| `payments`            | Solana Pay intents and confirmed signatures                              |
| `reviews`             | Public testimonials                                                      |
| `referral_requests`   | Access requests captured from the sign-up tab                            |
| `admin_audit`         | Append-only admin action history                                         |

> Aiven enforces `sql_require_primary_key=ON`, so `verification_tokens` uses a
> composite primary key `@@id([identifier, token])`.

### Publish the schema

The Prisma CLI reads `.env` (Next.js reads `.env.local`), so keep `DATABASE_URL`
in both files. Then:

```bash
npm run db:push     # create/update tables in Aiven MySQL
npm run db:seed     # insert demo data
npm run db:studio   # optional visual browser
```

`npm run db:push` is the right command while the schema is still moving. Once you
want an auditable history, switch to `prisma migrate dev` and commit the
`prisma/migrations` folder.

### Seed data

`prisma/seed.mjs` is idempotent (upserts) and covers every table. It creates:

| Username   | License key              | Plan      | Expiry                |
| ---------- | ------------------------ | --------- | --------------------- |
| `demo`     | `DEMO-LICENSE-KEY-2026`  | ONE_YEAR  | +365 days             |
| `free`     | `FREE-LICENSE-KEY-2026`  | FREE      | —                     |
| `onemonth` | `MONTH-LICENSE-KEY-2026` | ONE_MONTH | +30 days              |
| `oneyear`  | `YEAR-LICENSE-KEY-2026`  | ONE_YEAR  | +365 days             |
| `legacy`   | `LEGACY-LICENSE-KEY-2026`| FREE      | —                     |
| `admin`    | `ADMIN-LICENSE-KEY-2026` | ONE_YEAR  | +365 days (ADMIN role)|

It also inserts one `accounts` row (legacy), one `sessions` row, one
`verification_tokens` row, and sample `referral_requests`.

**Change these license keys before exposing the deployment publicly.**

---

## 3. Subscription strategy

### What already exists

- `Plan` enum: `FREE`, `ONE_MONTH`, `ONE_YEAR`.
- `User.plan` + `User.planExpiresAt` (both paid plans are time-boxed).
- Sign-in is `username` + `licenseKey`; Google OAuth and email/password are removed.
- JWT session carries `plan` and computed `entitled`.
- Server gates: `/launch` page, `/api/launch`, `/portfolio`.
- `lib/plans.ts` is the single source of pricing.
- `components/billing/Paywall.tsx` is the upsell surface.

### Recommended model: SOL-native subscriptions

Because the product and pricing are already denominated in SOL, charge in SOL.
This avoids card processors, chargebacks, and fiat conversion.

**Phase 1 — Solana Pay checkout (implemented)**

The full flow is live:

1. The landing pricing cards (`/#pricing`) link to
   `/checkout?plan=one_month` (or `?plan=one_year`). Unauthenticated visitors
   are redirected to `/login?plan=…` and returned to checkout after sign-in.
   The `Paywall` links to checkout the same way.
2. The checkout page calls `POST /api/billing/checkout`, which converts the
   plan's USD anchor to SOL at the live rate, creates a `payments` row and
   returns a Solana Pay URL + QR code.
3. The user pays by:
   - scanning the QR with Phantom/Solflare, or
   - clicking **Pay with connected wallet** (the browser builds the transfer).
4. `GET /api/billing/status?paymentId=…` polls the chain for a transfer that
   includes the intent's one-time reference key. `POST /api/billing/verify`
   verifies a signature directly after an in-browser payment.
5. Verification checks, server-side:
   - the transaction succeeded,
   - the reference key is present (binds it to this intent),
   - the treasury wallet's lamport delta ≥ the package price.
6. The payment row is atomically claimed (`PENDING → CONFIRMED`) and
   `users.plan` / `users.planExpiresAt` are updated in the same transaction.

**Key files**

| File                                      | Role                                                 |
| ----------------------------------------- | ---------------------------------------------------- |
| `lib/billing.ts`                        | Checkout creation, on-chain verification, activation |
| `app/api/billing/checkout/route.ts`     | Creates/reuses an intent                             |
| `app/api/billing/status/route.ts`       | Polls chain and confirms                             |
| `app/api/billing/verify/route.ts`       | Verifies a known signature                           |
| `app/(shell)/checkout/page.tsx`         | Server page + plan guard                             |
| `components/billing/CheckoutClient.tsx` | QR, wallet payment, polling                          |
| `prisma/schema.prisma` → `Payment`   | Intent + signature + status                          |

**Required environment**

```env
NEXT_PUBLIC_TREASURY_WALLET=<your Solana treasury address>
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

`NEXT_PUBLIC_TREASURY_WALLET` is a **public** address — never put a private key
in env vars. The server only needs the address to verify transfers.

**Safety rules baked in**

- A transaction signature can only be claimed once (`signature` is unique).
- Amount and recipient come from the database intent, never from the client.
- A live higher tier is never silently downgraded by buying a lower one.
- Renewing the same plan extends the existing expiry by 30 or 365 days.
- Payment intents expire after 20 minutes.

**Phase 2 — automatic renewal**

- Store `Subscription` rows: `userId`, `plan`, `startedAt`, `expiresAt`,
  `txSignature`, `status`.
- A daily cron (Vercel Cron or GitHub Action) expires lapsed plans and sends a
  renewal reminder.
- Offer auto-renew by charging a pre-authorized amount monthly — only if you
  accept the operational/legal overhead. Otherwise use manual monthly renewal.

**Phase 3 — recurring billing (if you want cards)**

Use a merchant-of-record such as Lemon Squeezy or Paddle. They handle tax and
subscription state; your webhook sets `plan` and `planExpiresAt`. Keep the SOL
flow as a parallel option.

### Recommended packaging

| Tier      | Price         | Access                                | Best for         |
| --------- | ------------- | ------------------------------------- | ---------------- |
| FREE      | 0             | Risk radar, read-only dashboard       | Acquisition      |
| ONE_MONTH | $350 in SOL   | 30 days of launch + position controls | One-off launches |
| ONE_YEAR  | $2,000 in SOL | 365 days of launch + position controls| Repeat launchers |

Keep **FREE read-only** so the radar remains a funnel. Gate only value actions
(launching, position management, promotion) — which is already how the app works.

### Entitlement rules (keep server-side)

```ts
entitled = plan !== "FREE" && planExpiresAt != null && planExpiresAt > now
```

Re-check this in every paid API route, not only in the page. `/api/launch`
already does. Add the same check to any future paid endpoint.

### Practical guardrails

- **Never trust the JWT for money actions.** Read `plan`/`planExpiresAt` from the
  database inside the payment-verification route.
- **Idempotency:** store the payment signature and reject duplicates.
- **Grace period:** give 24–48 hours after expiry before hard-locking.
- **Refunds/disputes:** publish a clear policy; on-chain payments are final.
- **Analytics:** log plan, price, and signature to measure conversion.
- **Security:** keep the treasury private key in a wallet, never in env vars;
  the server only needs the public address to verify payments.

---

## 4. Admin console

The `/admin` page is restricted to users with `role = 'ADMIN'`. The navbar and
account menu show the link only for admins, and every admin API route re-checks
the role server-side.

### Access model

- `Role` enum: `USER`, `ADMIN`; `User.role` defaults to `USER`.
- `User.disabled`, `disabledAt`, `disabledReason` block sign-in and paid access.
- The seeded admin is `admin` / `ADMIN-LICENSE-KEY-2026` (ONE_YEAR).
- To promote another user:

  ```sql
  UPDATE users SET role = 'ADMIN' WHERE username = 'person';
  ```
- Role changes take effect on the user's next session read (the JWT callback
  re-queries the database).

### What admins can do

- **Provision accounts** — click **New user** on `/admin`, then enter a
  username plus optional email/name, plan (1-Month, 1-Year, or Free), and an
  optional term end; the generated license key is shown once for sending over
  Telegram.
- **Search/filter users** by username, email or name, plan (`FREE`,
  `ONE_MONTH`, `ONE_YEAR`, `EXPIRED`), and account status (`ACTIVE`, `DISABLED`).
- **Override the plan** — `FREE`, `ONE_MONTH`, or `ONE_YEAR`. Choose
  **Extend 30/365 days** or a custom expiry date. Overrides bypass
  `applyPlanChange` (downgrades are possible) and do **not** create `Payment`
  rows.
- **View payment history** — the last 10 Solana Pay intents with plan, SOL
  amount, status, and a Solscan link.
- **Manage credentials** — edit the username and generate/reset the license key
  (shown once).
- **View access requests** — the latest `referral_requests` from the sign-up tab.
- **Disable/enable an account** — blocks sign-in, clears `entitled`, and revokes
  API access on the next request. Re-enabling restores the stored plan.
- **Delete an account** — permanent; requires typing the user's username.
  Cascades `accounts`, `sessions`, and `payments`; reviews keep their rows with
  `userId = NULL`. The audit row survives.

### Audit log

`AdminAudit` records `PLAN_CHANGED`, `LICENSE_KEY_RESET`, `USERNAME_CHANGED`,
`ACCOUNT_CREATED`, `ACCOUNT_DISABLED`, `ACCOUNT_ENABLED`, and `ACCOUNT_DELETED`
with:

- `adminId` / `adminEmail` (actor snapshot)
- `targetUserId` / `targetEmail` (target snapshot)
- `fromPlan` / `toPlan`, `fromExpiresAt` / `toExpiresAt`, optional note, timestamp.

The last 20 entries appear on `/admin`. Passwords are never logged.

### Safety rails

- Admins cannot disable or delete their own account.
- The last active admin cannot be disabled or deleted.
- Non-admins get a 404 from `/admin` (the route is not advertised).
- All admin API routes use `requireAdmin()` and return 401/403/404/409 as
  appropriate.
