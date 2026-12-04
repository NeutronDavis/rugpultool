# Plan: Admin Review Management

**Status**: Done

## Summary

Add a dedicated admin page at **`/admin/reviews`** where admins can **create, edit, publish/unpublish, feature/unfeature, and delete** reviews.

Reviews already have a `published` flag and the public `/reviews` page only queries `published: true`, so the page naturally supports a draft-before-publish workflow. All review mutations are admin-only, logged in the admin audit trail, and never expose drafts publicly.

Users cannot submit reviews in this pass.

## Scope

- **In-Scope**
  - New `/admin/reviews` page (server component + client management panel).
  - Create/edit review modal with all existing Review fields.
  - Draft/Published toggle, Featured toggle, and hard delete.
  - Admin-only API routes for create/update/delete.
  - Admin audit actions `REVIEW_CREATED`, `REVIEW_UPDATED`, `REVIEW_DELETED`.
  - Link from `/admin` to `/admin/reviews`.
  - Public `/reviews` continues to show only published reviews.
- **Out-of-Scope / Deferred**
  - User-facing review submission/moderation queue.
  - Soft deletes, restore, or version history.
  - Image attachments, reactions, or threaded replies.
  - Changes to the public review card design.
  - Pagination beyond a reasonable single list (latest 100 reviews).

## Data Model

### Prisma (`prisma/schema.prisma`)

1. Add `updatedAt DateTime @updatedAt` to `Review`.
2. Add review audit actions to `AdminAction`:
   ```prisma
   REVIEW_CREATED
   REVIEW_UPDATED
   REVIEW_DELETED
   ```
3. Add a nullable review reference to `AdminAudit` so a deleted review can still be traced:
   ```prisma
   reviewId String? @db.VarChar(191)
   ```
   Add `@@index([reviewId])` on `AdminAudit`. No foreign key, so the audit row survives a hard delete.

### Manual migration (`prisma/manual-migrations/2026-12-04-admin-reviews.sql`, new)

Aiven MySQL already uses hand-written migrations:

```sql
ALTER TABLE `reviews`
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

ALTER TABLE `admin_audit`
  ADD COLUMN `reviewId` VARCHAR(191) NULL,
  ADD INDEX `admin_audit_reviewId_idx` (`reviewId`);

ALTER TABLE `admin_audit`
  MODIFY `action` ENUM(
    'PLAN_CHANGED',
    'PASSWORD_RESET',
    'LICENSE_KEY_RESET',
    'USERNAME_CHANGED',
    'ACCOUNT_CREATED',
    'ACCOUNT_DISABLED',
    'ACCOUNT_ENABLED',
    'ACCOUNT_DELETED',
    'WALLET_CREDITED',
    'REVIEW_CREATED',
    'REVIEW_UPDATED',
    'REVIEW_DELETED'
  ) NOT NULL;
```

Apply with `npx prisma db execute --file … --schema prisma/schema.prisma`, then run `npx prisma generate`.

## Server Logic

### `lib/admin-reviews.ts` (new)

- Types:
  - `AdminReviewInput` with `authorName`, `handle`, `plan`, `rating`, `title`, `body`, `featured`, `published`.
- `normalizeReviewInput(body)`:
  - `authorName`: required, trimmed, 1–80 chars.
  - `handle`: optional, trimmed, ≤40 chars.
  - `plan`: `null` or one of `FREE | ONE_MONTH | ONE_YEAR`.
  - `rating`: integer 1–5.
  - `title`: optional, trimmed, ≤120 chars.
  - `body`: required, trimmed, 1–5000 chars.
  - `featured`, `published`: booleans.
  - Throw `AdminError` (from `lib/admin`) with 400 for invalid input.
- `listAdminReviews({ q?, status? })`:
  - `q` matches `authorName`, `handle`, `title`, or `body` (contains).
  - `status` = `ALL | PUBLISHED | DRAFT`.
  - Order: drafts first (`published asc`), then `createdAt desc`; limit 100.
- `createReview({ admin, input })`:
  - Create the review with `published` defaulting to the submitted value (modal defaults to draft).
  - In the same transaction, insert an `AdminAudit` row:
    - `action: REVIEW_CREATED`
    - `targetEmail: "review"` (non-null legacy column; note carries context)
    - `reviewId: review.id`
    - `note: "Review created — <title/author>"`
