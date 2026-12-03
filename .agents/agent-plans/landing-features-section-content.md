# Plan: Landing Page Launch Features Content

**Status**: Done

## Summary

Replace the current landing-page “Launch features” block — two large cards (“Launch studio” and “Position manager”) — with a **numbered list of six features** using the exact text supplied by the user.

The section heading becomes simply **“Features”**, with no eyebrow or supporting paragraph. The six items render as a clean numbered list, matching the existing dark theme and typography.

## Scope

- **In-Scope**
  - Rewrite `FeatureGrid` in `components/landing/Sections.tsx`.
  - Heading: **Features**.
  - Six numbered list rows with the exact one-line text provided.
  - Preserve the section anchor/id and page spacing.
- **Out-of-Scope / Deferred**
  - Changes to `HowItWorks`, `Pricing`, hero, CTA, or other landing sections.
  - Adding the longer descriptions from `doc/prompt.md`.
  - Icons, illustrations, or links per feature.
  - Any changes to the Launch Studio or wallet features.

## Required Content (exact)

The list must render, in order:

1. `24/7 help / support including simulator for potential launch results`
2. `Smart liquidity control and management for bundling any exact percentage or amount you need distributed to any amount of wallets`
3. `Wallet generator for creating multiple wallets that never show up on a bubble map`
4. `Volume boosting and social media automated ads to ensure your coin trends on every platform`
5. `One tap consolidation and dump button to move supply to one wallet and dump with one transaction`
6. `Wallet mixer to ensure your anonymity and security`

Do not add trailing periods or rewrite the sentences.

## Design Specification

- Section wrapper stays:
  - `<section id="features" className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24">`.
- Heading:
  - `<h2 className="text-3xl font-semibold tracking-tight text-balance-tight sm:text-4xl">Features</h2>`.
  - No eyebrow, no description paragraph.
- List:
  - `<ol className="mt-8 divide-y divide-base-300 border-y border-base-300 sm:mt-10">`.
  - Each item: `className="flex items-start gap-3 py-4 sm:gap-5 sm:py-5"`.
  - Number: mono, muted, fixed width, padded two digits (`01`–`06`):
    - `className="w-7 shrink-0 pt-0.5 font-mono text-xs text-base-content/35"`
  - Text:
    - `className="text-sm leading-relaxed text-base-content/70 sm:text-base"`
  - Use `String(index + 1).padStart(2, "0")`, matching the existing `HowItWorks` numbering style.
- Remove the old `SectionHead` usage inside `FeatureGrid` and delete the two card blocks plus `Zap`/`LineChart`/`CheckRow` usage that becomes unused.
  - Keep `CheckRow` only if another section still uses it; otherwise remove the helper and its `Check` import.
  - Check imports after the rewrite: `Zap` and `LineChart` become unused; `Check` may become unused if `CheckRow` is removed. Remove unused imports to satisfy TypeScript/lint.
- No new colors; use existing `base-*` tokens.

## Implementation Steps

1. **Rewrite `FeatureGrid` in `components/landing/Sections.tsx`.**
   - Keep the section id and container.
   - Replace the `SectionHead` + two-card layout with the “Features” heading and a six-item ordered list.
   - Store the six strings in a local `const FEATURES = [...]` above the component for readability.
   - *Dependencies*: None.

2. **Clean up unused imports/helpers.**
   - Remove `Zap`, `LineChart`, and any unused `Check`/`CheckRow` definitions if no longer referenced anywhere in the file.
   - *Dependencies*: Step 1.

3. **Verify the result.**
   - `npx tsc --noEmit`.
   - `npm run dev` (port 3001), open `/` and confirm:
     - The section heading is **Features**.
     - Exactly six numbered rows appear in the order listed above.
     - No “Launch features” eyebrow or old “Launch studio / Position manager” card content remains.
     - Mobile (375px) and desktop layouts are readable with no overflow.
   - *Dependencies*: Steps 1–2.

## Relevant Files & Symbols

- `components/landing/Sections.tsx`:
  - `FeatureGrid` (rewrite).
  - `SectionHead` (no longer called by `FeatureGrid`; keep if used by other sections — it is used by `StackSection`, `HowItWorks`, `Faq`, and `Compatibility`).
  - `CheckRow` (remove only if no longer used).
  - Imports from `lucide-react` (`Zap`, `LineChart`, possibly `Check`).
- `app/page.tsx`: renders `<FeatureGrid />`; no change.
- `doc/prompt.md`: reference for the feature wording; no change.

## Verification Plan

1. **Automated**
   - `npx tsc --noEmit` — no TypeScript/unused-import errors.
   - `npm run lint` is not configured in this repo yet (Next prompts interactively); skip or note it.
2. **Manual**
   - `npm run dev`, open `http://localhost:3001/`.
   - Confirms all six exact strings render, numbered `01`–`06`, under a **Features** heading.
   - No leftover card footers (“Average launch”, “Settlement”, “Custody”) or old card titles.
   - Page scrolls cleanly on mobile and desktop.

## Context & Decisions Log

- **2026-12-04**: User request: “The Launch features section in the landing page should be edited to specificly contain the provided text” and supplied six numbered feature lines.
- **2026-12-04**: User chose a **numbered list** layout.
- **2026-12-04**: User chose **“Features”** as the main heading.
- **2026-12-04**: User chose to use the **exact one-liners** only, without extra detail copy.

## Key Decisions & Trade-offs

- **Numbered list over cards**: Six long sentences read more cleanly as a list and avoid cramped cards; it also matches the user’s numbered outline.
- **Exact copy**: No punctuation or wording edits, so the section matches the supplied text precisely.
- **No icons**: Keeps the focus on the text and avoids implying features that are not built yet.
- **Section id retained**: Existing `#features` anchors keep working.
