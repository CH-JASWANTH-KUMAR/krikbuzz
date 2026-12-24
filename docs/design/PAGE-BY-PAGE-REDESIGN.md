# Krikbuzz Live — Page-by-Page Redesign

Summary of every redesigned route and shared component in the Black Monochrome redesign.

## Shared Application Shell
- **Desktop header** (`apps/web/src/components/navigation/app-header.tsx`): Compact monochrome top bar (`#0D0F0F` dark / `#FFFFFF` light) with Krikbuzz brand mark, `Home`, `Matches`, `Demo Centre`, `Profile`, live connection indicator, theme toggle, and account dropdown. Admin controls link appears only for admin users.
- **Mobile bottom nav** (`apps/web/src/components/navigation/mobile-bottom-nav.tsx`): Fixed 4-item bar (`Matches`, `Live`, `Fan Zone`, `Ask AI`) using `CricketIcon` and `AppIcon`, preserving active `matchId`.
- **Footer** (`apps/web/src/app/(main)/layout.tsx`): Compact monochrome footer with live service status.

## Pages

1. **Home (`/`)** — `apps/web/src/components/match/home-client.tsx`
   - Editorial header with data freshness and provider status.
   - Featured live match banner paired with original monochrome stadium artwork (`/images/cricket/venues/stadium-floodlights.svg`).
   - Separate sections for Live Matches, Upcoming Fixtures, Recent Results, Competition Spotlight, Interactive Match Centre media card, and Challenge Demo Centre callout.
   - Strict separation between real `provider_live` matches and the demo simulator.

2. **Matches Directory (`/matches`)** — `apps/web/src/components/match/matches-client.tsx`
   - Dedicated match discovery experience distinct from Home.
   - Search, status filters (`All`, `Live`, `Upcoming`, `Completed`), format filters (`All formats`, `ODI`, `T20`, `TEST`), competition chips, grouped series sections, and pagination (12 per page).
   - Shared `ProviderMatchCard` (`apps/web/src/components/match/provider-match-card.tsx`) with neutral surfaces, subtle 1px border, right-aligned tabular scores, and no thick colored left rail or fabricated `0/0` scores.

3. **Match Centre Shell (`/matches/[matchId]/*`)** — `apps/web/src/components/layout/match-shell.tsx`
   - Flat monochrome `MatchHero` scoreboard with live indicator, CRR/RRR/Target stats, and current-over `BallPill` strip.
   - Clean underline `MatchTabs` navigation separating Overview, Scorecard, Commentary, Predictions, and Leaderboard.
   - Contextual side rail (`Fan Zone` / `Ask Match`) at `>= 1280px`; direct tabs on laptop; `More` menu on tablet; bottom nav on mobile.

4. **Match Overview (`/matches/[matchId]`)** — `apps/web/src/components/match/match-overview-client.tsx`
   - Focused match summary (Venue, Toss, Series & Format, Innings Summary cards, active player summary when available, honest capability notice for aggregate-only provider feeds).
   - Shortcut cards linking cleanly to Scorecard, Commentary, Predictions, and Leaderboard instead of embedding all modules on one page.
   - Illustrated pitch diagram (`/images/cricket/venues/pitch-overhead.svg`).

5. **Scorecard, Commentary, Predictions, Leaderboard, Fan Zone, Ask Match**
   - Each remains on its own dedicated route under `/matches/[matchId]/`.
   - All inherit the new Black Monochrome / Neutral Minimal design tokens automatically via semantic Tailwind variables (`bg-card`, `bg-surface-secondary`, `border-border`, `text-foreground`, `text-secondary-foreground`, `text-danger`, `text-success`, `text-warning`).

6. **Authentication (`/login`, `/signup`)** — `apps/web/src/components/auth/auth-form.tsx`
   - Compact two-column monochrome card with editorial cricket ball artwork, clear password visibility toggle, inline validation, and accessible focus states.

7. **User Profile (`/profile`)** — `apps/web/src/components/profile/profile-client.tsx`
   - New dedicated account page displaying user identity, role, real navigation links to predictions/leaderboard/Fan Zone, and sign-out control. Prompts unauthenticated users cleanly to sign in.

8. **Admin Operations Console (`/admin`)** — `apps/web/src/app/admin/page.tsx`
   - Restyled monochrome RBAC console explaining simulator controls and infrastructure health checks without exposing credentials.
