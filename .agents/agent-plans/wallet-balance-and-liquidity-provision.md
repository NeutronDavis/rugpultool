# Plan: User Wallet Balance, Admin Top-Ups & Liquidity Provision

**Status**: Done

## Summary

Add a per-user **USD wallet** with a transaction ledger, an admin top-up control, a wallet page, and a fourth Launch Studio step that pays for liquidity from the wallet.

- Every user gets a wallet automatically (lazily created on first read or credit).
- Admins can **increase** a user’s wallet balance from the user editor (`UserEditorModal`) and the change is recorded in both the wallet ledger and the admin audit log.
- A new `/wallet` page shows the signed-in user’s balance and history. Admins can open `/wallet?user=<id>` to view another user’s wallet.
- The Launch Studio gets a **fourth step, “Liquidity Provision”**. It shows the wallet balance, accepts a USD amount, blocks the user when funds are insufficient, and on submit performs a server-enforced **debit** of the wallet. The “Coin creation successful” modal now appears after this debit.

The wallet is a platform balance; no blockchain address is involved.

## Scope

- **In-Scope**
  - Prisma `Wallet` + `WalletTransaction` models with integer-cent USD balances.
  - Lazy wallet creation for all users; no backfill migration needed.
  - Admin-only credit endpoint and “Wallet” section in the admin user editor.
  - `/wallet` page for the signed-in user; admin lookup via `?user=<id>`.
  - Wallet history showing credits, debits, amounts, balance after, note/actor, and date.
  - Launch Studio Step 4 with balance fetch, amount input, insufficient-funds blocking, and debit on final submit.
  - Move the success modal to after a successful liquidity debit.
  - Navbar link to `/wallet` for signed-in users.
- **Out-of-Scope / Deferred**
  - Real coin creation, IPFS uploads, on-chain transactions, or actual liquidity deployment.
  - User-initiated deposits, withdrawals, refunds, or payment gateways.
  - Decreasing or setting wallet balances from the admin page.
  - Multi-currency wallets; the stored currency is USD.
  - Wallet transfers between users.
  - Automatic reconciliation with the Solana Pay `Payment` flow.
  - Pagination/virtualization of the wallet history beyond the latest 50 entries.

## Data Model

### Prisma changes (`prisma/schema.prisma`)

```prisma
enum WalletTransactionType {
  CREDIT
  DEBIT
}
```

Add to `AdminAction`:

```prisma
WALLET_CREDITED
```

New models:

```prisma
model Wallet {
  id           String   @id @default(cuid())
  userId       String   @unique
  balanceCents Int      @default(0)
  currency     String   @default("USD") @db.VarChar(3)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  transactions WalletTransaction[]

  @@map("wallets")
}

model WalletTransaction {
  id                String                @id @default(cuid())
  walletId          String
  type              WalletTransactionType
  amountCents       Int
  balanceAfterCents Int
  note              String?               @db.VarChar(255)
  actorEmail        String?               @db.VarChar(191)
  createdAt         DateTime              @default(now())

  wallet            Wallet                @relation(fields: [walletId], references: [id], onDelete: Cascade)

  @@index([walletId, createdAt])
  @@map("wallet_transactions")
}
```

Add `wallet Wallet?` to the `User` model relation block.

### Manual migration (`prisma/manual-migrations/2026-12-04-wallets.sql`, new)

Aiven MySQL uses `sql_require_primary_key`, and this repo already uses hand-written SQL for enum/table changes. The migration must:

1. Create `wallets` with a primary key, unique `userId`, and an FK to `users` (`ON DELETE CASCADE`).
2. Create `wallet_transactions` with a primary key, FKs to `wallets`, and `INDEX (walletId, createdAt)`.
3. Extend the `admin_audit.action` enum with `WALLET_CREDITED`.

Apply the SQL before deploying the updated Prisma client, then run `npx prisma generate`.

## Money Representation

- Store all balances and ledger amounts as **integer cents** (`Int`), never floats.
- USD formatting: add `formatUsdCents(cents: number): string` in `lib/wallet.ts` that always renders exact dollars, e.g. `$1,250.00` (do **not** reuse `formatUsd` from `lib/utils.ts`, which abbreviates values above $1,000).
- Parse admin/user input with `parseUsdToCents(value: unknown): number | null`:
  - Accept numbers or strings.
  - Reject blanks, non-finite values, negatives, zero, and more than 2 decimal places.
  - Cap a single adjustment/debit at `100_000_000` cents ($1,000,000) to catch typos.

## Server Helpers

### `lib/wallet.ts` (new)

