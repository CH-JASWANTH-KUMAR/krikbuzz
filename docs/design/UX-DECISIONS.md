# UX Decisions Log — Krikbuzz Live

Key product and UX decisions recorded before frontend implementation begins.

## Decision 1: Score-First Home Over Marketing Landing Page
- **Choice:** Open `/` directly with the always-live `demo` match featured above the fold.
- **Rationale:** Krikbuzz is a live cricket product, not a SaaS brochure. Fans arrive to check the score immediately.
- **Alternative rejected:** Tall hero banner with feature grids, testimonials, and pricing-style cards (pushes live cricket below the fold).

## Decision 2: Contextual Side Rail on Wide Desktop (`≥ 1280px`)
- **Choice:** Keep `Fan Zone` and `Ask Match` in a toggleable right rail alongside Match Centre on wide desktop, and collapse them into tabs (`768–1279px`) / bottom nav (`< 768px`).
- **Rationale:** Fans frequently chat or ask stats questions *while watching the score and commentary update*. Avoiding modal/page switches preserves match context.

## Decision 3: 4-Item Fixed Mobile Bottom Navigation
- **Choice:** Limit mobile bottom navigation to `Matches`, `Live`, `Fan Zone`, and `Ask AI`; keep `Overview`, `Scorecard`, `Commentary`, `Predictions`, and `Leaderboard` in scrollable match tabs.
- **Rationale:** Prevents a cramped 6–7 item bottom bar, keeps tap targets ≥ 44×44px, and isolates global vs. match-level navigation cleanly.

## Decision 4: Sticky Compact Score Strip on Mobile
- **Choice:** When the main `MatchHero` scrolls out of view on mobile, pin a slim single-line score strip (`142/4 · 16.4 ov · RRR 6.90`) beneath the top bar.
- **Rationale:** Guarantees continuous score visibility during Scorecard reading, Fan Zone chatting, and Ask Match queries.

## Decision 5: Honest Sequence-Aware Connection Status
- **Choice:** Show distinct `LIVE`, `Reconnecting`, `Syncing missed deliveries`, and `Offline` states tied directly to `lastReceivedSeq` and WebSocket replay status.
- **Rationale:** Prevents misleading users into assuming a frozen scoreboard is current.

## Decision 6: Retain Crickchamp-Inspired Navy/Blue Baseline (No Purple AI)
- **Choice:** Use one cohesive dark navy/blue broadcast palette across every screen including Ask the Match.
- **Rationale:** A separate purple AI theme breaks product cohesion. Adjustments flagged in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md) (`--accent-foreground`, `--input` border luminance, `--match-hero-end` small-text scrim) will be resolved cleanly during UI implementation without altering the overall navy/blue identity.

## Decision 7: Retain Draft on Chat Moderation Rejection (`422`)
- **Choice:** When `POST /api/matches/:id/chat` returns `422`, do not append the message to chat; show inline feedback and keep the user's text in the input for editing.
- **Rationale:** Eliminates silent failures and avoids forcing users to retype from scratch.

## Open Decisions Requiring User Review Before UI Implementation
1. **Ask the Match Auth Policy:** Should `POST /api/matches/:id/ask` allow unauthenticated browsing (rate-limited by IP) or require JWT sign-in?
2. **Design Token Micro-Adjustments:** Approve darkening `--accent-foreground` to `#07152B` on filled `--accent` chips and lightening `--input` border luminance for WCAG 2.2 AA SC 1.4.11 (`3:1`).
3. **Open Peeps Asset:** Confirm whether you want to download the free CC0 Open Peeps pack manually for empty states, or launch with crisp Lucide icons + selective CC0 3Dicons only.
4. **Evaluator Rubric:** Share numeric scoring weights / verbatim walkthrough prompts from the original Round 2 handout if you want them appended to [ROUND-2-CHALLENGE.md](../product/ROUND-2-CHALLENGE.md).
