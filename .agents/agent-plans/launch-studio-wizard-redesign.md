# Plan: Launch Studio 3-Step Wizard Redesign

**Status**: Done

## Summary

Replace the current single-screen Launch Studio form with a centered, three-step wizard that mirrors the provided screenshots:

1. **Contract creation** — token details, socials, fake market cap, image, and four revoke toggles.
2. **Bundled wallets** — dev buy, bundled buy, wallet count, slippage, and bundled launch type.
3. **Auto-Volume** — allocated amount, min/max buy, slippage, and delay.

This first pass is **UI-only**: the wizard collects and validates state locally and the final `Create Token` action shows a captured-summary placeholder. No IPFS upload, no transaction build, and no signing are wired yet — those will be defined in the next phase. The existing `/api/launch` and `/api/upload` routes stay untouched.

The wallet-connection button is removed from the top navbar (desktop and mobile) and from the Launch Studio page. The app-wide wallet provider and wallet usage in checkout/positions remain intact because those flows still sign transactions.

Styling uses the **existing app theme tokens** (daisyUI `base-*`, `primary`, `card`, `btn`, `input`), not the green neon look from the screenshots. The screenshots are the structural/field reference only.

## Scope

- **In-Scope**
  - Rewrite `components/launch/LaunchStudio.tsx` into a client-side 3-step wizard with local form state, validation, and Back/Next + clickable completed steps.
  - New presentational step components and shared field primitives under `components/launch/`.
  - All fields visible in the four screenshots (including Decimals, Fake Marketcap, Revoke toggles, Bundled wallets, Volume bot).
  - Remove `ConnectButton` / `ConnectButtonMobile` from the navbar (desktop + mobile menu).
  - Remove wallet-connect UI and all wallet hooks from the Launch Studio component.
  - Update the `/launch` page header copy to describe the three-step flow.
- **Out-of-Scope / Deferred**
  - Real launch execution (IPFS pinning, mint keypair creation, PumpPortal transaction build, signing, broadcast).
  - Changes to `app/api/launch/route.ts` and `app/api/upload/route.ts`.
  - Wallet removal from checkout (`components/billing/CheckoutClient.tsx`) and positions (`components/portfolio/PositionPanel.tsx`).
  - Persisting wizard state across page reloads or between users.
  - Backend validation or storage of bundled/volume-bot settings.
  - Any green/neon restyling; the app theme is authoritative.

## Implementation Steps

### Phase 1: Form Model & Shared Primitives

1. **Create a typed form model** in `components/launch/launch-form.ts`.
   - Export `LaunchFormState` covering all three sections:
     - `name: string`, `ticker: string`, `decimals: string` (default `"9"`), `description: string`, `website: string`, `twitter: string`, `telegram: string`, `fakeMarketcap: string`, `imageFile: File | null`.
     - `revoke: { update: boolean; freeze: boolean; mint: boolean; bundling: boolean }` (all default `false`).
     - `devBuySol: string` (default `"0"`), `bundledBuySol: string`, `bundledWalletCount: string`, `bundledSlippage: string` (default `"15"` — note screenshot labels it `(0 - 1)`; store the raw string and validate against the screenshot range in step 2), `bundledLaunchType: "safe"` (single `Safe Mode` option for now, select structured for future values).
     - `allocatedAmountSol: string`, `minBuySol: string`, `maxBuySol: string`, `volumeSlippage: string`, `delaySec: string`.
   - Export `initialLaunchForm: LaunchFormState`.
   - Export per-step validation helpers returning `Record<string, string>` / boolean:
     - Step 1: `name` required ≤ 32; `ticker` 1–10 alphanumeric (uppercased on input); `decimals` integer 0–9; `fakeMarketcap` empty or 0–100000; `imageFile` required to advance.
     - Step 2: `devBuySol` ≥ 0; `bundledBuySol` ≥ 0; `bundledWalletCount` integer 0–24; `bundledSlippage` within the screenshot's `0 – 1` range.
     - Step 3: `allocatedAmountSol` ≥ 0; `minBuySol` ≥ 0; `maxBuySol` ≥ `minBuySol`; `volumeSlippage` in `0 – 1`; `delaySec` integer ≥ 0.
   - *Dependencies*: None.

2. **Create shared field primitives** in `components/launch/LaunchFields.tsx`.
   - Reuse the existing `Field` label/hint layout and `inputCls`/textarea styles from the current `LaunchStudio.tsx` (daisyUI classes only).
   - Add `StepShell` (card wrapper with title + step description) and `StepNav` (Back / Next / Create Token button row) if not kept inline.
   - Use `text-sm`/`text-[15px]` sizing consistent with the recent landing-page typography bump.
   - *Dependencies*: Parallel with Step 1.

### Phase 2: Step Components

