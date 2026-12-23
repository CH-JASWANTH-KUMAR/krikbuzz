# UX Blueprint — Krikbuzz Live

Master product experience specification bridging design direction, Round 2 requirements ([ROUND-2-CHALLENGE.md](../product/ROUND-2-CHALLENGE.md)), and backend contracts ([API-CONTRACT.md](../architecture/API-CONTRACT.md), [WEBSOCKET-PROTOCOL.md](../architecture/WEBSOCKET-PROTOCOL.md)).

> **Status:** Planning & documentation only. No React pages, CSS, or backend code have been implemented.

---

## 1. Product Experience Priorities (Strict Order)

1. **UX & ease of navigation** — live score in < 2s; every core task 1–2 taps from Match Centre.
2. **Information architecture & content hierarchy** — broadcast clarity over SaaS clutter.
3. **Professional visual presentation** — Crickchamp-inspired navy/blue broadcast theme ([DESIGN-TOKENS.md](./DESIGN-TOKENS.md)).
4. **Responsive desktop & mobile experiences** — tailored layouts, never shrunk desktop views.
5. **Meaningful interactions & micro-animations** — GSAP for choreographed milestones, CSS for everyday states.
6. **Accessibility & performance** — WCAG 2.2 AA, keyboard-first, screen-reader live regions, `prefers-reduced-motion`.

---

## 2. Phase 1 — Design Reference Analysis

> Research reflects publicly accessible information and design principles. No login walls were bypassed and no copyrighted screenshots/designs were scraped or copied.

| Reference | What We Observed | What Works Well | Krikbuzz Screen Influenced | What to Improve / Do Differently | Do NOT Copy |
| --- | --- | --- | --- | --- | --- |
| **Crickchamp** (Behance) | Deep navy canvas, layered blue cards, vibrant blue active states, prominent white scores, crisp match/tab hierarchy | Immediate cricket comprehension; strong figure-ground contrast on dark broadcast surfaces | Home, Match Hero, Scoreboard, Scorecard, Commentary | Add explicit realtime connection status, race-safe replay indicator, and seamlessly integrated Predictions + Ask the Match | Brand name, logo, exact screen layouts, proprietary illustrations |
| **Mobbin / ScreensDesign** | Established mobile bottom-tab limits (3–5 items), clear auth form hierarchy, predictable empty states | Minimal cognitive load; thumb-friendly mobile reach | Navigation model, Login/Signup, Empty states | Keep live score persistently discoverable while switching tabs on mobile | Product-specific copy, branded visuals |
| **Dark.design** | Surface elevation via tonal luminance steps rather than heavy drop shadows | Calm readability during long viewing sessions | Global dark navy hierarchy (`#07152B` → `#0C2040` → `#122B50`) | Strictly avoid neon/purple glows that fight live event semantics | Unrelated brand palettes |
| **Bento Grids** | Modular asymmetric summary grids grouping unequal-importance content | Lets primary live score dominate while secondary widgets sit cleanly beside it | Desktop Match Centre Overview & Home featured match area | Never slice identical stats into cookie-cutter rounded cards | Purely decorative mosaic tiles without real data |
| **Saaspo / Selected.site / Supahero** | Restrained typography scale, clean header alignment, focused focal hero | Strong visual rhythm and breathing room | AppHeader, Home Hero framing | Keep Home hero compact so live scores appear **above the fold** (not a tall marketing banner) | Marketing pricing blocks, feature checklists, testimonial rows |
| **Navbar / CTA / Footer Galleries** | Clear single-line top bars, unambiguous active-voice CTAs, grounded minimal footers | Predictable orientation and low chrome overhead | Desktop header, Prediction submit CTAs, Footer | Keep header to 3–4 essential items; match tabs live inside Match Centre | Mega-menus, bloated link footers |
| **Uiverse / React Bits** | Concise micro-interaction patterns (loading pulses, subtle reveals) | Tactile state confirmation | Future milestone text reveals & loading polish | Adopt **only** selectively via `@react-bits` registry after a11y/perf audit | Heavy WebGL backgrounds, neon glowing buttons |
| **Open Peeps / 3Dicons** | Friendly CC0 line characters and compact 3D reward icons | Warmth in zero-data states and top-rank highlights | Empty states (Open Peeps), Leaderboard top-rank / awards (3Dicons) | Use sparingly; never decorate scorecards or commentary rows | Premium/paid packs, excessive illustration clutter |

---

## 3. Visual & Typographic Direction

Follows the existing **Crickchamp-inspired dark navy/blue palette** in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md) without introducing unrelated colours (no neon green, no orange branding, no purple AI identity).

**Typographic hierarchy (use `font-variant-numeric: tabular-nums` on every numeric stat):**
1. **Match score** — largest, boldest white (`--foreground`) readout (`48/2`, `162/4`).
2. **Section headings** — clear sentence-case labels differentiating modules.
3. **Player names** — crisp medium weight, high contrast (`--foreground`).
4. **Statistics** — tabular numerals aligned right in tables (`R`, `B`, `4s`, `6s`, `SR`, `O`, `M`, `W`, `ECON`).
5. **Supporting metadata** — cool muted blue-grey (`--muted-foreground` / `--text-subtle`) for venue, timestamps, over summaries, and `seq` sync status.

---

## 4. Backend Data-to-Screen Mapping

