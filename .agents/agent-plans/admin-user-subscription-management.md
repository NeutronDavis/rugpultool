# Plan: Admin User & Subscription Management

**Status**: Done

## Summary

Add an admin-only page at `/admin` where a signed-in admin can find users and manage their subscription state. The page lists/search/filters users, shows account and entitlement status, and opens an edit modal for:

- changing a user's plan (`FREE`, `TWO_MONTH`, `LIFETIME`) and 2-Month expiry;
- viewing the user's Solana Pay payment history;
- resetting a password;
- disabling/re-enabling an account;
- permanently deleting an account.

Admin access is controlled by a new `Role` enum on `User` (`USER` / `ADMIN`) carried in the NextAuth JWT/session. Every mutation is server-authorized, written to a new `AdminAudit` table, and protected against self-lockout and removing the last active admin. The page uses the existing daisyUI/Tailwind design language, server-rendered data, and a client-side edit modal.

## Scope

- **In-Scope**
  - `Role` enum + `User.role`, `User.disabled`, `User.disabledAt`, `User.disabledReason`.
  - `AdminAudit` model with actor/target snapshots and action history.
  - Session/JWT claims: `role`, `isAdmin`, `disabled`; disabled users fail closed.
  - Middleware protection for `/admin` and disabled accounts.
  - `/admin` page: summary counts, search/filter/pagination, user table, recent audit log.
  - Edit modal: plan + expiry (quick extend or custom date), payment history, password reset, disable/enable, delete.
  - Admin API routes under `/api/admin/users/[id]/*`.
  - Seed admin account and manual migration SQL.
  - Docs and README updates.
- **Out-of-Scope**
  - Promoting/demoting admins from the UI (role changes are done in the DB/seed for now).
  - Impersonation ("sign in as user"), bulk actions, CSV export.
  - Refunds, payment reconciliation, or fabricating `Payment` rows for admin grants.
  - Expiry reminder emails / notifications.
  - Review moderation.
  - Audit retention policy or export.
  - Migrating from JWT to database sessions.

## Decisions (from user)

- **2026-11-15**: Admin access uses a DB role + seeded admin (`DB role + seeded admin`), not an env allowlist.
- **2026-11-15**: Admin capabilities: view/search/filter users, change plan + expiry, view payment history, audit log, disable/delete accounts, reset user password.
- **2026-11-15**: UI is one `/admin` page with a searchable table and an edit modal.
- **2026-11-15**: 2-Month expiry supports both a quick "extend 60 days" action and a custom date picker.

## Architecture

```
Browser (admin)
  └─ /admin (server component, admin guard)
       ├─ reads users/counts/audits via Prisma
       ├─ AdminUsersPanel (client): table + filters + modal
       └─ UserEditorModal (client)
            ├─ GET    /api/admin/users/[id]          -> user + payments
            ├─ PATCH  /api/admin/users/[id]/plan     -> set plan/expiry
            ├─ POST   /api/admin/users/[id]/password -> reset password
            ├─ PATCH  /api/admin/users/[id]/status   -> disable/enable
            └─ DELETE /api/admin/users/[id]          -> hard delete
                 └─ all routes: requireAdmin() + audit row in a transaction
```

Authorization is always enforced server-side. The UI hiding the nav link is convenience only.

## Implementation Steps

### Phase 1: Data model, auth, and shared admin logic

1. **Extend the Prisma schema**
   - *Details*: In `prisma/schema.prisma` add:
     - `enum Role { USER ADMIN }`
     - `enum AdminAction { PLAN_CHANGED PASSWORD_RESET ACCOUNT_DISABLED ACCOUNT_ENABLED ACCOUNT_DELETED }`
     - `User.role Role @default(USER)`
     - `User.disabled Boolean @default(false)`
     - `User.disabledAt DateTime?`
     - `User.disabledReason String? @db.VarChar(255)`
     - `@@index([role])`, `@@index([disabled])`, `@@index([createdAt])` on `User` (keep the existing `@@index([plan])`).
     - `AdminAudit` model:
       - `id String @id @default(cuid())`
       - `adminId String?` + `admin User? @relation("AdminAuditActor", fields: [adminId], references: [id], onDelete: SetNull)`
       - `adminEmail String @db.VarChar(191)` (snapshot)
       - `targetUserId String?` + `target User? @relation("AdminAuditTarget", fields: [targetUserId], references: [id], onDelete: SetNull)`
       - `targetEmail String @db.VarChar(191)` (snapshot)
       - `action AdminAction`
       - `fromPlan Plan?`, `toPlan Plan?`
       - `fromExpiresAt DateTime?`, `toExpiresAt DateTime?`
       - `note String? @db.VarChar(255)`
       - `createdAt DateTime @default(now())`
       - `@@index([createdAt])`, `@@index([targetUserId])`, `@@index([adminId])`, `@@map("admin_audit")`.
     - Add the inverse relation fields on `User`:
       - `adminAudits AdminAudit[] @relation("AdminAuditActor")`
       - `adminAuditsTarget AdminAudit[] @relation("AdminAuditTarget")`.
   - *Dependencies*: None.