3. **Build `components/launch/steps/TokenDetailsStep.tsx` (Section 1: "Create Your Solana Token").**
   - Fields in screenshot order: **Name**, **Ticker**, **Decimals** (number, default 9, min 0 max 9), **Description** (textarea), **Website**, **Twitter**, **Telegram**, **Fake Marketcap (0 - 100,000)** (number), **Image**.
   - Image control: dashed upload box with live preview via `URL.createObjectURL`; revoke the object URL when the file changes or the component unmounts; hidden `<input type="file" accept="image/png,image/jpeg,image/webp,image/gif">`; show filename when selected.
   - Revoke toggles row: four labeled checkbox/toggle items — **Revoke Update**, **Revoke Freeze**, **Revoke Mint**, **Revoke Bundling** — all default off.
   - Submission button for this step is **Next** (not Create Token); the wizard controls advancement.
   - *Dependencies*: Steps 1–2.

4. **Build `components/launch/steps/BundledWalletsStep.tsx` (Section 2: "Your Bundled Wallets").**
   - Fields in screenshot order: **Dev Buy Amount (SOL)**, **Bundled Buy Amount (SOL)**, **Bundled Wallets Amount (max 24)**, **Slippage (0 - 1)**, **Bundled Launch Type** (select, `Safe Mode` default/only option).
   - Show inline validation errors under invalid fields.
   - *Dependencies*: Steps 1–2.

5. **Build `components/launch/steps/VolumeBotStep.tsx` (Section 3: "Volume Bot Settings").**
   - Fields in screenshot order: **Allocated Amount (SOL)**, **Min Buy Amount (SOL)**, **Max Buy Amount (SOL)**, **Slippage (0 - 1)**, **Delay (in sec)**.
   - Final action is **Create Token**; because this pass is UI-only it must not call any API. On click, validate step 3 and show the captured-summary placeholder (Step 7).
   - *Dependencies*: Steps 1–2.

### Phase 3: Wizard Orchestration

6. **Rewrite `components/launch/LaunchStudio.tsx` as the wizard shell.**
   - `"use client"` component with `useState<LaunchFormState>(initialLaunchForm)`, `currentStep` (`0 | 1 | 2`), `maxVisitedStep`, and `submitted` flag.
   - Render a centered `card card-border bg-base-200/50` with `max-w-2xl` (single column; remove the old right-hand pre-flight sidebar).
   - Progress header: numbered dots `1 Contract creation`, `2 Bundled wallets`, `3 Auto-Volume`. Current step uses `bg-primary text-primary-content`; completed steps are clickable/visited; future steps are disabled. Use the existing daisyUI `primary` token, not green.
   - Navigation: Step 1 and 2 show **Back** (hidden on step 1) and **Next**; step 3 shows **Back** and **Create Token**. Clicking a completed step jumps to it.
   - Remove all wallet code from this file: `useConnection`, `useWallet`, `ConnectButton`, `Wallet` icon, `connected`/`publicKey`/`signTransaction`, `ready`, `launch()`, `Stage`, `LaunchResult`, `labelFor`, `estimatedCost`, and wallet pre-flight rows.
   - Keep the old `LaunchResult` only if still referenced elsewhere; otherwise delete it. Do not leave unused imports (`Keypair`, `VersionedTransaction`, `Rocket`, `Loader2`, `ShieldCheck`, `AlertTriangle`, etc.).
   - *Dependencies*: Steps 1–5.

7. **Add the UI-only submit state.**
   - On valid final submit, render an inline summary card (replacing or overlaying the wizard) that lists the captured token details, revoke flags, bundled-wallet values, and volume-bot values.
   - Include a clear message such as: "Form captured. Launch wiring is the next step — no transaction has been signed." and a **Start over** button that resets state to `initialLaunchForm` and step 0.
   - No `fetch("/api/upload")`, `fetch("/api/launch")`, wallet call, or network request in this flow.
   - *Dependencies*: Step 6.

### Phase 4: Remove Wallet Connect UI

8. **Edit `components/Navbar.tsx`.**
   - Remove the `ConnectButton, ConnectButtonMobile` import.
   - Mobile dropdown: delete the `{authed && (<li ...><ConnectButtonMobile /></li>)}` block.
   - Desktop end area: delete the `<div className="hidden lg:block"><ConnectButton /></div>` block.
   - Keep the account avatar dropdown, plan badge, admin/positions links, sign-out, and the unauthenticated `Sign in` button unchanged.
   - *Dependencies*: None (parallel with Phases 1–3).

9. **Update `app/(shell)/launch/page.tsx`.**
   - Keep server session + entitlement check and `Paywall` behavior unchanged.
   - Update `<header>` copy and metadata description to describe the three-step flow ("Contract creation → bundled wallets → auto-volume") without promising wallet signing.
   - Leave `<LaunchStudio />` import/render as-is.
   - *Dependencies*: Step 6.

### Phase 5: Verification

10. **Typecheck, lint, and build.**
    - `npx tsc --noEmit`
    - `npm run lint`
    - `npm run build` (optional if Prisma/env is configured; at minimum typecheck + lint)
    - *Dependencies*: Steps 1–9.

## Relevant Files & Symbols

