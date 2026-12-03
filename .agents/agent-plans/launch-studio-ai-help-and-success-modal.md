# Plan: Launch Studio AI Help, Success Modal & Launch Network

**Status**: Done

## Summary

Add three UX pieces to the Launch Studio:

1. **Launch network selector** — a dropdown as the first field of Step 1 with **Solana (SOL)**, **BNB Chain (BNB)**, and **Robinhood Chain**. Solana is selected by default.
2. **“Get AI Help” button** — top-right of the `/launch` page header. Opens `https://t.me/Rugpulltooldev` in a new tab for quick help.
3. **Success modal** — after the user passes final validation and clicks **Create Token**, show a modal containing a green success alert (“Coin creation successful”), a short confirmation line, and a **View summary** button. Closing the modal reveals the existing captured-form summary behind it.

This remains a **UI-only** flow: no upload, transaction, or signing is added. The success message confirms the captured form, not an on-chain confirmation.

The network selection is also reflected in the amount units:

- Solana → `SOL`
- BNB Chain → `BNB`
- Robinhood Chain → `Robinhood Chain`

No currency unit is hardcoded; the symbol/name is derived from the selected network.

## Scope

- **In-Scope**
  - Add a `launchNetwork` field to the form model with the three supported networks and a Solana default.
  - Render the network dropdown as the first field of Step 1.
  - Derive amount labels/suffixes from the selected network in Step 2, Step 3, and the summary.
  - Add the `Get AI Help` external link to the `/launch` page header, right-aligned.
  - Add a success modal component and open it on the final valid `Create Token` submit.
  - Reset/close the modal correctly when the user starts over.
- **Out-of-Scope / Deferred**
  - Real coin creation, uploads, transactions, cross-chain wallet switching, or on-chain confirmation.
  - Network-specific launch logic or API payloads.
  - Changes to the Telegram bot/account or AI chat integration.
  - Persisting the modal or network selections across reloads.
  - Any change to Step 1–3 validation rules.
  - Changes to the global footer or other Telegram links.

## Behaviour Specification

### Launch network (`components/launch/launch-form.ts`)

- Add:
  - `export type LaunchNetwork = "solana" | "bnb" | "robinhood";`
  - `export const LAUNCH_NETWORKS` — ordered list of:
    - `{ value: "solana", label: "Solana (SOL)", amountUnit: "SOL" }`
    - `{ value: "bnb", label: "BNB Chain (BNB)", amountUnit: "BNB" }`
    - `{ value: "robinhood", label: "Robinhood Chain", amountUnit: "Robinhood Chain" }`
  - `launchNetwork: LaunchNetwork` on `LaunchFormState`, default `"solana"` in `initialLaunchForm`.
  - `getNetworkAmountUnit(network: LaunchNetwork): string` helper.
- Validation: no new rule; the field always has a valid default.

### Step 1 UI (`components/launch/steps/TokenDetailsStep.tsx`)

- Add a **Launch network** field as the **first field**, above Name.
- Render a `<select>` using the existing `selectCls` and `LAUNCH_NETWORKS`; `onChange` calls `update("launchNetwork", value as LaunchNetwork)`.
- Keep Name, Ticker, Decimals, Description, socials, Fake Marketcap, Image, and revoke toggles in their current order after it.

### Amount units in Step 2 / Step 3

- In `components/launch/steps/BundledWalletsStep.tsx`:
  - Compute `const amountUnit = getNetworkAmountUnit(form.launchNetwork);`
  - Label `Dev Buy Amount (${amountUnit})`.
  - In `Amount` allocation mode, the total reads `Total: 1.25 ${amountUnit}` (percentage mode remains `%`).
  - Per-row input `aria-label` may include the unit (e.g. `Wallet 1 allocation amount in BNB`).
  - Percentage inputs remain suffixed with `%`.
- In `components/launch/steps/VolumeBotStep.tsx`:
  - Labels become `Allocated Amount (${amountUnit})`, `Min Buy Amount (${amountUnit})`, `Max Buy Amount (${amountUnit})`.
- Changing the network does **not** clear entered values; only the displayed unit changes.

### Summary (`components/launch/LaunchStudio.tsx`)

- In the **Contract creation** section add `Launch network` showing the selected network label.
- In the **Bundled wallets** section:
  - `Dev buy` value appends the network unit.
  - Amount-mode allocations append the network unit; percentage allocations keep `%`.
- In the **Auto-Volume** section: allocated/min/max values append the network unit.
- Use `getNetworkAmountUnit(form.launchNetwork)` so the symbol/name always matches the selection.

### Get AI Help button (`app/(shell)/launch/page.tsx`)