2. **Create the manual migration**
   - *Details*: Add `prisma/manual-migrations/2026-11-15-admin-role-and-audit.sql` following the existing `2026-11-15-two-plan-enums.sql` style. It must:
     - `ALTER TABLE users` add `role ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER'`, `disabled TINYINT(1) NOT NULL DEFAULT 0`, `disabledAt DATETIME(3) NULL`, `disabledReason VARCHAR(255) NULL`;
     - add indexes on `role`, `disabled`, `createdAt`;
     - create `admin_audit` with the columns/FKs/indexes above (`ON DELETE SET NULL` for `adminId` and `targetUserId`, `ON UPDATE CASCADE`).
   - In local dev, `npx prisma db push` is acceptable instead. In production, apply the SQL, then `npx prisma generate`.
   - *Dependencies*: Depends on Step 1.

3. **Seed an admin account**
   - *Details*: In `prisma/seed.mjs`:
     - add `admin@rugpulltool` / `Admin1234!` with `role: "ADMIN"`, `plan: "LIFETIME"`, `planExpiresAt: null`;
     - add `role: user.role` to the upsert `update` block so the seeded admin is always promoted (undefined for normal seed users leaves their role untouched);
     - add `disabled: false`, `disabledAt: null`, `disabledReason: null` to the seed update for deterministic demo accounts.
   - *Dependencies*: Depends on Step 1; run after the migration.

4. **Propagate role/disabled through NextAuth**
   - *Details*:
     - `types/next-auth.d.ts`: add `export type UserRole = "USER" | "ADMIN"`; extend `Session.user` with `role: UserRole`, `isAdmin: boolean`, `disabled: boolean`; extend `JWT` with `role?: UserRole`, `disabled?: boolean`.
     - `lib/auth.ts`:
       - `authorize`: reject `user.disabled` (`return null`).
       - `signIn` (Google): look up the existing user by lowercased email; if `disabled`, `return false`; never overwrite `role` in the upsert.
       - `jwt`: select `id, plan, planExpiresAt, role, disabled`; set `token.role`/`token.disabled`; when disabled, clear `token.uid`, set `token.plan = "FREE"` and `token.planExpiresAt = null` so APIs fail closed.
       - `session`: set `role`, `isAdmin` (`role === "ADMIN" && !disabled`), `disabled`; keep `id` from `token.uid` (empty for disabled users).
   - *Dependencies*: Depends on Step 1.

5. **Protect `/admin` and disabled accounts in middleware**
   - *Details*: `middleware.ts`:
     - add `/admin`, `/admin/:path*` to the matcher;
     - add an `authorized` callback to `withAuth`: `Boolean(token) && !token.disabled`.
   - The `/admin` page still performs the admin-role check (middleware only checks session/disabled).
   - *Dependencies*: Depends on Step 4.

6. **Create shared admin helpers and mutation services**
   - *Details*: New `lib/admin.ts`:
     - `AdminError extends Error` with `status`.
     - `requireAdmin()`: `getServerSession(authOptions)`; 401 if no `user.id`, 403 if `!user.isAdmin`.
     - `getTargetUser(id)`: 404 if missing.
     - `assertNotSelf(adminId, targetId, action)`: 409 for self-disable/self-delete.
     - `assertNotLastAdmin(target)`: only when target is an enabled `ADMIN`; count `role=ADMIN, disabled=false` and 409 when `<= 1`.
     - `setUserDisabled` only runs the last-admin check when disabling an account that is not already disabled (idempotent re-disable stays allowed).
     - `writeAudit(tx, input)`: create an `AdminAudit` row with actor/target snapshots.
     - `setUserPlan({ admin, userId, plan, planExpiresAt, note })`: validate plan/expiry; direct update (admin override may downgrade; do **not** reuse `applyPlanChange`); audit `PLAN_CHANGED` in the same transaction.
     - `resetUserPassword({ admin, userId, password })`: generate a 16-char `crypto.randomBytes` base64url password when omitted; validate 8–72 chars; `bcrypt.hash(..., 12)`; audit `PASSWORD_RESET` (never the password).
     - `setUserDisabled({ admin, userId, disabled, reason })`: self/last-admin guards; set/clear `disabledAt`/`disabledReason`; audit `ACCOUNT_DISABLED`/`ACCOUNT_ENABLED`.
     - `deleteUser({ admin, userId, confirmEmail })`: require email match; self/last-admin guards; delete the user and write `ACCOUNT_DELETED` with `targetUserId: null` + email snapshot in one transaction.
   - Plan/expiry validation: `FREE`/`LIFETIME` force `planExpiresAt = null`; `TWO_MONTH` requires a valid date (default `now + 60 days` if omitted); note max 255 chars.
   - *Dependencies*: Depends on Steps 1 and 4.