- `components/launch/LaunchStudio.tsx`: full rewrite; remove wallet hooks and the two-column pre-flight layout. Keep the `LaunchStudio` named export consumed by the page.
- `components/launch/launch-form.ts` (new): `LaunchFormState`, `initialLaunchForm`, step validators.
- `components/launch/LaunchFields.tsx` (new): `Field`, `inputCls`, `textareaCls`, `StepShell`, `StepNav`.
- `components/launch/steps/TokenDetailsStep.tsx` (new): Section 1 fields + image preview + revoke toggles.
- `components/launch/steps/BundledWalletsStep.tsx` (new): Section 2 fields.
- `components/launch/steps/VolumeBotStep.tsx` (new): Section 3 fields.
- `components/Navbar.tsx`: remove `ConnectButton`, `ConnectButtonMobile` imports and both render sites.
- `app/(shell)/launch/page.tsx`: copy/metadata updates only; keep auth + paywall.
- `components/wallet/ConnectButton.tsx`: reuse `Field`/input styling patterns; do not modify.
- `app/api/launch/route.ts`, `app/api/upload/route.ts`: reference only — must remain untouched in this phase.
- `components/billing/CheckoutClient.tsx`, `components/portfolio/PositionPanel.tsx`: **not modified**; wallet connect remains there.
- `app/globals.css`: reference for daisyUI theme tokens; no changes expected.

## Verification Plan

1. **Automated**
   - `npx tsc --noEmit` — no TypeScript errors, no unused wallet imports in `LaunchStudio`.
   - `npm run lint` — no ESLint errors.
2. **Manual (dev server `npm run dev`, port 3001)**
   - Signed-out navbar shows `Sign in` only; no wallet button on desktop or in the mobile menu.
   - Signed-in navbar keeps the avatar menu, plan badge, positions/admin links, and sign-out; no wallet button.
   - `/launch` (as an entitled user) renders a centered card with a 1-2-3 stepper and no wallet connect prompt anywhere.
   - Step 1: all listed fields render; Decimals defaults to `9`; image preview works and the filename appears; Next is blocked while required fields are invalid/empty.
   - Step 2: all bundled-wallet fields render; invalid wallet count (>24) blocks Next; Back returns to Step 1 with values preserved.
   - Step 3: all volume-bot fields render; max < min blocks Create Token; Create Token shows the captured summary and no network request is fired (check DevTools Network).
   - Completed-step dots are clickable; future-step dots are disabled.
   - `/checkout` and `/portfolio` still show wallet connect as before (out-of-scope paths unaffected).
   - Confirm no green/neon colors were introduced; components use existing `primary`/`base-*` tokens in both light and dark themes.

## Context & Decisions Log

- **2026-12-03**: "i want to change the whole concept of the Launc studio form" — redesign the Launch Studio into the 3-section flow shown in the screenshots.
- **2026-12-03**: "remove the wallet connection button entirelly form the application on nav an in the Launch studio page" — remove wallet connect from the navbar and Launch Studio. Checkout/positions are not part of this request.
- **2026-12-03**: Screenshot mapping confirmed by the user: images 1–2 = Section 1 (Contract creation), image 3 = Section 2 (Bundled wallets), image 4 = Section 3 (Auto-Volume).
- **2026-12-03**: User chose **single-page wizard** with a 1-2-3 progress header.
- **2026-12-03**: User chose **UI-only, no-op placeholder** for Create Token in this first pass ("first i want you to build the form then ill inform on what to do next").
- **2026-12-03**: User chose to remove wallet UI from **navbar + Launch Studio only**, leaving checkout/positions intact.
- **2026-12-03**: User confirmed **all screenshot fields** should be included, including Decimals, Fake Marketcap, the four Revoke toggles, bundled wallets, and volume bot settings.
- **2026-12-03**: User chose a **centered wizard card** over the current two-column + pre-flight layout.
- **2026-12-03**: User chose **Back/Next plus clickable completed steps** for navigation.
- **2026-12-03**: User: "dont use the color form the image, use the theme we already had to build the form" — use existing daisyUI theme tokens.

## Key Decisions & Trade-offs

- **UI-only first pass**: Avoids half-wiring a new signing flow while the next phase (bundled wallets, volume bot, revoke behavior) is undefined. Existing launch APIs are preserved for later.
- **Centered single column**: Loses the always-visible pre-flight disclosure sidebar. Pre-flight/authority disclosure can return as a review step or summary in the next phase.
- **Slippage 0–1 labels**: The screenshots show `Slippage (0 - 1)`, so the form stores the raw value and validates against that range. Conversion to the percent value expected by `/api/launch` is deferred to the wiring phase.
- **Fake Marketcap**: Captured and displayed only; not used to compute supply, price, or transactions in this phase.
- **Bundled Launch Type**: Rendered as a select with `Safe Mode` as the only option for now; the control is structured so options can be added without a layout change.
- **Revoke toggles**: Pure local state in this phase; no authority-revocation transaction is built.
- **Wallet provider retained**: `components/wallet/*` and the root `Providers` stay because checkout and positions still require wallet signing.
