# Responsive UX Strategy — Krikbuzz Live

Every breakpoint is purposefully reorganized — **never** a shrunk desktop layout.

## Breakpoints

| Tier | Range | Primary Layout Pattern | Navigation |
| --- | --- | --- | --- |
| **Mobile** | `< 768px` (tested down to `375px`) | Single column, sticky compact score strip, stacked cards | Compact top bar + horizontal match tabs + **4-item fixed bottom nav** |
| **Tablet** | `768px – 1023px` | 1–2 column flexible grid, generous padding, hero full-width | Top header + full match tab bar (Fan Zone & Ask AI as tabs) |
| **Desktop** | `1024px – 1279px` | Readable max-width container (`max-w-6xl`), 2-column Overview | Global top header + full match tab bar |
| **Wide Desktop** | `≥ 1280px` | Primary Match Centre (`flex-1`, readable measure) + contextual right rail (`360px–380px`) | Global top header + match tabs + live toggleable side rail (`Fan Zone` / `Ask AI`) |

## Key Adaptation Rules

### 1. Scoreboard Priority
- **Mobile:** Compact hero displays team code, score/wickets, overs, status/RRR, and last-over pills immediately above the fold. When scrolled down, a slim sticky bar (`142/4 · 16.4 ov · RRR 6.90`) stays visible.
- **Desktop/Tablet:** Full `MatchHero` with current batters, bowler, over strip, and target bar aligned cleanly side-by-side.

### 2. Scorecard Statistical Tables
- **Desktop/Tablet:** Full batting (`Batter`, `Dismissal`, `R`, `B`, `4s`, `6s`, `SR`) and bowling (`Bowler`, `O`, `M`, `R`, `W`, `ECON`) tables with right-aligned tabular numerals.
- **Mobile:** Avoid cramming 8 tiny columns. Display core columns (`Batter`, `R (B)`, `SR`) with minimum `13–14px` legible text and expand-on-tap row details for `4s`, `6s`, and full dismissal text (or sticky first-column horizontal scroll with clear scroll affordance).

### 3. Fan Zone Chat & Keyboard Safety
- **Wide Desktop:** Always accessible beside the match in the right rail without hiding the scoreboard.
- **Mobile:** Dedicated bottom-nav view below the sticky compact score strip; use dynamic viewport height (`dvh`) so the message composer stays above the on-screen software keyboard.

### 4. Touch Targets & Safe Areas
- All mobile buttons, prediction buckets, tab items, and bottom-nav items meet **≥ 44×44px** tap targets.
- Bottom navigation and sticky composers include safe-area padding (`env(safe-area-inset-bottom)`), and scrolling lists reserve bottom inset so content is never obscured behind fixed bars.

### 5. Reading Measure
- Commentary descriptions and AI Ask the Match responses cap line width around `65–75ch` on wide screens so long lines stay effortless to scan.
