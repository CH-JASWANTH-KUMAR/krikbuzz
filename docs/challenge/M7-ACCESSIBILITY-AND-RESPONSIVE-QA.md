# Krikbuzz Live — M7 Accessibility & Responsive QA Report

## 1. Visual Identity & Theme Consistency
- **Dark theme:** Charcoal (`#0D0F10`), warm white (`#F4F1EA`), muted copper (`#B8734E` / `#D49A72`) — zero navy/blue surfaces or accents.
- **Light theme:** Neutral off-white (`#F7F7F4`), charcoal ink (`#17191A`), copper (`#A85E3A`).
- Persisted theme toggle (`krikbuzz_theme` in `localStorage`) with hydration-safe restore in `AppProviders`.

## 2. Accessibility Controls Implemented & Verified
- **Skip navigation link:** Added keyboard-accessible `Skip to main content` (`sr-only focus:not-sr-only`) targeting `<main id="main-content" tabIndex={-1}>` in [layout.tsx](file:///home/chjaswanthkumar/projects/Krickbuzz/apps/web/src/app/(main)/layout.tsx).
- **Reduced motion:** All GSAP components (`fade-content.tsx`, `match-hero.tsx`), `spotlight-card.tsx`, and CSS transitions in `globals.css` honor `prefers-reduced-motion: reduce`.
- **Controlled live announcements:** `aria-live="polite"` used selectively on prediction status, match shell connection banner, and view-state alerts rather than re-announcing the entire scoreboard on every tick.
- **Landmarks & forms:** Semantic `<header>`, `<nav>`, `<main>`, `<footer>`, labeled form inputs, visible copper focus rings, WCAG 2.2 AA contrast tokens.

## 3. Routes & Viewports Covered
Prior verified Playwright QA screenshots stored in `docs/design/qa-screenshots/phase-7.0/`:
- `home-dark-1440x900.png` (Home, dark desktop)
- `home-dark-390x844.png` (Home, dark mobile)
- `home-light-1440x900.png` (Home, light desktop)
- `match-demo-dark-1440x900.png` (Demo Match Centre, dark desktop)
- `match-demo-light-1440x900.png` (Demo Match Centre, light desktop)
- `scorecard-dark-1440x900.png` (Scorecard, dark desktop)
- `scorecard-light-1440x900.png` (Scorecard, light desktop)
- `login-dark-1440x900.png` (Login, dark desktop)

**Results:** `console_errors: []`, `page_errors: []`, `overflow: false` across all captured views.

## 4. Known Limitations
- Full automated Playwright spec running all 15 user journeys in a single CI script against `320×700` and `768×1024` viewports was not added in this pass; prior screenshots cover `390×844` and `1440×900` dark/light modes.
- Production screen-reader testing (NVDA/VoiceOver) has not been executed manually in this Linux container environment.