- `getOrCreateWallet(userId: string)` — `prisma.wallet.upsert({ where: { userId }, create: { userId }, update: {} })`.
- `getWalletWithTransactions(userId: string, take = 50)` — wallet + latest transactions ordered by `createdAt desc`.
- `serializeWallet(wallet)` — `{ id, balanceCents, balanceUsd, currency }`.
- `debitWallet({ userId, amountCents, note })`:
  - Validate `amountCents` is a positive safe integer.
  - Run a transaction:
    1. `updateMany` with `where: { userId, balanceCents: { gte: amountCents } }` and `data: { balanceCents: { decrement: amountCents } }`.
    2. If `count === 0`, throw a typed `InsufficientFundsError` carrying the current balance.
    3. Re-read the wallet for `balanceAfterCents`.
    4. Create a `WalletTransaction` with `type: DEBIT`, `amountCents`, `balanceAfterCents`, and the server-provided note (e.g. `Liquidity provision`).
  - The conditional `updateMany` makes concurrent debits safe and prevents negative balances.
- `formatUsdCents`, `parseUsdToCents`, and shared wallet types.

### `lib/admin.ts`

- Add `creditUserWallet({ admin, userId, amountUsd, note })`:
  - `requireAdmin` is handled by the route; this helper receives the admin actor.
  - Parse the amount with `parseUsdToCents`; reject invalid values via `AdminError`.
  - Ensure the target user exists (`getTargetUser`).
  - In one transaction: upsert the wallet, increment `balanceCents`, create a `CREDIT` ledger row with `balanceAfterCents`, `actorEmail: admin.email`, and the optional note.
  - Write an `AdminAudit` row with `action: AdminAction.WALLET_CREDITED` and a note such as `Wallet +$50.00` (truncate to 255 chars).
  - Return the updated wallet.
- Extend `getUserDetail()` to include the wallet via `getOrCreateWallet(userId)` and return `{ user, wallet, payments }`.

## API Routes

### `GET /api/wallet` (`app/api/wallet/route.ts`, new)

- Require a signed-in session; 401 otherwise.
- Return:
  ```json
  {
    "wallet": { "id": "...", "balanceCents": 12550, "balanceUsd": 125.5, "currency": "USD" },
    "transactions": [ ...latest 50... ]
  }
  ```
- Each transaction: `id`, `type`, `amountCents`, `amountUsd`, `balanceAfterCents`, `balanceAfterUsd`, `note`, `actorEmail`, `createdAt` (ISO).

### `POST /api/wallet/liquidity` (`app/api/wallet/liquidity/route.ts`, new)

- Require a signed-in session; 401 otherwise.
- Body: `{ amount: string | number }` in **USD**.
- Parse with `parseUsdToCents`; 400 on invalid/zero/negative.
- Call `debitWallet` with the server-controlled note `Liquidity provision`.
- On success: `{ wallet: { balanceCents, balanceUsd, currency }, transaction: { ... } }`.
- On insufficient funds: **402** with `{ error: "Insufficient wallet balance.", balanceCents, balanceUsd }`.
- Never trust a client-supplied balance; the debit is enforced server-side.

### `POST /api/admin/users/[id]/wallet` (`app/api/admin/users/[id]/wallet/route.ts`, new)

- `requireAdmin()`.
- Body: `{ amount: string | number, note?: string | null }`.
- Parse amount with `parseUsdToCents`; reject non-positive values and > $1,000,000.
- Note is optional, trimmed, max 255 chars.
- Call `creditUserWallet` and return `{ wallet: { ... } }` plus the new `AdminAudit`-relevant amount.
- Errors go through `adminErrorResponse`.

### `GET /api/admin/users/[id]` (`app/api/admin/users/[id]/route.ts`)

- Include `wallet: { id, balanceCents, balanceUsd, currency }` in the response.
- The wallet is created lazily by `getUserDetail`.

## Admin UI

### `components/admin/types.ts`

- Add:
  ```ts
  export type AdminWallet = {
    id: string;
    balanceCents: number;
    balanceUsd: number;
    currency: string;
  };
  ```
- Add `wallet: AdminWallet` to `AdminUserDetail`.

### `components/admin/UserEditorModal.tsx`

Add a **Wallet** section between the Subscription section and Payment history:

- Shows the current balance as `$X.XX` (from `detail.wallet.balanceCents`).
- Shows a spinner while the detail request is loading.
- Form fields:
  - **Amount to add (USD)** — number input, `min=0.01`, `step=0.01`, placeholder `50.00`.
  - **Note (optional)** — text input, max 255.
  - **Add funds** button (`btn btn-primary btn-sm`).