- `updateReview({ admin, id, input })`:
  - Ensure the review exists.
  - Update all editable fields.
  - Insert `REVIEW_UPDATED` audit with `reviewId`, a note summarising status/featured changes.
- `deleteReview({ admin, id })`:
  - Read the review for the audit snapshot.
  - Delete it.
  - Insert `REVIEW_DELETED` audit with `reviewId` and `note: "Review deleted — <title/author>"`.
- Use the existing `TRANSACTION_OPTIONS` pattern from `lib/admin.ts` (`maxWait: 10_000`, `timeout: 20_000`).

### API routes (admin-only)

- `app/api/admin/reviews/route.ts`
  - `GET` — optional; returns the list using the same filters as the page. Useful for future client refresh.
  - `POST` — create. Body is `AdminReviewInput`. Returns `{ review }`.
- `app/api/admin/reviews/[id]/route.ts`
  - `PATCH` — full update. Returns `{ review }`.
  - `DELETE` — hard delete. Returns `{ ok: true }`.
- All routes call `requireAdmin()`, use `adminErrorResponse`, and run on the Node runtime with `dynamic = "force-dynamic"`.

## Admin Page

### `app/(shell)/admin/reviews/page.tsx` (new, server component)

- `getServerSession(authOptions)`; `notFound()` if not `session.user.isAdmin`.
- Read `searchParams`: `q`, `status`.
- Call `listAdminReviews`.
- Compute summary counts: total, published, drafts, featured.
- Render:
  - Header: eyebrow **Admin**, title **Reviews**, description, and a **New review** button.
  - Summary stats: Total / Published / Drafts / Featured (daisyUI `StatCard` or simple cards).
  - Filter bar: search input + status select (`All`, `Published`, `Draft`) + Filter/Reset buttons (GET form, same pattern as `/admin`).
  - `AdminReviewsPanel` client component with the rows.

### `components/admin/AdminReviewsPanel.tsx` (new, client)

- Props: `reviews`, `filters`.
- State: selected review for edit, `showCreate`, delete target, busy/error/success.
- Table columns:
  - Author (name + handle)
  - Rating (stars or `4/5`)
  - Title / body excerpt
  - Plan
  - Status badge (`Draft` / `Published`)
  - Featured badge
  - Created date
  - Actions: **Edit**, **Delete**
- **New review** button opens `AdminReviewModal` in create mode.
- **Edit** opens it in edit mode with current values.
- **Delete** opens a small confirm modal; on confirm `DELETE /api/admin/reviews/[id]`, then `router.refresh()`.
- Empty state: “No reviews yet. Create the first one.”
- Use existing daisyUI tokens (`table`, `badge`, `btn`, `modal`, `card`).

### `components/admin/AdminReviewModal.tsx` (new, client)

- Fields:
  - Author name (required, max 80)
  - Handle (optional, max 40)
  - Plan (optional select: None / Free / 1-Month / 1-Year)
  - Rating (1–5 select or star buttons)
  - Title (optional, max 120)
  - Body (textarea, required, max 5000)
  - Featured toggle
  - Published toggle (default off for new reviews)
- Buttons: Cancel / **Save review**.
- On submit:
  - `POST /api/admin/reviews` in create mode.
  - `PATCH /api/admin/reviews/[id]` in edit mode.
  - On success: close, `router.refresh()`, show a success alert on the page.
- Show API errors inline.
- Match the existing `UserEditorModal` visual pattern (`modal modal-open`, `modal-box`, `modal-backdrop`).

### Link from `/admin`

- In `app/(shell)/admin/page.tsx` header actions, add a **Manage reviews** link/button to `/admin/reviews` (next to the existing badges).
- Optionally add a `Reviews` link under the admin account dropdown; the page link is enough for this pass.

## Implementation Steps

### Phase 1: Schema & Migration

1. Update `prisma/schema.prisma` (`Review.updatedAt`, `AdminAction` review values, `AdminAudit.reviewId` + index).
   - *Dependencies*: None.
2. Create `prisma/manual-migrations/2026-12-04-admin-reviews.sql`, apply it, then run `npx prisma generate`.
   - *Dependencies*: Step 1.

### Phase 2: Server Library & APIs

3. Create `lib/admin-reviews.ts` with validation, list, create, update, delete, and audit writes.
   - *Dependencies*: Step 2.
4. Create `app/api/admin/reviews/route.ts` (`GET`, `POST`).
   - *Dependencies*: Step 3.