### Phase 2: Admin API routes

7. **User detail + delete route**
   - *Details*: New `app/api/admin/users/[id]/route.ts`:
     - `GET`: `requireAdmin()`; return the user (safe fields only, `hasPassword: Boolean(passwordHash)`) plus the last 10 payments. Serialize `Payment.amountLamports` as a string and compute `amountSol` (`Number(lamports) / 1e9`) — JSON cannot serialize BigInt.
     - `DELETE`: parse `{ confirmEmail }`, call `deleteUser`, return `{ ok: true }`.
   - *Dependencies*: Depends on Step 6.

8. **Plan route**
   - *Details*: New `app/api/admin/users/[id]/plan/route.ts` (`PATCH`):
     - body `{ plan: "FREE" | "TWO_MONTH" | "LIFETIME", planExpiresAt?: string | null, note?: string }`.
     - call `setUserPlan`; return `{ user }` with ISO dates.
   - *Dependencies*: Depends on Step 6.

9. **Password and status routes**
   - *Details*:
     - `app/api/admin/users/[id]/password/route.ts` (`POST`): body `{ password?: string }`; call `resetUserPassword`; return `{ password, generated }` once.
     - `app/api/admin/users/[id]/status/route.ts` (`PATCH`): body `{ disabled: boolean, reason?: string }`; call `setUserDisabled`; return `{ user }`.
     - Use a shared `handleAdminError(err)` that maps `AdminError.status` and logs unexpected errors without leaking internals.
   - *Dependencies*: Depends on Step 6; parallel with Steps 7–8.

### Phase 3: Admin UI

10. **Build the `/admin` server page**
    - *Details*: New `app/(shell)/admin/page.tsx`:
      - `export const dynamic = "force-dynamic"`.
      - `getServerSession`; `if (!session?.user?.isAdmin) notFound()` (do not reveal the route).
      - Parse `searchParams`: `q`, `plan` (`ALL|FREE|TWO_MONTH|LIFETIME|EXPIRED`), `status` (`ALL|ACTIVE|DISABLED`), `page`.
      - Query with `PAGE_SIZE = 25`: `where` for email/name `contains`, plan filter, `TWO_MONTH` expired (`planExpiresAt <= now`), disabled filter; `orderBy: { createdAt: "desc" }`; `skip/take`; parallel `count`.
      - Summary counts: total, entitled (enabled + lifetime or live 2-month), lifetime, active 2-month, expired 2-month, disabled, confirmed payments.
      - Recent audit: `adminAudit.findMany({ orderBy: { createdAt: "desc" }, take: 20 })`.
      - Pass serializable DTOs (ISO date strings) to the client panel, including `hasPassword` (derived from `Boolean(passwordHash)`, never the hash itself) for the OAuth password-reset warning.
    - *Dependencies*: Depends on Steps 1 and 4.

11. **Add summary, filters, table, pagination, and audit list**
    - *Details*: New `components/admin/AdminUsersPanel.tsx` (client) and small server/UI pieces:
      - Reuse `components/StatCard.tsx` for the summary grid (6 cards: Total users, Entitled, Lifetime, 2-Month active, Expired, Disabled).
      - Filters: `<form method="get" action="/admin">` with search input, plan select, status select, Apply, Reset. Keep `page=1` on submit.
      - Table (`overflow-x-auto`): User (email/name, `ADMIN` badge), Plan badge (`FREE` ghost, `TWO_MONTH` warning, `LIFETIME` success), Expiry, Status (`Entitled` / `Expired` / `Disabled` / `Free`), Joined, Manage button.
      - Pagination links preserve filters; show `Showing X–Y of Z`.
      - Recent audit card: actor email → target email, action label, `fromPlan → toPlan` when relevant, note, timestamp.
    - *Dependencies*: Depends on Step 10.