- Place it inside the existing `<header>`:
  - Header becomes a flex row: `flex items-start justify-between gap-4`.
  - `<h1>Launch Studio</h1>` on the left.
  - Anchor on the right:
    - Label: **Get AI Help**
    - `href="https://t.me/Rugpulltooldev"`
    - `target="_blank"` and `rel="noopener noreferrer"`
    - Style: `btn btn-outline btn-sm gap-1.5` (daisyUI theme tokens only).
    - Icon: `Sparkles` from `lucide-react`.
- Keep the currently commented-out description block untouched.
- The button must not render on the Paywall path (it lives in the entitled-user header only).

### Success modal (`components/launch/LaunchSuccessModal.tsx`, new)

- Presentational client component with props `{ open: boolean; onClose: () => void }`.
- Pattern: match the existing modal in `components/admin/UserEditorModal.tsx`:
  - Conditional render `open && …`.
  - `<div className="modal modal-open">`.
  - `<div className="modal-box max-w-md">`.
  - `<div className="modal-backdrop bg-black/60" onClick={onClose} />`.
- Content:
  - Green alert: `role="alert"`, `alert alert-success`, with a `CheckCircle2` icon and the text **Coin creation successful**.
  - One-line explanation, e.g. “Your token configuration has been captured.” (chain-neutral).
  - Primary button **View summary** (`btn btn-primary btn-block`) that calls `onClose`.
  - Accessible dialog semantics: `role="dialog"`, `aria-modal="true"`, `aria-labelledby` pointing at the success message.
  - Close on backdrop click.
- No auto-dismiss timer.

### Wiring (`components/launch/LaunchStudio.tsx`)

- Add `const [showSuccess, setShowSuccess] = useState(false)`.
- In `handleSubmit`, when the final step (step 2) passes validation:
  - `setSubmitted(true)`.
  - `setShowSuccess(true)`.
- When `submitted` is true, render the summary **and** the modal together:
  - `<LaunchSummary form={form} onReset={reset} />`
  - `<LaunchSuccessModal open={showSuccess} onClose={() => setShowSuccess(false)} />`
- In `reset()`: `setShowSuccess(false)` alongside the existing resets.
- The modal opens over the summary; **View summary** closes it and leaves the summary visible.
- Do not trigger the modal on step 1 → 2 or step 2 → 3 transitions.

## Implementation Steps

### Phase 1: Network Model & Selector

1. **Update `components/launch/launch-form.ts`.**
   - Add `LaunchNetwork`, `LAUNCH_NETWORKS`, `launchNetwork` (default `"solana"`), and `getNetworkAmountUnit`.
   - No validation changes.
   - *Dependencies*: None.

2. **Add the dropdown to `components/launch/steps/TokenDetailsStep.tsx`.**
   - Render **Launch network** as the first field using `selectCls` and `LAUNCH_NETWORKS`.
   - *Dependencies*: Step 1.

3. **Apply the selected unit in `components/launch/steps/BundledWalletsStep.tsx` and `components/launch/steps/VolumeBotStep.tsx`.**
   - Derive the unit from `form.launchNetwork`.
   - Update amount labels and the amount-mode total.
   - *Dependencies*: Step 1.

### Phase 2: Header Link

4. **Update `app/(shell)/launch/page.tsx`.**
   - Import `Sparkles`.
   - Change the header to a flex row and add the `Get AI Help` anchor with the exact URL, `target="_blank"`, and `rel="noopener noreferrer"`.
   - Keep auth/paywall logic and the commented description unchanged.
   - *Dependencies*: None (parallel with Phase 1).

### Phase 3: Modal Component

5. **Create `components/launch/LaunchSuccessModal.tsx`.**
   - Implement the modal per the behaviour spec using daisyUI `modal`, `modal-box`, `modal-backdrop`, `alert alert-success`, and `btn` classes.
   - Add `"use client"` — it receives an `onClose` callback.
   - *Dependencies*: None (parallel with Phases 1–2).

### Phase 4: Wiring & Summary

6. **Update `components/launch/LaunchStudio.tsx`.**
   - Add the `showSuccess` state.
   - Set it on final valid submit.
   - Render `LaunchSuccessModal` alongside `LaunchSummary` in the submitted branch.
   - Clear it in `reset()`.
   - Add `Launch network` to the summary and append the derived unit to amount values.
   - *Dependencies*: Steps 1–5.

### Phase 5: Verification