Ensures **100% alignment** with [API-CONTRACT.md](../architecture/API-CONTRACT.md) and [WEBSOCKET-PROTOCOL.md](../architecture/WEBSOCKET-PROTOCOL.md).

| Screen / Module | REST Source | WebSocket Event | Derived / AI |
| --- | --- | --- | --- |
| System Health | `GET /api/health` | — | — |
| Auth (Signup / Login) | `POST /api/auth/signup`, `POST /api/auth/login` | — | JWT & role (`fan` / `admin`) stored server-side & in token |
| Home / Match Discovery | `GET /api/matches` | Optional live score preview | `demo` match featured prominently |
| Match Centre Hero & Scoreboard | `GET /api/matches`, `GET /api/matches/:id/balls?since=0` | `/ws?matchId=<id>&since=<seq>` (`type: "ball"`) | Runs, wickets, legal overs, CRR/RRR derived from persisted balls |
| Scorecard | `GET /api/matches/:id/balls?since=0` | `type: "ball"` incremental updates | Batting/bowling tables, extras, fall of wickets derived from balls |
| Commentary | `GET /api/matches/:id/balls?since=<seq>` | `type: "ball"` + async `commentary` | One-line AI commentary attached non-blockingly per `seq` |
| Predictions | `POST /api/matches/:id/predictions` | `prediction.lock`, `prediction.resolved` | Bucket scoring (`10` exact / `3` adjacent / `0` miss) computed server-side |
| Leaderboard | `GET /api/matches/:id/leaderboard` | `leaderboard` | Ranks & points derived from settled predictions |
| Fan Zone Chat | `POST /api/matches/:id/chat` | `chat` | Rate-limit (`429`) + AI moderation (`422`) enforced server-side |
| Ask the Match | `POST /api/matches/:id/ask` | — | Stats computed deterministically from DB; AI formats & refuses unsupported Qs |
| Admin Simulation | `POST /api/matches/:id/simulate` | Broadcasts generated `ball` events | Server-side `admin` role check (`403` for `fan`) |

**Sequence transparency:** The client tracks `lastReceivedSeq` per match. On reconnect, it opens `/ws?matchId=<id>&since=<lastReceivedSeq>`, shows a subtle syncing state during ordered replay, and never displays stale data as "LIVE".

---

## 5. Phase 14 — UX Quality Review (12-Point Audit)

| # | Question | Verification / Design Answer | Status |
| --- | --- | --- | --- |
| 1 | Can a new user find the live match immediately? | Home leads above the fold with the featured always-live `demo` match and one clear CTA into `/matches/demo`. | Pass |
| 2 | Can a user understand the score within 2 seconds? | Hero isolates team codes, score/wickets, overs, CRR/RRR, and status in large tabular white numerals over `--match-hero-*`. | Pass |
| 3 | Can users move between Scorecard and Commentary easily? | Both are adjacent primary match tabs inside Match Centre (and Commentary summary peeks directly on Overview). | Pass |
| 4 | Can fans make predictions without confusion? | Buckets (`0-5`, `6-10`, `11+`), target over, scoring rules (`10/3/0`), lock state, and submission confirmation are all visible together. | Pass |
| 5 | Is the leaderboard easy to understand? | Clean tabular columns (Rank, Fan, Points, Exact, Adjacent) with the current user highlighted in `--surface-selected`. | Pass |
| 6 | Can users participate in chat without losing match context? | Desktop pairs Fan Zone in a contextual side rail alongside Match Centre; mobile keeps the sticky compact score strip pinned above chat. | Pass |
| 7 | Is Ask the Match easy to discover? | Dedicated match tab plus suggested starter chips and quick entry inside Overview; shares Krikbuzz navy/blue identity. | Pass |
| 8 | Does mobile navigation remain simple? | Strict 4-item app bottom nav + scrollable match tab bar; no overcrowded double header. | Pass |
| 9 | Are network interruptions communicated clearly? | Persistent non-blocking banner distinguishes `Disconnected`, `Reconnecting`, `Syncing missed balls`, and `LIVE`. | Pass |
| 10 | Are actions and errors understandable? | Explicit inline feedback for prediction lock/duplicate, chat `422` moderation, chat `429` rate limit, `401`/`403` auth, and `503` AI outage. | Pass |
| 11 | Are accessibility requirements incorporated? | Contrast audit logged in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md), keyboard nav, focus rings, semantic tables, polite `aria-live`, reduced-motion rules. | Pass |
| 12 | Does the experience feel like one cohesive cricket product? | Shared navy/blue tokens, consistent broadcast typography, calm solid data surfaces, and zero purple/SaaS chrome across every screen. | Pass |

**Documented companion files:**
- [INFORMATION-ARCHITECTURE.md](./INFORMATION-ARCHITECTURE.md)
- [NAVIGATION-MODEL.md](./NAVIGATION-MODEL.md)
- [USER-FLOW-DIAGRAMS.md](./USER-FLOW-DIAGRAMS.md)
- [SCREEN-SPECIFICATIONS.md](./SCREEN-SPECIFICATIONS.md)
- [RESPONSIVE-UX.md](./RESPONSIVE-UX.md)
- [COMPONENT-INVENTORY.md](./COMPONENT-INVENTORY.md)
- [INTERACTION-FLOWS.md](./INTERACTION-FLOWS.md)
- [UX-STATE-MATRIX.md](./UX-STATE-MATRIX.md)
- [UX-DECISIONS.md](./UX-DECISIONS.md)