12. **Build the edit modal**
    - *Details*: New `components/admin/UserEditorModal.tsx` (client), opened by the Manage button:
      - daisyUI modal/overlay; header shows email, name, role, disabled state.
      - **Subscription**: plan select; for `TWO_MONTH` show:
        - "Extend 60 days" quick action (base = existing expiry if in the future, else now; + `TWO_MONTH_DURATION_DAYS` from `lib/plans.ts`);
        - custom `datetime-local` input with local-time ↔ ISO conversion;
        - preview of the resulting expiry.
        - `FREE`/`LIFETIME` hide the date and send `planExpiresAt: null`.
      - Optional note (max 255), Save button, inline `alert` for errors/success.
      - **Payments**: fetch `GET /api/admin/users/[id]` on open; show last 10 rows (plan, SOL amount, status, date, shortened signature linking to Solscan).
      - **Password**: optional custom password or Generate; show generated password once in a warning alert with a copy button; warn that Google-only accounts (`hasPassword === false`) will also gain email sign-in.
      - **Danger zone**: disable/enable with optional reason; delete requires typing the email to confirm. Hide/disable self actions; server enforces too.
      - After success call `onUpdated(user)` and `router.refresh()`; close on delete.
    - *Dependencies*: Depends on Steps 7–9 and 11.

13. **Add the admin nav entry**
    - *Details*: `components/Navbar.tsx`: add an `Admin` link to the desktop `links` array and the account dropdown only when `session?.user?.isAdmin`.
    - *Dependencies*: Depends on Step 4.

### Phase 4: Docs and verification

14. **Update documentation**
    - *Details*:
      - `doc/auth-and-billing.md`: add an Admin section covering the `Role` model, seeded admin, `/admin` guard, plan override semantics, password reset, disable/enable, delete behavior, audit log, and how to promote an admin via SQL (`UPDATE users SET role='ADMIN' WHERE email='...'`).
      - `README.md`: add the seeded admin account to the demo accounts list; note `/admin`.
    - *Dependencies*: Parallel with Step 15.

15. **Migrate, seed, and manually verify**
    - *Details*: Apply the migration (`npx prisma db push` locally or the SQL in production), `npx prisma generate`, `npm run db:seed`, restart dev.
    - *Dependencies*: Depends on Steps 1–13.

16. **Typecheck, build, and smoke test**
    - *Details*: `npx tsc --noEmit`, `npm run build`; then run the manual verification flows below.
    - *Dependencies*: Depends on Step 15.

## Relevant Files & Symbols

- `prisma/schema.prisma`: `Plan`, `User`, new `Role`/`AdminAction`, new `AdminAudit`.
- `prisma/manual-migrations/2026-11-15-admin-role-and-audit.sql`: new migration.
- `prisma/seed.mjs`: seeded admin + role/disabled fields in the upsert.
- `types/next-auth.d.ts`: `Session.user.role/isAdmin/disabled`, `JWT.role/disabled`.
- `lib/auth.ts`: `authorize`, `signIn`, `jwt`, `session` callbacks.
- `middleware.ts`: matcher + `authorized` callback.
- `lib/admin.ts`: new admin auth/validation/audit/mutation service.
- `app/(shell)/admin/page.tsx`: new server page.
- `components/admin/AdminUsersPanel.tsx`: new table/filters/pagination/audit UI.
- `components/admin/UserEditorModal.tsx`: new edit modal.
- `app/api/admin/users/[id]/route.ts`: new GET/DELETE.
- `app/api/admin/users/[id]/plan/route.ts`: new PATCH.
- `app/api/admin/users/[id]/password/route.ts`: new POST.
- `app/api/admin/users/[id]/status/route.ts`: new PATCH.
- `components/Navbar.tsx`: conditional Admin link.
- `components/StatCard.tsx`: reuse for summary cards.
- `lib/plans.ts`: `TWO_MONTH_DURATION_DAYS`, `PLAN_RANK`, `isLivePlan`, `normalizePaidPlan`.
- `lib/billing.ts`: reference only; admin plan changes must bypass `applyPlanChange` downgrade protection.
- `lib/utils.ts`: `cn`, `timeAgo`, formatting helpers.
- `doc/auth-and-billing.md`, `README.md`: docs.

## Verification Plan

1. **Automated**
   - `npx prisma generate`
   - `npx tsc --noEmit`
   - `npm run build`
   - `npm run db:seed` (idempotent)