7. **Typecheck and manual check.**
   - `npx tsc --noEmit`
   - `npm run dev` (port 3001), open `/launch` as an entitled user:
     - Step 1 starts with a `Launch network` dropdown defaulting to **Solana (SOL)**.
     - Select **BNB Chain (BNB)** → Step 2/3 amount labels show `BNB`; step back to Step 1 and confirm the selection persists.
     - Select **Robinhood Chain** → amount labels show `Robinhood Chain`; summary reflects it.
     - Switch back to **Solana (SOL)** → labels show `SOL`.
     - `Get AI Help` appears at the top right of the page header.
     - Clicking it opens `https://t.me/Rugpulltooldev` in a new tab; the Launch Studio stays open.
     - Complete all three steps with valid values and click **Create Token** → the success modal opens with the green **Coin creation successful** alert.
     - Click **View summary** → the modal closes and the captured-form summary is visible, including the selected network and correct units.
     - Click **Start over** → the wizard returns to Step 1, the network resets to Solana, and the modal does not reappear.
     - Confirm the modal does **not** open when moving Next from Step 1 or Step 2.
     - Confirm no network request fires on final submit.
   - Confirm no new colors were introduced; only existing `primary`, `success`, and `base-*` tokens.
   - *Dependencies*: Steps 1–6.

## Relevant Files & Symbols

- `components/launch/launch-form.ts`: `LaunchNetwork`, `LAUNCH_NETWORKS`, `launchNetwork`, `getNetworkAmountUnit`, `initialLaunchForm`.
- `components/launch/steps/TokenDetailsStep.tsx`: new Launch network select as the first field.
- `components/launch/steps/BundledWalletsStep.tsx`: unit-aware labels and amount-mode total.
- `components/launch/steps/VolumeBotStep.tsx`: unit-aware labels.
- `components/launch/LaunchStudio.tsx`: `showSuccess`, `handleSubmit` final branch, `reset()`, submitted render branch, summary network row and units.
- `components/launch/LaunchSuccessModal.tsx` (new): `LaunchSuccessModal({ open, onClose })`.
- `app/(shell)/launch/page.tsx`: header flex row + `Get AI Help` anchor; auth/paywall unchanged.
- `components/admin/UserEditorModal.tsx`: reference for the existing `modal modal-open` / `modal-box` / `modal-backdrop` pattern.
- `components/launch/LaunchFields.tsx`: no changes.
- `app/api/*`: no changes.

## Verification Plan

1. **Automated**
   - `npx tsc --noEmit` — no TypeScript errors.
   - `npm run lint` is not usable in this repo until an ESLint config is added (Next prompts interactively); skip or note it.
2. **Manual**
   - The checks listed in Phase 5 Step 7.
   - Confirm the Telegram URL is exactly `https://t.me/Rugpulltooldev` and opens in a new tab.
   - Confirm the modal’s success text is exactly **Coin creation successful**.
   - Confirm amount units match the selected network everywhere (Step 2, Step 3, summary).
   - Confirm the summary remains reachable after closing the modal.

## Context & Decisions Log

- **2026-12-03**: User request: "they should be a button at the top right of the Launch studio page saing AI mood which will navigate the user to the telegram account to get a quick help https://t.me/Rugpulltooldev".
- **2026-12-03**: User request: "at the end of the form, they should be an alert saying coin con creation successful".
- **2026-12-03**: User chose the button label **“Get AI Help”** (not “AI Mode” / “AI Mood”).
- **2026-12-03**: User chose a new tab for the Telegram link.
- **2026-12-03**: User chose the success message to be **in a modal** rather than a plain inline alert.
- **2026-12-03**: User chose the modal content: **success alert + View summary button**, with the captured-form summary behind it.
- **2026-12-03**: User request: "add a field to select the coin launc network where it will be a dropdown ofr SOL, BNB and the other once".
- **2026-12-03**: User chose dropdown options **Solana (SOL)**, **BNB Chain (BNB)**, and **Robinhood Chain**.
- **2026-12-03**: User chose the network dropdown as the **first field in Step 1**.
- **2026-12-03**: User chose **Solana as the default** network.
- **2026-12-03**: User chose to **show the selected network’s symbol** on amount fields again (SOL / BNB / network name).
- **2026-12-03**: User chose **“Robinhood Chain”** as the displayed amount unit for the Robinhood network.

## Key Decisions & Trade-offs

- **Network-unit mapping**: `Solana → SOL`, `BNB Chain → BNB`, `Robinhood Chain → Robinhood Chain`. The label is derived, never hardcoded, so adding a network only requires a config entry.
- **Label interpreted as “Get AI Help”**: The request’s “AI mood” reads like a typo; the chosen label is clearer.
- **Modal over summary**: The summary is rendered behind the modal, so closing it reveals useful details without another navigation step.
- **No auto-dismiss**: The success confirmation stays until the user acts, matching the chosen “View summary” flow.
- **Network change preserves values**: Amounts are unitless numbers internally; switching networks relabels them without clearing user input.
- **Cosmetic success**: Since launch execution is still not wired, the message describes a captured form, not a confirmed on-chain token. The supporting copy avoids claiming a transaction occurred.
- **Reuse existing modal pattern**: Matches the admin modal styling and avoids introducing a new dialog library.
