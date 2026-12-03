# Plan: Step 2 Dynamic Per-Wallet Allocation Inputs

**Status**: Done

## Summary

Enhance Step 2 (**Your Bundled Wallets**) of the Launch Studio wizard so the form reacts to the wallet count:

- The user enters how many wallets to generate — **no maximum** (previously 24).
- The form renders **one allocation input per wallet**, inside a scrollable list.
- A **global `% / Amount` toggle** switches the whole list between **percentage of supply** and **exact chain-native amount**.
- In `%` mode, the allocations must total **exactly 100%** before continuing.
- The existing single **Bundled Buy Amount (SOL)** field is removed; the per-wallet rows replace it.

In the same pass, make the whole Launch Studio **chain-agnostic**:

- Remove visible `SOL` labels and suffixes from Step 2, Step 3, and the summary.
- Rename “Create Your Solana Token” to “Create Your Token”.
- Remove Solana wording from the `/launch` page header/metadata.
- Use `Amount` for the exact-amount unit so the form works for Solana, BNB, Robinhood chain, or any future network.

This remains a **UI-only** pass: allocations are captured in local state and shown in the final summary. No wallet generation, upload, transaction build, or signing is added.

## Scope

- **In-Scope**
  - Extend the Step 2 form model with an allocation mode and a per-wallet allocation array.
  - Generate/resize allocation rows as the wallet count changes, with no upper cap.
  - Add `%`/`Amount` mode toggle, per-row inputs, live totals, and `Split evenly` / `Clear` helpers.
  - Validate row values and the 100% total.
  - Remove all user-visible `SOL`/`Solana` wording from the Launch Studio components and `/launch` page copy.
  - Rename internal amount fields from `*Sol` naming to chain-neutral names.
  - Update the final captured-summary in `LaunchStudio` to show the allocation mode and per-wallet values without a currency suffix.
- **Out-of-Scope / Deferred**
  - Actually generating wallets or deriving keypairs.
  - Sending native tokens and converting percentages to token amounts/supply.
  - Network selection UI or backend changes.
  - Backend persistence or API payload changes.
  - Changes outside the Launch Studio components, shared form model, summary, and `/launch` page copy.
  - Virtualization/pagination for huge lists; the full list is rendered inside a scroll container.

## Field & Behavior Specification

### Form state changes (`components/launch/launch-form.ts`)

- Add:
  - `bundledAllocationMode: "percent" | "amount"` — default `"percent"`.
  - `bundledAllocations: string[]` — default `[]`; one entry per generated wallet row.
- Remove:
  - `bundledBuySol: string`.
- Rename (chain-neutral):
  - `devBuySol` → `devBuyAmount`
  - `allocatedAmountSol` → `allocatedAmount`
  - `minBuySol` → `minBuyAmount`
  - `maxBuySol` → `maxBuyAmount`
- Update corresponding `FormErrors` keys through the rename.
- Keep unchanged:
  - `bundledWalletCount`, `bundledSlippage`, `bundledLaunchType`, `volumeSlippage`, `delaySec`.

### Step 2 UI (`components/launch/steps/BundledWalletsStep.tsx`)

Render in this order:

1. **Dev Buy Amount** — amount input, no `SOL` suffix.
2. **Bundled Wallets Amount** — number input, `min={0}`, `step={1}`, **no `max`**; changing it resizes `bundledAllocations`.
3. **Allocation unit** — segmented `% / Amount` toggle above the generated list (daisyUI `join` + `btn btn-sm`).
4. **Per-wallet rows** — only when the wallet count is greater than 0:
   - Wrapper: `max-h-[26rem] overflow-y-auto pr-1` so large counts stay usable without capping.
   - Row label: `Wallet 1`, `Wallet 2`, … for any count.
   - One number input per wallet:
     - `%` mode: `min=0`, `max=100`, `step=0.01`, suffix `%`.
     - `Amount` mode: `min=0`, `step=0.001`, no suffix.
   - Each input has an `aria-label` such as `Wallet 1 allocation percentage` / `Wallet 1 allocation amount`.
   - Per-row validation error renders under the input.
