# Plan: Landing Collaboration Section

**Status**: Done

## Summary

Add a new **Collaboration** section to the landing page, directly after the existing **How it works** section and before **Pricing**.

The section is a plain, full-width section (no card, no button) with:

- Eyebrow: **Collaboration**
- Title: **Collaborate with other traders**
- Body copy (exact):
  > Join your liquidity with other traders to deploy a token with our AI bot and automatically split the profits amongst each other equally without subscription (minimum entry liquidity is $300)

## Scope

- **In-Scope**
  - New `Collaboration` component in `components/landing/Sections.tsx`.
  - Render it between `<HowItWorks />` and `<Pricing />` in `app/page.tsx`.
  - Match the existing landing section spacing and typography.
- **Out-of-Scope / Deferred**
  - Buttons/CTAs, forms, or login/Telegram links.
  - A highlighted card or special visual treatment.
  - Changes to How it works, Pricing, Features, or other sections.
  - Backend or Launch Studio changes.

## Content (exact)

- Eyebrow: `Collaboration`
- Title: `Collaborate with other traders`
- Body: `Join your liquidity with other traders to deploy a token with our AI bot and automatically split the profits amongst each other equally without subscription (minimum entry liquidity is $300)`

Do not add extra sentences, badges, or punctuation beyond the supplied copy.

## Design Specification

- New component in `components/landing/Sections.tsx`:
  ```tsx
  export function Collaboration() {
    return (
      <section
        id="collaboration"
        className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-12 sm:py-20 lg:py-24"
      >
        <SectionHead
          eyebrow="Collaboration"
          title="Collaborate with other traders"
          copy="Join your liquidity with other traders to deploy a token with our AI bot and automatically split the profits amongst each other equally without subscription (minimum entry liquidity is $300)"
        />
      </section>
    );
  }
  ```
- Reuse the existing `SectionHead` helper so the eyebrow, title, and body typography match `FeatureGrid`/`HowItWorks`.
- No extra wrapper, card, border, icon, or button.
- Use existing spacing so it flows naturally between How it works and Pricing.

## Implementation Steps

1. **Add `Collaboration` to `components/landing/Sections.tsx`.**
   - Place it after the `HowItWorks` component and before the `Pricing` re-export.
   - Use `SectionHead` with the exact text above.
   - *Dependencies*: None.

2. **Render it in `app/page.tsx`.**
   - Import `Collaboration` from `@/components/landing/Sections`.
   - Insert `<Collaboration />` between `<HowItWorks />` and `<Pricing />`.
   - *Dependencies*: Step 1.

3. **Verify.**
   - `npx tsc --noEmit`.
   - `npm run dev`, open `/`, confirm the new section appears in the correct order with the exact copy and no extra CTA.
   - *Dependencies*: Steps 1–2.

## Relevant Files & Symbols

- `components/landing/Sections.tsx`:
  - `SectionHead` (reuse).
  - `HowItWorks` (reference for section spacing).
  - New `Collaboration` export.
- `app/page.tsx`: section order and `Collaboration` import.
- `components/landing/Pricing.tsx`: unchanged; follows the new section.

## Verification Plan

1. **Automated**
   - `npx tsc --noEmit` — no TypeScript errors.
   - `npm run lint` is not configured in this repo yet (Next prompts interactively); skip or note it.
2. **Manual**
   - Open `http://localhost:3001/`.
   - Confirm the order: Features → How it works → **Collaboration** → Pricing.
   - Confirm the exact title/body text render.
   - Confirm there is no card, button, or badge beyond the plain section.
   - Check mobile and desktop spacing matches the surrounding sections.

## Context & Decisions Log

- **2026-12-04**: User request: “include a Collaboration section under the How it works section” with the copy: “Collaborate with other traders — Join your liquidity with other traders to deploy a token with our AI bot and automatically split the profits amongst each other equally without subscription (minimum entry liquidity is $300)”.
- **2026-12-04**: User chose the section placement **immediately after How it works and before Pricing**.
- **2026-12-04**: User chose **no button/CTA**.
- **2026-12-04**: User chose a **plain section** rather than a highlighted card.

## Key Decisions & Trade-offs

- **Plain section**: Keeps the landing page visually calm and does not over-emphasize a feature that is not yet interactive.
- **Reuse `SectionHead`**: Guarantees consistent eyebrow/title/body styling with the rest of the page.
- **No new anchor in the navbar**: The section is informational; `#collaboration` exists for future links but no nav change is needed.
- **Exact copy**: No extra claims or links, matching the supplied text precisely.
