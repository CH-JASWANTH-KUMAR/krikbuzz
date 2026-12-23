# Component Inventory — Krikbuzz Live

Reusable Krikbuzz components built on top of existing shadcn/ui primitives (`apps/web/src/components/ui/`). None of these feature components are implemented during Phase 3.

---

## Global (`components/layout/`, `components/navigation/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `AppHeader` | Compact top bar orientation | Brand link, global nav links, WS status, user menu | Link navigation, menu toggle | ~56px desktop; compact icon/dot layout on mobile | `--background`, `--border`, `--foreground` |
| `DesktopNavigation` | Primary app-level links (`Matches`, `Live Demo`, optional `Admin`) | Route labels, active route state, user role | Click/keyboard nav | Hidden `< 768px` (replaced by bottom nav) | `--foreground`, `--muted-foreground`, `--primary` |
| `MobileBottomNavigation` | Fixed thumb-friendly 4-item app nav (`Matches`, `Live`, `Fan Zone`, `Ask AI`) | Icons (Lucide) + short labels, active state | Tap to switch top-level / rail mode | Mobile `< 768px` only, safe-area inset bottom | `--card`, `--primary`, `--muted-foreground` |
| `UserMenu` | Account access & sign out | User name, role badge (if admin), Login/Signup links when signed out | Dropdown menu (`radix`) | Full name on desktop; icon/avatar on mobile | `--surface-raised`, `--foreground`, `--ring` |
| `PageContainer` | Consistent horizontal gutters & max width | Children | None | Responsive padding (`px-4` mobile → `px-6` desktop) | `--background` |
| `ConnectionIndicator` | Honest live/syncing/offline status pill | State (`live`, `syncing`, `reconnecting`, `offline`), optional `seq` tooltip | Tap/click retry when disconnected | Full label desktop; dot+short label mobile | `--success`, `--warning`, `--danger`, `--danger-surface` |

## Match (`components/match/`, `components/scoreboard/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `MatchHero` | Featured live broadcast header | Teams, innings, score/wickets, overs, CRR, target/RRR, status | Sticky compact bar handoff on scroll | Full multi-zone desktop; compact vertical stack mobile | `--match-hero-start/middle/end`, `--foreground` |
| `Scoreboard` | Live summary strip inside Match Centre | Current innings, run rate, required rate, partnership | None (read-only live view) | 2-col desktop, stacked mobile | `--card`, `--foreground`, `--muted-foreground` |
| `TeamScore` | Team code + score/wickets + overs block | Team name/code, runs, wickets, legal overs | None | Tabular numerals across all sizes | `--foreground`, `--muted-foreground` |
| `PlayerSummary` | Active batters & current bowler snapshot | Batter R(B), 4s/6s, strike marker; Bowler O-M-R-W (ECON) | Optional link to Scorecard | Side-by-side desktop; compact stacked mobile | `--surface-raised`, `--foreground`, `--text-subtle` |
| `CurrentOver` | Horizontal sequence of balls in the active over | Ball outcomes (`0–6`, `W`, `WD`, `NB`) | Tooltip for detail | Horizontal pill row with wrap/scroll safeguard | `--event-four`, `--event-six`, `--event-wicket`, `--event-dot` |
| `BallEvent` | Single commentary feed entry | `over.ball`, event pill, factual summary, AI commentary line | None (scannable row) | Comfortable reading measure (`≤ 75ch`) | `--card`, `--surface-raised`, `--muted-foreground` |
| `MatchStatus` | Semantic status pill (`LIVE`, `UPCOMING`, `COMPLETED`) | Status text + indicator dot | None | Never wraps; `whitespace-nowrap` | `--danger-solid` / `--danger` (live), `--muted` (other) |
| `MatchTabs` | Match-level view switcher | `Overview`, `Scorecard`, `Commentary`, `Predictions`, `Leaderboard` (+ `Fan Zone`, `Ask AI` `< 1280px`) | Keyboard arrow/tab switching | Full row desktop; horizontal scroll mobile | `--primary`, `--surface-selected`, `--muted-foreground` |

## Cricket Statistics (`components/scoreboard/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `BattingScorecard` | Structured batting table | Batter, dismissal, R, B, 4s, 6s, SR | Mobile row expand for hidden cols | Full table desktop/tablet; core cols + expand mobile | `--card`, `--border`, `--foreground` |
| `BowlingScorecard` | Structured bowling table | Bowler, O, M, R, W, ECON | None | Full table desktop/tablet; core cols + scroll mobile | `--card`, `--border`, `--foreground` |
| `ExtrasSummary` | Extras & innings total bar | `wd`, `nb`, `b`, `lb`, total extras | None | Compact single/wrapped line | `--surface-raised`, `--muted-foreground` |
| `FallOfWickets` | Dismissal sequence chips | Wicket number, score, over, batter | None | Flex-wrap chips | `--muted`, `--danger` |
| `PlayerStatistics` | Compact stat readout inside Scorecard/Ask | Label + tabular numeric value | None | Responsive grid | `--surface-raised`, `--foreground` |