- On submit:
  - POST to `/api/admin/users/<id>/wallet`.
  - On success: update local `detail.wallet`, clear the amount/note, and set `success` to `Wallet credited. New balance: $X.XX.`
  - On error: show the existing error alert.
  - Disable the button while the request runs.
- Add a link **Open wallet page** to `/wallet?user=<id>` so the admin can see the full history.
- Amount validation: positive, max 2 decimals, ≤ $1,000,000.
- The admin can only add funds; do not add a decrease/set control.

## Wallet Page

### `app/(shell)/wallet/page.tsx` (new, server component)

- Accept `searchParams: { user?: string }`.
- Require a session; redirect to `/login` if missing.
- Determine the target user:
  - No `user` query → the signed-in user.
  - `user` query → only if `session.user.isAdmin`; otherwise `notFound()`. Validate the target user exists.
- Fetch `getWalletWithTransactions(targetUserId)`.
- Render:
  - Header: **Wallet**, with the target username/email when viewed by an admin.
  - Balance card: large `formatUsdCents(wallet.balanceCents)` and a `USD` badge.
  - Admin-only: a **Back to admin** link and a label showing whose wallet is displayed.
  - History: a table or stacked list with columns:
    - Date/time (`Intl.DateTimeFormat`)
    - Type badge (`Credit` in success, `Debit` in warning)
    - Amount (`+$50.00` / `−$12.50`)
    - Balance after (`$...`)
    - Note / actor (`Admin credit` + admin email, `Liquidity provision`, or the admin note)
  - Empty state: “No wallet activity yet.”
  - A short note: “Wallet funds are added by the platform team. Contact support to top up.”
- Latest 50 entries; newest first.
- Use existing daisyUI tokens (`card`, `card-border`, `bg-base-200/50`, `table`, `badge`). No new colors.
- The page is read-only for both users and admins; admin credits happen in the user editor.

### `components/Navbar.tsx`

- Add `{ href: "/wallet", label: "Wallet" }` to the authed links.
- Add a `Wallet` item in the account dropdown, above `Positions`.

## Launch Studio Step 4: Liquidity Provision

### Form model (`components/launch/launch-form.ts`)

- `LaunchStep` becomes `0 | 1 | 2 | 3`.
- Add `liquidityAmount: string` to `LaunchFormState`; default `""`.
- Add a fourth `STEP_META` entry:
  - `label: "Liquidity"`
  - `title: "Liquidity Provision"`
  - `description: "Pay the liquidity amount from your wallet balance before creating the coin."`
- Add `validateLiquidityStep(form, balanceCents)`:
  - Amount required, numeric, > 0, max 2 decimals.
  - Amount ≤ `balanceCents / 100`; otherwise `liquidityAmount` error with the shortfall.
- Keep `validateStep(step, form)` for steps 0–2. `validateLiquidityStep` is called separately in the orchestrator because it needs the fetched balance.

### `components/launch/steps/LiquidityStep.tsx` (new)

- Props: `form`, `update`, `errors`, `balanceCents`, `balanceLoading`, `balanceError`, `debitError`.
- Render:
  - A balance card: “Wallet balance” + `$X.XX`, or a spinner/error while loading/failing.
  - **Liquidity amount (USD)** number input with a `$` prefix.
  - Shortfall/insufficient alert when `amount > balance`: “You need $Y more. Add funds on the wallet page.”
  - A link to `/wallet` (`Open wallet`) and a note that funds are added by the platform team.
  - Existing form error under the amount field.
  - `debitError` alert from the server (including a 402 insufficient-funds response).

### Orchestration (`components/launch/LaunchStudio.tsx`)

- State additions:
  - `walletBalanceCents: number | null`
  - `walletLoading: boolean`
  - `walletError: string | null`
  - `debiting: boolean`
  - `debitError: string | null`
  - `payment: { amountCents: number; balanceAfterCents: number } | null`
  - `showSuccess` already exists from the previous plan.
- Fetch `GET /api/wallet` when `step === 3` (and on mount if desired) to keep the balance fresh; update the states above.
- Stepper:
  - `maxVisited` and `step` use the extended `LaunchStep` union.
  - Stepper grid becomes `grid-cols-4`; labels remain short (`Contract creation`, `Bundled wallets`, `Auto-Volume`, `Liquidity`).
- Navigation:
  - Step 3 (Auto-Volume) submit validates as today and advances to step 4. Its button label becomes **Next**.
  - Step 4 shows **Back** and **Create Token**.