5. **Live total**:
   - `%` mode: `Total: 60% / 100%` plus `40% left` or `Over by 10%`.
   - `Amount` mode: `Total: 1.25` (no unit).
   - In `%` mode an invalid total shows a blocking error above/below the list.
6. **Helpers** (small `btn btn-ghost btn-xs` row):
   - `Split evenly` — visible only in `%` mode. Divides 100 by the wallet count, rounds each row to 2 decimals, and assigns the rounding remainder to the last row so the total is exactly 100.
   - `Clear` — clears every allocation row to `""` in both modes.
7. **Slippage (0 - 1)** — unchanged.
8. **Bundled Launch Type** — unchanged select (`Safe Mode`).

### Behavior details

- Changing the wallet count resizes the array by index:
  - Preserve existing values for rows that still exist.
  - New rows start as `""`.
  - Deleting rows drops their values.
  - Only resize when the parsed count is a non-negative integer. There is **no upper bound**.
  - Guard against non-integer/negative/blank transient values; they must not crash or resize the list.
- Switching `%` ⇄ `Amount` clears all allocation values (prevents `20` meaning `20%` silently becoming an amount of `20`). Show a one-line hint under the toggle: `Switching units clears the current allocations.`
- A wallet count of `0` is valid and renders no rows; `Next` is allowed because bundling is optional.
- Large counts (e.g. 100, 500) render every row in the scroll container; no cap or blocking warning.

### Validation (`validateBundledStep`)

- `devBuyAmount` ≥ 0.
- `bundledWalletCount`: non-negative integer, **unbounded above** (`Number.isSafeInteger` recommended). Blank is an error.
- `bundledSlippage` 0–1 (unchanged).
- If `bundledWalletCount > 0`:
  - Every `bundledAllocations[i]` must be present and numeric.
  - `%` mode: each value 0–100; the sum must equal `100` within a tolerance of `0.01` (handles float rounding from `Split evenly`).
  - `Amount` mode: each value ≥ 0. No total constraint.
- Add error keys:
  - `bundledAllocations` for the list-level total error.
  - `bundledAllocations.${index}` for each row (`FormErrors` type extended with a `` `bundledAllocations.${number}` `` key).

### Step 3 + summary label cleanup

- `components/launch/steps/VolumeBotStep.tsx`:
  - `Allocated Amount (SOL)` → `Allocated Amount`
  - `Min Buy Amount (SOL)` → `Min Buy Amount`
  - `Max Buy Amount (SOL)` → `Max Buy Amount`
  - Placeholders already say `Volume Min Buy` / `Volume Max Buy`; keep or remove stray currency wording.
- `components/launch/launch-form.ts` `STEP_META`:
  - Step 1 title `Create Your Solana Token` → `Create Your Token`.
  - Step 1 description: remove Solana-specific wording if present (currently generic).
- `components/launch/LaunchStudio.tsx` summary:
  - Values render as `0.5` (no `SOL` suffix) for dev buy, min buy, max buy, and allocations.
  - `Allocation mode`: `Percentage` / `Amount`.
  - Add `Bundled wallets` (count) and one `Wallet n` row per non-empty allocation, formatted as `20%` or `0.5`.
  - Remove the `Bundled buy` row.
  - Keep `Slippage` and `Launch type`.
- `app/(shell)/launch/page.tsx`:
  - Metadata description: remove “Solana” (`Build a meme coin in three steps…`).
  - Header copy: already chain-agnostic; verify no currency/chain wording remains.

### Orchestration (`components/launch/LaunchStudio.tsx`)

- Add handlers:
  - `updateAllocation(index, value)` — updates one row and clears `bundledAllocations.${index}` plus the list-level `bundledAllocations` error.
  - `setWalletCount(value)` — updates the count and resizes `bundledAllocations` atomically (or in the same batched handler).
  - `setAllocationMode(mode)` — updates the mode and clears all allocations plus allocation-related errors.