2. **Manual**
   - Sign in as `admin@rugpulltool` / `Admin1234!`; `/admin` loads.
   - Sign in as `free@rugpulltool`; `/admin` returns 404. Signed-out `/admin` redirects to `/login`.
   - Search `demo`, filter `Lifetime`/`2-Month`/`Expired`/`Disabled`, page through results.
   - Plan changes on a test user:
     - `TWO_MONTH` + "Extend 60 days": expiry ≈ 60 days out; badge/entitlement updates after `router.refresh()`; the user's next session read reflects it.
     - `LIFETIME`: expiry becomes `—`/null; entitled.
     - `FREE`: expiry null; not entitled.
     - Custom past date on `TWO_MONTH`: shows `Expired` and user is not entitled.
   - Payment history: the seeded demo payment appears with a SOL amount and Solscan link.
   - Password reset: reset a test user, sign out, sign in with the generated/new password; old password fails; audit row exists.
   - Disable: disabled user cannot sign in (credentials and Google); an existing session loses API access on the next request; re-enable restores plan/access.
   - Delete: wrong confirmation email → 400; correct email → user gone, payments cascade-deleted, reviews keep rows with `userId = null`, audit row persists with a target email snapshot.
   - Self-protection: self-disable/self-delete returns 409; disabling/deleting the last active admin returns 409.
   - Audit list shows `PLAN_CHANGED`, `PASSWORD_RESET`, `ACCOUNT_DISABLED/ENABLED`, `ACCOUNT_DELETED` with actor/target snapshots.

## Context & Decisions Log

- **2026-11-15**: The app's current plans are `FREE`, `TWO_MONTH` (60 days, $350 USD anchor), and `LIFETIME` ($2,000 USD anchor). Admin plan changes are manual overrides, not purchases; do not create `Payment` rows for them.
- **2026-11-15**: The app uses NextAuth JWT sessions; `lib/auth.ts` already re-queries the DB in the `jwt` callback on every session read. Use that hook to reflect admin plan/disable changes without a new session store.
- **2026-11-15**: "DB role + seeded admin" chosen over an env allowlist so Google sign-ins and new admins work without redeploys.
- **2026-11-15**: All capabilities selected: view/search/filter, plan/expiry, payment history, audit log, disable/delete, password reset.
- **2026-11-15**: One admin page with a modal was chosen over list/detail pages or inline table editing.
- **2026-11-15**: 2-Month admin grants support both "extend 60 days" and a custom date.

## Key Decisions & Trade-offs

- **DB role vs env allowlist**: DB role is durable and works for OAuth; adding an admin requires DB access or a future role-management UI. Role management is intentionally out of scope.
- **JWT staleness**: The `jwt` callback re-queries the DB on session access, so admin changes apply on the next API/page request. Middleware cannot query Prisma at the edge, so it only checks the JWT's `disabled` claim; API/page-level checks remain the authoritative guard.
- **Hard delete vs soft delete**: Disable is the safe default; hard delete is available behind an email confirmation and cascades payments/accounts/sessions while setting review `userId` to null. Audit rows survive via snapshots and `ON DELETE SET NULL`.
- **Audit log**: A dedicated `AdminAudit` table gives accountability without touching the billing tables. Passwords are never logged.
- **Plan overrides bypass `applyPlanChange`**: The billing function intentionally prevents downgrades and extends 2-Month terms. Admin edits need exact control (including downgrades and past dates), so `lib/admin.ts` writes the plan directly and records an audit row.
- **BigInt serialization**: `Payment.amountLamports` is a Prisma `BigInt`; any API returning payments must stringify it (and optionally compute `amountSol`).
- **Password reset for OAuth-only users**: Setting a password on a Google-only account also enables credentials sign-in. The UI warns; the audit records the action.
- **No bulk actions**: Kept out of scope to reduce accidental mass changes.

## Execution Notes

- **2026-11-15**: Implemented all phases. Schema/migration applied to the dev DB; `prisma generate` and `npm run db:seed` succeeded (admin seeded).
- **Aiven latency**: admin mutations use an interactive transaction with `maxWait: 10_000` and `timeout: 20_000` because the default 5s budget expired during the write + audit insert. The admin summary uses one `$queryRaw` aggregate instead of seven parallel counts to reduce round trips.
- **Verification**: `npx tsc --noEmit` and `npm run build` pass. Manual API checks passed for plan changes (FREE → TWO_MONTH → LIFETIME), disable/enable sign-in blocking, password reset, delete confirmation, self-disable 409, non-admin `/admin` 404, and audit rows.
- **Production**: apply `prisma/manual-migrations/2026-11-15-admin-role-and-audit.sql` before deploying. `npm run db:push` will still warn about the legacy `_users_plan_backup` / `_payments_plan_backup` / `_reviews_plan_backup` tables; those were not dropped.
- **Cleanup**: the throwaway API-test user and its six audit rows were removed from the dev DB.
