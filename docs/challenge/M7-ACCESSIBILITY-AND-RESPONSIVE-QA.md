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

## 3. Routes & Viewports Covered (Phase 8.3 Playwright Verification)
Fresh Playwright screenshots saved in `docs/design/qa-screenshots/phase-8.3/` against live PostgreSQL + Redis + Express API + Next.js 16 production build (**74 real provider matches: 19 live, 55 completed; 1 separate demo**):

| Viewport | Overflow | Live Tab Count | Completed Tab Count | Live Cards Rendered | Console / Page Errors |
| --- | --- | --- | --- | --- | --- |
| `320 × 700` | **`false`** (`scrollWidth: 320`) | `Live (19)` | `Completed (55)` | **19** | `0 / 0` |
| `390 × 844` | **`false`** | `Live (19)` | `Completed (55)` | **19** | `0 / 0` |
| `768 × 1024` | **`false`** | `Live (19)` | `Completed (55)` | **19** | `0 / 0` |
| `1440 × 900` | **`false`** | `Live (19)` | `Completed (55)` | **19** (also verified tab filter + light theme + `/matches/demo`) | `0 / 0` |

## 4. Fixes Verified in Phase 8.3
- Fixed `HomeClient` so **all** live provider matches (`19/19`) render in the Live Matches grid rather than only `liveMatches[0]`.
- Added dedicated `/matches` route (`apps/web/src/app/(main)/matches/page.tsx`).
- Fixed `320×700` horizontal overflow by constraining the competitions pill strip (`w-full min-w-0 max-w-full overflow-x-auto`) and card grid items (`min-w-0`).

## 5. Known Limitations
- Manual screen-reader testing (NVDA/VoiceOver) has not been executed inside this Linux container environment.