- Final submit (step 3):
  1. Validate `validateLiquidityStep`.
  2. If `walletBalanceCents === null`, show “Wallet balance is still loading.”
  3. `setDebiting(true)`, POST `/api/wallet/liquidity` with `{ amount: form.liquidityAmount }`.
  4. On success: set `payment`, `walletBalanceCents` to the returned balance, `setSubmitted(true)`, `setShowSuccess(true)`.
  5. On 402/other error: set `debitError` and keep the user on step 4.
  6. On failure: keep the button enabled after the request finishes.
- Update `handleSubmit` so the final branch is step 3, not step 2.
- `reset()` clears the new payment/wallet/modal states.
- The success modal remains `LaunchSuccessModal`; it now opens only after a successful debit.

### Summary (`components/launch/LaunchStudio.tsx`)

- Add a **Payment** section when `payment` is set:
  - `Liquidity paid`: `$X.XX`
  - `Wallet balance after`: `$Y.YY`
- The existing Contract creation / Bundled wallets / Auto-Volume sections remain.
- The modal’s “View summary” closes it and reveals the summary.

## Implementation Steps

### Phase 1: Database & Core Wallet Library

1. Add the Prisma models/enums and the `User.wallet` relation in `prisma/schema.prisma`.
   - *Dependencies*: None.
2. Create `prisma/manual-migrations/2026-12-04-wallets.sql` with the two tables, indexes, FKs, and the extended `admin_audit.action` enum.
   - *Dependencies*: Step 1.
3. Apply the SQL to the MySQL database, then run `npx prisma generate`.
   - *Dependencies*: Step 2.
4. Create `lib/wallet.ts` with `getOrCreateWallet`, `getWalletWithTransactions`, `serializeWallet`, `debitWallet`, `parseUsdToCents`, and `formatUsdCents`.
   - *Dependencies*: Step 3.

### Phase 2: Admin Credit Flow

5. Add `creditUserWallet` to `lib/admin.ts` and include the wallet in `getUserDetail`.
   - *Dependencies*: Step 4.
6. Create `POST /api/admin/users/[id]/wallet` and include `wallet` in the existing admin user detail GET response.
   - *Dependencies*: Step 5.
7. Extend `components/admin/types.ts` and add the Wallet section + “Open wallet page” link to `components/admin/UserEditorModal.tsx`.
   - *Dependencies*: Step 6.

### Phase 3: Wallet API & Page

8. Create `GET /api/wallet`.
   - *Dependencies*: Step 4.
9. Create `app/(shell)/wallet/page.tsx` with self/admin lookup, balance card, and history.
   - *Dependencies*: Step 4.
10. Add the `Wallet` link to `components/Navbar.tsx`.
   - *Dependencies*: Step 9.

### Phase 4: Liquidity Step

11. Add step 4 to `components/launch/launch-form.ts` (`liquidityAmount`, meta, validation).
   - *Dependencies*: None.
12. Create `components/launch/steps/LiquidityStep.tsx`.
   - *Dependencies*: Step 11.
13. Create `POST /api/wallet/liquidity` with server-enforced debit and 402 insufficient-funds response.
   - *Dependencies*: Step 4.
14. Update `components/launch/LaunchStudio.tsx` for the 4-step flow, wallet fetch, debit submit, payment summary, and success-modal timing.
   - *Dependencies*: Steps 11–13.

### Phase 5: Verification

15. Typecheck, generate, and manually verify.
    - `npx prisma generate`
    - `npx tsc --noEmit`
    - Apply the manual SQL before running the dev server against the updated client.
    - *Dependencies*: Steps 1–14.

## Relevant Files & Symbols

- `prisma/schema.prisma`: `Wallet`, `WalletTransaction`, `WalletTransactionType`, `AdminAction.WALLET_CREDITED`, `User.wallet`.
- `prisma/manual-migrations/2026-12-04-wallets.sql` (new): tables, indexes, FKs, enum alter.
- `lib/wallet.ts` (new): wallet read/credit/debit helpers, USD cent parsing/formatting.
- `lib/admin.ts`: `creditUserWallet`, `getUserDetail` wallet inclusion.
- `lib/admin-http.ts`: serialize wallet if needed.
- `app/api/wallet/route.ts` (new): `GET` self wallet + history.
- `app/api/wallet/liquidity/route.ts` (new): `POST` debit.
- `app/api/admin/users/[id]/wallet/route.ts` (new): `POST` admin credit.
- `app/api/admin/users/[id]/route.ts`: include wallet in detail response.
- `components/admin/types.ts`: `AdminWallet`, `AdminUserDetail.wallet`.
- `components/admin/UserEditorModal.tsx`: Wallet section + credit form + wallet page link.
- `app/(shell)/wallet/page.tsx` (new): balance + history, admin `?user=` lookup.
- `components/Navbar.tsx`: Wallet link.
- `components/launch/launch-form.ts`: step 4, `liquidityAmount`, meta, `validateLiquidityStep`.
- `components/launch/steps/LiquidityStep.tsx` (new): balance card, amount input, shortfall/error states.
- `components/launch/LaunchStudio.tsx`: 4-step stepper, wallet fetch, debit flow, payment summary, modal timing.
- `components/launch/LaunchSuccessModal.tsx`: no change.
- `lib/utils.ts`: reference for `formatUsd`; **do not** use it for balances (it abbreviates).

