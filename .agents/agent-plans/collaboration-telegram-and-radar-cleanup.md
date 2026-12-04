# Plan: Collaboration Telegram Link & Radar Page Cleanup

**Status**: Done

## Summary

Three related landing-page changes:

1. **Collaboration section** — add a **“Collaborate on Telegram”** link under the existing copy. Opens `https://t.me/Rugpulltooldev` in a new tab.
2. **Remove `/dashboard` and `/token/[mint]`** — delete both pages and their now-dead supporting UI/API, and clean up every internal link that pointed at them.
3. **Recently Rugpulled Tokens** — clicking a coin opens its **DexScreener pair page** in a new tab. If a pair URL is missing, fall back to the token’s **Solscan** page.

No redirects are added; old URLs simply 404.

## Scope

- **In-Scope**
  - Add the Telegram link to `Collaboration` in `components/landing/Sections.tsx`.
  - Delete `app/(shell)/dashboard/page.tsx` and `app/(shell)/token/[mint]/page.tsx`.
  - Delete the supporting `components/TokenTable.tsx` and `app/api/token/[mint]/route.ts` because they only served the removed pages.
  - Update remaining `/dashboard` links in the navbar, footer, paywall, and about page to `/#rugs`.
  - Change `RecentlyRuggedTokens` coin rows from internal `Link` to external `<a>` with `target="_blank"` and `rel="noopener noreferrer"`.
- **Out-of-Scope / Deferred**
  - Redirects for removed URLs.
  - Deleting unrelated unused components (`CountdownRefresh`, etc.).
  - Changes to `/api/rugs`, the scanner pipeline, or the landing Features/How it works sections.
  - A new dashboard/radar page.

## Behaviour Specification

### 1. Collaboration Telegram link

In `components/landing/Sections.tsx`, under the existing `SectionHead` copy inside `Collaboration`, add:

```tsx
<p className="mt-3 max-w-2xl">
  <a
    href="https://t.me/Rugpulltooldev"
    target="_blank"
    rel="noopener noreferrer"
    className="link link-primary text-sm font-medium"
  >
    Collaborate on Telegram
  </a>
</p>
```

- Label exactly: **Collaborate on Telegram**.
- Opens in a new tab.
- No button, icon, or extra copy.

### 2. Remove the Radar and Token pages

Delete:

- `app/(shell)/dashboard/page.tsx` (the `/dashboard` route).
- `app/(shell)/token/[mint]/page.tsx` (the `/token/[mint]` route).
- `components/TokenTable.tsx` — only imported by the dashboard and contains `/token/[mint]` links.
- `app/api/token/[mint]/route.ts` — only consumed by the removed token page.

Keep:

- `app/api/rugs/route.ts` — still powers the landing “Recently Rugpulled Tokens” section.
- `components/StatCard.tsx`, `components/CountdownRefresh.tsx` — harmless if now unused; out of scope.
- Scanner/risk libraries (`lib/scan.ts`, `lib/rugcheck.ts`, etc.) — still used by `/api/rugs`.

### 3. Clean up internal links

Replace every remaining `/dashboard` link with `/#rugs`:

- `components/Navbar.tsx` — `{ href: "/dashboard", label: "Rugs" }` → `{ href: "/#rugs", label: "Rugs" }`.
- `components/Footer.tsx` — `{ href: "/dashboard", label: "Risk radar" }` → `{ href: "/#rugs", label: "Risk radar" }`.
- `components/billing/Paywall.tsx` — “Back to Rugs” button → `href="/#rugs"`.
- `app/(shell)/about/page.tsx` — “Back to Radar” button → `href="/#rugs"`.

No other `/dashboard` or `/token/` references should remain in app code after the deletions (the only remaining mentions may be in `README.md`/historical plans, which are out of scope).

### 4. Recently Rugpulled Tokens external links

In `components/landing/RecentlyRuggedTokens.tsx`:

- Remove the `next/link` import if no longer used.
- For each token compute:
  ```ts
  const externalUrl =
    token.pairUrl || `https://solscan.io/token/${token.mint}`;
  ```
- Replace the internal `<Link href={`/token/${token.mint}`}>` with:
  ```tsx
  <a
    href={externalUrl}
    target="_blank"
    rel="noopener noreferrer"
    className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-base-200/60 sm:px-4"
  >
  ```
- Keep the row contents, Rugged badge, and styling unchanged.
- Optionally add a small `ExternalLink` icon from `lucide-react` at the end of the row to signal the new-tab behaviour. If added, keep it muted and `aria-hidden`.

Rationale: `RugToken.pairUrl` is the DexScreener URL produced by the scanner (`lib/scan.ts`) for every enriched token; the Solscan URL is a reliable fallback when enrichment had no pair URL.

## Implementation Steps

### Phase 1: Collaboration Link

1. **Update `components/landing/Sections.tsx`.**
   - Add the `Collaborate on Telegram` anchor under the existing `Collaboration` copy.
   - *Dependencies*: None.

### Phase 2: Remove Dead Routes & Links

2. **Delete the removed pages and their dead support.**
   - Delete `app/(shell)/dashboard/page.tsx`.
   - Delete `app/(shell)/token/[mint]/page.tsx`.
   - Delete `components/TokenTable.tsx`.
   - Delete `app/api/token/[mint]/route.ts`.
   - *Dependencies*: None.

3. **Update remaining `/dashboard` links.**
   - `components/Navbar.tsx`, `components/Footer.tsx`, `components/billing/Paywall.tsx`, `app/(shell)/about/page.tsx` → `/#rugs`.
   - *Dependencies*: Step 2.