- Pass these handlers to `BundledWalletsStep` in addition to `form`, `update`, and `errors`.

## Implementation Steps

### Phase 1: Chain-Neutral Form Model

1. **Update `components/launch/launch-form.ts`.**
   - Add `bundledAllocationMode` and `bundledAllocations`; remove `bundledBuySol`.
   - Rename `*Sol` amount fields to chain-neutral names across `LaunchFormState`, `initialLaunchForm`, `FormErrors`, and validators.
   - Change `STEP_META[0].title` to `Create Your Token`.
   - Export `resizeAllocations(allocations: string[], count: number): string[]`.
   - Export `sumAllocations(allocations: string[]): number` (ignores blanks/invalid values).
   - Extend `FormErrors` with `bundledAllocations.${number}` keys.
   - Rewrite `validateBundledStep` per the validation spec, including the 100% total rule in `percent` mode and unbounded wallet count.
   - *Dependencies*: None.

2. **Remove SOL wording from Step 2 and Step 3 components.**
   - `components/launch/steps/BundledWalletsStep.tsx`: remove `(SOL)` from labels; remove the old bundled-buy field as part of the Phase 2 rewrite.
   - `components/launch/steps/VolumeBotStep.tsx`: remove `(SOL)` from the three amount labels; update field names to the renamed keys.
   - *Dependencies*: Step 1 (renamed keys).

### Phase 2: Step 2 Allocation UI

3. **Rewrite the slot between the wallet count and slippage in `components/launch/steps/BundledWalletsStep.tsx`.**
   - Remove the `Bundled Buy Amount (SOL)` field.
   - Change `Bundled Wallets Amount (max 24)` to `Bundled Wallets Amount`; remove `max={24}`.
   - Add the `% / Amount` segmented toggle, generated wallet rows inside the scroll container, live total, row errors, and `Split evenly` / `Clear` helpers.
   - Accept new props: `updateAllocation`, `setWalletCount`, `setAllocationMode`.
   - Reuse `Field`, `inputCls`, and daisyUI tokens (`join`, `btn`, `badge`, `input`) — no new color system.
   - *Dependencies*: Steps 1–2.

### Phase 3: Orchestration & Summary

4. **Update `components/launch/LaunchStudio.tsx`.**
   - Add the three handlers described above and pass them to `BundledWalletsStep`.
   - Replace the `Bundled buy` summary row with the allocation mode and per-wallet rows.
   - Remove `SOL` suffixes from all summary values.
   - Update renamed field references (`devBuyAmount`, `allocatedAmount`, `minBuyAmount`, `maxBuyAmount`).
   - Ensure the summary renders safely when the wallet count and array length differ (e.g. iterate `form.bundledAllocations`).
   - *Dependencies*: Steps 1–3.

5. **Clean the `/launch` page copy.**
   - `app/(shell)/launch/page.tsx`: update metadata description and header copy to be chain-agnostic; keep auth/paywall logic unchanged.
   - *Dependencies*: None (parallel with Steps 1–4).

### Phase 4: Verification

6. **Typecheck and manual check.**
   - `npx tsc --noEmit`
   - `npm run dev` (port 3001), open `/launch` as an entitled user:
     - Enter `5` wallets → exactly 5 rows appear.
     - `Split evenly` in `%` mode → 20 each, total 100%; `Next` is allowed.
     - Manually set total to 90% → `Next` blocked with a total error.
     - Switch to `Amount` → allocations clear, rows accept amounts, total displays without a unit; `Next` allowed with valid non-negative values.
     - Decrease count to `3` then increase to `5` → first 3 values preserved, new rows empty.
     - Enter a large count (e.g. `100`) → 100 rows render inside the scrollable list and `Next` is not blocked for the count itself.
     - Set count `0` → no rows; `Next` allowed.
     - Complete the wizard → summary lists the mode and each wallet allocation with no `SOL` suffix.
   - Search the Launch Studio UI strings for `SOL`/`Solana` and confirm none remain:
     - `grep -ri "sol" components/launch app/"(shell)"/launch` should only match internal variable names if any, not rendered labels.
     - Ideally the rename leaves no `Sol` identifiers either.
   - *Dependencies*: Steps 1–5.