## Verification Plan

1. **Automated**
   - `npx prisma generate`
   - `npx tsc --noEmit`
   - `npm run lint` is not configured in this repo yet (Next prompts interactively); skip or note it.
2. **Database**
   - Apply `prisma/manual-migrations/2026-12-04-wallets.sql`.
   - Confirm `wallets` and `wallet_transactions` exist and `admin_audit.action` accepts `WALLET_CREDITED`.
3. **Manual — Admin**
   - Open `/admin`, select a user, and confirm the Wallet section shows `$0.00` initially (wallet auto-created).
   - Add `$50.00` with a note → balance becomes `$50.00`, success message appears, and the wallet page link works.
   - Confirm a `CREDIT` ledger row and a `WALLET_CREDITED` admin audit row were written.
   - Try `0`, a negative value, and more than two decimals → rejected.
4. **Manual — User wallet page**
   - Sign in as that user, open `/wallet` → shows `$50.00` and the credit history entry with date, amount, balance after, note/actor.
   - Confirm a non-admin visiting `/wallet?user=<other-id>` gets 404/denied.
   - Confirm an admin can open `/wallet?user=<id>` and sees the target user’s wallet.
5. **Manual — Liquidity step**
   - In `/launch`, complete Steps 1–3 → Step 4 shows the wallet balance and amount input.
   - Enter more than the balance → submit is blocked client-side and a shortfall message appears.
   - Enter a valid amount → Create Token returns success, the modal opens, and the summary shows the paid amount and remaining balance.
   - Confirm `/wallet` now shows a `DEBIT — Liquidity provision` entry and the reduced balance.
   - Force a server-side insufficient-funds response (e.g. two tabs) → 402 error is shown and no negative balance occurs.
   - Click **Start over** → wizard resets, network returns to Solana, and modal/wallet states clear.
6. **Regression**
   - Admin user creation, plan changes, username/key resets, disable/delete, and payment history still work.
   - Checkout/positions wallet-connect flows are untouched.
   - No green/neon styling was introduced.

## Context & Decisions Log

- **2026-12-04**: User request: "next feature is to add a wallet, for any loged in user, the add min shoukd be able to increase the value of that wallet when manageing that particuler user in the admin spage".
- **2026-12-04**: User clarified the wallet is a platform balance used to pay for tooling during liquidity supply, and the Step 3 Create Coin action should lead to a “liquidity provision” section that checks the wallet balance.
- **2026-12-04**: User chose **auto-create a wallet per user**.
- **2026-12-04**: User chose **admin increase only** (no decrease/set).
- **2026-12-04**: User chose **USD** as the wallet unit.
- **2026-12-04**: User requested a wallet page accessible by users and admins, with history for credits and liquidity debits.
- **2026-12-04**: User chose the liquidity section as a **fourth wizard step** (`step 4`) rather than a separate route.
- **2026-12-04**: User chose a **user-entered liquidity amount that debits the wallet**.
- **2026-12-04**: User chose **own wallet + admin lookup** (`/wallet?user=<id>`).
- **2026-12-04**: User chose the success modal to appear **after the liquidity payment succeeds**.

## Key Decisions & Trade-offs

- **Integer cents**: Avoids floating-point money bugs and matches the display requirement of exact USD.
- **Lazy wallet creation**: No data backfill; every user gets a wallet on first read (wallet page, admin detail, or debit). Existing users are covered automatically.
- **Server-enforced debit**: The client shows the balance, but the API performs a conditional `updateMany` so concurrent requests cannot overdraw.
- **Ledger + admin audit**: The ledger powers the user-facing history; the admin audit keeps the existing “every admin change is logged” guarantee.
- **Read-only wallet page**: Users and admins can inspect history there, but credits happen in the admin user editor. This matches the request and keeps money mutations in one place.
- **Step 4 rather than a route**: The wizard already holds the captured form state; adding a step avoids persisting or transferring it across pages.
- **Success modal moved**: It now represents a completed wallet payment, not just captured form data.
- **No real liquidity deployment**: The debit and success confirmation are real in the platform ledger, but no chain transaction is submitted yet; that remains the next integration phase.