### Phase 3: External Coin Links

4. **Update `components/landing/RecentlyRuggedTokens.tsx`.**
   - Use `token.pairUrl` first, Solscan fallback.
   - Switch from `Link` to `<a target="_blank" rel="noopener noreferrer">`.
   - Remove the now-unused `next/link` import.
   - *Dependencies*: None.

### Phase 4: Verification

5. **Typecheck and manually verify.**
   - `npx tsc --noEmit`
   - `npm run dev`, open `/`:
     - Collaboration section shows “Collaborate on Telegram” and opens `https://t.me/Rugpulltooldev` in a new tab.
     - Recently Rugpulled Tokens rows open DexScreener (or Solscan if no pair URL) in a new tab; the landing page stays open.
     - Navbar “Rugs”, footer “Risk radar”, Paywall “Back to Rugs”, and About “Back to Radar” point to `/#rugs`.
   - Open `/dashboard` and `/token/<mint>` → 404.
   - Confirm no remaining internal links to `/dashboard` or `/token/` in app code.
   - *Dependencies*: Steps 1–4.

## Relevant Files & Symbols

- `components/landing/Sections.tsx`: `Collaboration`.
- `components/landing/RecentlyRuggedTokens.tsx`: `RecentlyRuggedTokens`, `RugToken.pairUrl`.
- `app/(shell)/dashboard/page.tsx`: delete entire route.
- `app/(shell)/token/[mint]/page.tsx`: delete entire route.
- `app/api/token/[mint]/route.ts`: delete (only consumed by the removed token page).
- `components/TokenTable.tsx`: delete (only consumed by the dashboard; links to removed `/token`).
- `components/Navbar.tsx`: “Rugs” href.
- `components/Footer.tsx`: “Risk radar” href.
- `components/billing/Paywall.tsx`: “Back to Rugs” href.
- `app/(shell)/about/page.tsx`: “Back to Radar” href.
- `app/api/rugs/route.ts`: unchanged; still used by the landing list.
- `lib/scan.ts`: reference for `pairUrl` generation.

## Verification Plan

1. **Automated**
   - `npx tsc --noEmit` — no missing imports after deletions.
   - `npm run lint` is not configured in this repo yet (Next prompts interactively); skip or note it.
2. **Manual**
   - Landing:
     - Collaboration link renders and opens the Telegram group in a new tab.
     - Recently Rugpulled Tokens links open external DexScreener/Solscan pages in a new tab.
   - Removed routes:
     - `/dashboard` returns 404.
     - `/token/<any-mint>` returns 404.
   - Navigation:
     - Navbar “Rugs”, footer “Risk radar”, Paywall, and About links scroll to `/#rugs`.
   - Regression:
     - `/api/rugs` still returns data and the landing list still renders.
     - `/portfolio`, `/launch`, `/wallet`, `/admin`, and `/reviews` are unaffected.

## Context & Decisions Log

- **2026-12-04**: User request: add a Telegram collaboration link in the Collaboration section.
- **2026-12-04**: User requested removing the `/token` page and `/dashboard` page.
- **2026-12-04**: User requested “Recently Rugpulled Tokens” coins open a new tab on DexScreener or Solscan depending on the network.
- **2026-12-04**: User chose the link label **“Collaborate on Telegram”**.
- **2026-12-04**: User chose **DexScreener first with Solscan fallback** for coin links.
- **2026-12-04**: User chose to **delete the removed pages and functionality with no redirects**: “i dont think ther is a link to those pages, so just delete them and the functionality”.
- **Implementation note**: internal references do exist (navbar, footer, paywall, about, TokenTable). They will be updated or deleted so nothing points at the removed routes.

## Key Decisions & Trade-offs

- **No redirects**: Matches the user’s request; old bookmarks will 404.
- **Delete dead code**: `TokenTable` and `/api/token/[mint]` are removed because their only consumer was the deleted token page.
- **DexScreener first**: The scanner already produces `pairUrl`; using it is accurate across networks. Solscan is a safe Solana-only fallback.
- **Text link in Collaboration**: Keeps the section plain while providing the requested contact path.
- **`/#rugs` reuse**: The landing page already hosts the recently rugged list, so existing “Rugs/Risk radar” links retain a useful destination.