5. Create `app/api/admin/reviews/[id]/route.ts` (`PATCH`, `DELETE`).
   - *Dependencies*: Step 3.

### Phase 3: Admin UI

6. Create `components/admin/AdminReviewModal.tsx`.
   - *Dependencies*: Step 4–5.
7. Create `components/admin/AdminReviewsPanel.tsx`.
   - *Dependencies*: Step 6.
8. Create `app/(shell)/admin/reviews/page.tsx`.
   - *Dependencies*: Steps 3, 7.
9. Add the **Manage reviews** link to `app/(shell)/admin/page.tsx`.
   - *Dependencies*: Step 8.
10. Add `REVIEW_*` labels to `components/admin/AdminBadges.tsx` `ACTION_LABEL`.
    - *Dependencies*: Step 1.

### Phase 4: Verification

11. Typecheck and manually test.
    - `npx prisma generate`
    - `npx tsc --noEmit`
    - `npm run dev`
    - *Dependencies*: Steps 1–10.

## Relevant Files & Symbols

- `prisma/schema.prisma`: `Review`, `AdminAction`, `AdminAudit`.
- `prisma/manual-migrations/2026-12-04-admin-reviews.sql` (new).
- `lib/admin-reviews.ts` (new): review validation + CRUD + audit.
- `lib/admin.ts`: reference for `AdminError`, `requireAdmin`, transaction options.
- `app/api/admin/reviews/route.ts` (new).
- `app/api/admin/reviews/[id]/route.ts` (new).
- `app/(shell)/admin/reviews/page.tsx` (new).
- `components/admin/AdminReviewsPanel.tsx` (new).
- `components/admin/AdminReviewModal.tsx` (new).
- `components/admin/AdminBadges.tsx`: `ACTION_LABEL`.
- `app/(shell)/admin/page.tsx`: “Manage reviews” link.
- `app/(shell)/reviews/page.tsx`: unchanged; still filters `published: true`.
- `components/admin/UserEditorModal.tsx`: reference for modal styling and API error handling.

## Verification Plan

1. **Automated**
   - `npx prisma generate`
   - `npx tsc --noEmit`
   - `npm run lint` is not configured in this repo yet (Next prompts interactively); skip or note it.
2. **Database**
   - Apply the manual migration.
   - Confirm `reviews.updatedAt` exists, `admin_audit.reviewId` exists, and the action enum accepts `REVIEW_CREATED` / `REVIEW_UPDATED` / `REVIEW_DELETED`.
3. **Manual — Admin page**
   - Non-admin visiting `/admin/reviews` gets 404.
   - Admin opens `/admin/reviews` → sees existing reviews and summary counts.
   - Create a review with Published off → appears as **Draft** and is **not** visible on `/reviews`.
   - Edit the draft, turn Published on → appears on `/reviews` in the correct sort order.
   - Toggle Featured → appears first on `/reviews`.
   - Delete a review → removed from the admin table and `/reviews`.
   - Confirm audit entries for create/update/delete appear in the `/admin` audit panel labels.
   - Filters/search narrow the admin table correctly.
4. **Regression**
   - `/reviews` still shows only published reviews and computes the summary correctly.
   - `/admin` user management, wallets, plan changes, and payments still work.
   - No new colors beyond existing `primary`/`base-*`/`warning` tokens.

## Context & Decisions Log

- **2026-12-04**: User request: “i want the admin to be able [to] review and manage the reviews before it gets published. they should be a page for the admin to manage the reviews i.e create, update, delete reviews”.
- **2026-12-04**: User chose a separate **`/admin/reviews`** page.
- **2026-12-04**: User chose the **Draft/Published toggle** model; `/reviews` shows only published reviews.
- **2026-12-04**: User chose to **log review changes** in the admin audit trail.
- **2026-12-04**: User chose **admin CRUD only**; no user review submissions in this pass.

## Key Decisions & Trade-offs

- **Reuse the existing `published` flag**: No new status enum; drafts are simply `published: false`.
- **Hard delete with audit snapshot**: Simpler than soft delete, while `AdminAudit.reviewId` keeps traceability after the row is gone.
- **Server-rendered list + client modal**: Matches the existing admin user-management pattern and keeps filtering/search simple.
- **No user submissions**: Focuses the feature on the requested admin workflow; a moderation queue can be added later.
- **Cap at 100 rows**: Keeps the single page simple; pagination can follow if review volume grows.