## Predictions (`components/predictions/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `PredictionSelector` | Active next-over prediction card | Target `(innings, over)`, lock state, 3 buckets, Submit CTA, rules | Radio selection + submit | Inline Overview card & full tab view | `--card`, `--border`, `--primary` |
| `PredictionBucket` | Selectable bucket option (`0-5`, `6-10`, `11+`) | Bucket range, selected/disabled state | Click/tap/Space (`min-h-[44px]`) | 3 equal columns at all widths | `--surface-raised`, `--surface-selected`, `--primary`, `--ring` |
| `PredictionLock` | Clear lock badge & countdown note | Status (`Pending`, `Locked`), reason text | None | Inline pill | `--warning`, `--warning-surface` |
| `PredictionResult` | Settled outcome indicator | Chosen bucket, actual runs/bucket, points (`+10`/`+3`/`0`) | Optional link to Leaderboard | Clear stacked badge + text | `--success`/`--success-surface`, `--warning`, `--danger` |
| `PointsSummary` | Personal prediction score header | Total points, exact count, adjacent count | None | Compact metric strip | `--card`, `--foreground`, `--accent` |

## Leaderboard (`components/leaderboard/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `LeaderboardTable` | Ranked match predictors | Rank, fan name, points, exact, adjacent | Keyboard-scannable table | Merges hit breakdown under name on mobile | `--card`, `--border`, `--foreground` |
| `LeaderboardRow` | Single predictor entry | Rank, display name, points, delta text, `isCurrentUser` | None | Highlights current user cleanly | `--surface-selected` (self), `--muted-foreground` |
| `UserRankCard` | Personal standing card at top | Current rank, points, delta | Link to Predictions if unranked | Full-width card | `--surface-raised`, `--accent`, `--foreground` |

## Fan Zone (`components/fan-zone/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `ChatMessage` | Single community message | Author name, timestamp, message body | None | Word-break safe, compact spacing | `--card`, `--foreground`, `--text-subtle` |
| `ChatComposer` | Message input & submit bar | `textarea`, Send button, rate-limit hint | Enter send, draft kept on error | Safe-area + `dvh` friendly on mobile | `--input` (adjust border ≥ 3:1), `--primary`, `--ring` |
| `ModerationFeedback` | Inline feedback for `422` / `429` | Clear reason + cooldown/edit hint | Dismiss or edit draft | Inline directly above composer | `--danger`, `--danger-surface`, `--warning`, `--warning-surface` |

## AI — Ask the Match (`components/ask-match/`)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `AskMatchPanel` | Full conversational AI container | Chips, message thread, composer | Submit question, retry on error | Side rail `≥ 1280px`; tab/bottom-nav otherwise | `--card`, `--background` (no purple theme) |
| `SuggestedQuestion` | Starter prompt chip | Concise match question | Tap/click fills & submits | Wrapping pill row | `--surface-raised`, `--surface-hover`, `--accent` |
| `AIMessage` | Grounded assistant reply | Answer text, "From stored match data" note | None | Reading measure `≤ 70ch` | `--surface-raised`, `--foreground`, `--text-subtle` |
| `VerifiedStat` | Highlighted deterministic stat pill | Stat label + exact computed figure | None | Inline compact readout | `--surface-selected`, `--accent`, `--foreground` |
| `UnsupportedAnswer` | Explicit refusal for unanswerable questions | Plain explanation of missing data | Optional suggested chip to pivot | Same message width | `--warning-surface`, `--warning`, `--foreground` |

## States (Shared Feedback Primitives)

| Component | Responsibility | Required Information | Interactions | Responsive Rules | Design Tokens |
| --- | --- | --- | --- | --- | --- |
| `LoadingSkeleton` | Layout-matched loading shimmer | Variant (`hero`, `table`, `commentary`, `chat`) | None | Mirrors real component geometry | `--muted`, `--card` |
| `EmptyState` | Friendly zero-data prompt | Title, short direction, optional Open Peeps / 3Dicon, CTA | Primary action button | Centred inside container | `--foreground`, `--muted-foreground` |
| `ErrorState` | Actionable failure banner/card | Plain description + retry trigger | Retry callback | Inline (never wipes unaffected data) | `--danger`, `--danger-surface` |
| `OfflineState` | Browser offline indicator | Last-updated timestamp + offline label | Manual refresh | Persistent top banner | `--warning`, `--warning-surface` |
| `ReconnectingState` | WebSocket reconnect & replay status | `Reconnecting…` / `Syncing missed balls (seq X–Y)` | Manual reconnect button | Non-blocking slim strip under header | `--warning`, `--warning-surface`, `--accent` |
