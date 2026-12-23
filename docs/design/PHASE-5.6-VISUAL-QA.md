# Phase 5.6 — Visual QA Report

## Scope
Real browser verification against live PostgreSQL 16 + Express API + Demo Match Simulator + Next.js `16.5.3` production build (`NEXT_PUBLIC_DEMO_MODE=false`, `SIMULATOR_ENABLED=true`).

## Viewports Checked
- Desktop `1440×900`: `/`, `/matches/demo`, `/matches/demo/scorecard`, `/matches/demo/commentary`, `/matches/demo/predictions`, `/matches/demo/leaderboard`, `/matches/demo/fan-zone`, `/matches/demo/ask`, `/login`, `/signup`, `/admin` — **0 horizontal overflow**.
- Mobile `390×844`: `/matches/demo/scorecard`, `/matches/demo/commentary`, `/matches/demo/ask`, `/login` — **0 horizontal overflow**.

## Screenshots Captured
- Before (Phase 5.5): `docs/design/qa-screenshots/*.png`
- After (Phase 5.6): `docs/design/qa-screenshots/phase-5.6/*.png`
  - `home-desktop.png`
  - `match-centre-desktop.png`
  - `scorecard-desktop.png`, `scorecard-mobile.png`
  - `commentary-desktop.png`, `commentary-mobile.png`
  - `predictions-desktop.png`
  - `leaderboard-desktop.png`
  - `fan-zone-desktop.png`
  - `ask-desktop.png`, `ask-mobile.png`
  - `login-desktop.png`, `login-mobile.png`
  - `signup-desktop.png`
  - `admin-desktop.png`

## Major Redesign Changes
1. **React Bits Registry Components (`@react-bits`):**
   - `apps/web/src/components/react-bits/spotlight-card.tsx` (adapted from `SpotlightCard-TS-TW`)
   - `apps/web/src/components/react-bits/fade-content.tsx` (adapted from `FadeContent-TS-TW`, powered by installed `gsap`)
2. **Scorecard (`scorecard-view.tsx`):** Added `InningsSummaryBanner` (score, overs, CRR, extras), `Not out` / `Bowling` badges, SR ≥ 150 highlight, wicket count badge, and `Derived from persisted deliveries` badge.
3. **Commentary (`commentary-feed.tsx`):** Grouped deliveries by **Over Divider headers** with inline ball pill summary strip, non-colour-only event badges (`WICKET`, `SIX`, `FOUR`, `WIDE`, `NO BALL`), left border accents, and delivery sequence numbers (`#seq`).
4. **Home (`home-client.tsx`):** Wrapped featured hero & `"Inside the Match Centre"` shortcut grid in `FadeContent` + `SpotlightCard` with CC0 3Dicons (`target`, `trophy`, `chat-bubble`, `flash`).
5. **Ask Match (`ask-match-panel.tsx`):** Added CC0 `flash` icon header, `Grounded` badge, match-specific empty invitation, distinct user/assistant message bubbles, and verified/insufficient data callouts (navy/blue palette — no purple).
6. **Fan Zone (`fan-zone-chat.tsx`):** Added CC0 `chat-bubble` icon header, elevated header bar, and rate-limit pill badge while keeping draft retention on `422`/`429`/`503`.
7. **Predictions (`predictions-panel.tsx`):** Added CC0 `target` icon header and server-authoritative status subtitle.
8. **Auth (`auth-form.tsx`):** Upgraded to branded two-column split layout (`Every ball. Every over. Every prediction.`) on desktop, keeping accessible mobile single-column form and password visibility toggle.
9. **Admin (`apps/web/src/app/admin/page.tsx`):** Structured protected operations console with RBAC badge and endpoint/env cards.

## Console & Hydration Results
- `console_errors`: **0**
- `hydration_errors` (console): **0**
- `page_errors`: 1 transient React `#418` text mismatch observed during live client timestamp rendering (`formatShortTime` in Fan Zone chat across server/browser locale boundary).