## Relevant Files & Symbols

- `components/launch/launch-form.ts`: `LaunchFormState`, `initialLaunchForm`, `FormErrors`, `validateBundledStep`, `STEP_META`, new `resizeAllocations` / `sumAllocations`.
- `components/launch/steps/BundledWalletsStep.tsx`: remove `bundledBuySol` field and `(SOL)` labels; add mode toggle, generated rows, totals, helpers, unbounded count.
- `components/launch/steps/VolumeBotStep.tsx`: remove `(SOL)` labels; rename field references.
- `components/launch/LaunchStudio.tsx`: `updateAllocation`, `setWalletCount`, `setAllocationMode`, renamed field references, `LaunchSummary` bundled-wallets section, remove SOL suffixes.
- `components/launch/LaunchFields.tsx`: reference only — reuse `Field`, `inputCls`; no changes expected.
- `app/(shell)/launch/page.tsx`: chain-neutral metadata/header copy; auth/paywall unchanged.
- `app/api/*`: no changes.

## Verification Plan

1. **Automated**
   - `npx tsc --noEmit` — no TypeScript errors.
   - `npm run lint` is not usable in this repo until an ESLint config is added (Next prompts interactively); skip or note it.
2. **Manual**
   - The checks listed in Phase 4 Step 6.
   - Confirm no `SOL`/`Solana` visible text remains in the Launch Studio form, summary, or `/launch` page.
   - Confirm no green/neon colors were introduced; only existing `primary`/`base-*` tokens.
   - Confirm no network request fires when allocations change or when the final summary appears.

## Context & Decisions Log

- **2026-12-03**: User request: "in step 2 of launch studio user will input the number of walet to generatn based on the number of the wallet inputed the user should see a field to input Amount of % or the exact SOL to be send to each wallett field".
- **2026-12-03**: User chose **one amount field per wallet** (not one shared amount).
- **2026-12-03**: User chose a **global `%`/exact-amount toggle** for all rows (not per-row toggles or dual inputs).
- **2026-12-03**: User chose to **replace** the existing `Bundled Buy Amount (SOL)` field with the per-wallet rows.
- **2026-12-03**: User chose that percentage allocations **must total exactly 100%** to continue.
- **2026-12-03**: User: "make sure the forms dosent have SOL, it is assumed that another network can be use for the creation" — remove visible SOL currency wording; make the form chain-agnostic.
- **2026-12-03**: User: "the `Bundled Wallets Amount (max 24)` field should not be limited to 24 max, it should be infinity" — remove the upper bound.
- **2026-12-03**: User chose the exact-amount mode label **“Amount”**.
- **2026-12-03**: User chose to remove **Solana** from the Step 1 title and `/launch` page copy, not just the SOL currency suffix.
- **2026-12-03**: User chose **truly unbounded, scrollable** wallet rows (no cap, no soft warning).

## Key Decisions & Trade-offs

- **UI-only**: Allocations are captured and summarized but not used to generate wallets, send native tokens, or build transactions yet.
- **Chain-agnostic labels**: Labels say `Amount` with no currency suffix; the same form can serve Solana, BNB, Robinhood chain, or a future network. Internal fields are also renamed to drop `Sol`.
- **Percent total is blocking**: Enforces fully allocated supply in `%` mode; a `0.01` tolerance absorbs rounding from `Split evenly`.
- **Unbounded wallet count**: No maximum is enforced. Every row renders inside a scrollable container; extremely large counts may be slow but are allowed.
- **Count 0 allowed**: Bundling is optional, so no rows and `Next` is valid.
- **Clear on unit switch**: Prevents accidental reinterpretation of `20%` as an amount of `20`; users re-enter values after switching.
- **Preserve by index on resize**: Keeps existing work when the count changes, while new rows start empty.
- **`Split evenly` only in `%` mode**: The exact-amount mode has no fixed total to divide without adding a separate budget field, which is out of scope.
