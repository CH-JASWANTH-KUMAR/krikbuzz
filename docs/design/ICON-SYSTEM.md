# Krikbuzz Live — Icon System Specification

## 1. Architecture
All application icons live under `apps/web/src/components/icons/`:
- **`icon-registry.ts`** — Single source of truth for `ICON_STROKE_WIDTH` (`1.8`), `ICON_SIZES` (`14`–`48`), and TypeScript union types (`AppIconName`, `CricketIconName`, `DecorativeIconName`).
- **`app-icon.tsx`** — Standardized `lucide-react` wrapper enforcing consistent stroke weight, sizing, and accessibility attributes.
- **`cricket-icon.tsx`** — Original 24×24 outline SVG cricket icon collection engineered with `currentColor`, `strokeWidth={1.8}`, rounded caps/joins to match Lucide seamlessly.
- **`decorative-icon.tsx`** — Selective wrapper for CC0 `3dicons` PNGs under `/public/icons/` (`trophy`, `medal`, `target`, `flash`, `chat`).
- **`index.ts`** — Barrel exports.

## 2. Cricket Icon Registry (32 Original Outline SVGs)
- **Equipment:** `bat`, `ball`, `stumps`, `wicket`, `helmet`, `gloves`, `pads`
- **Gameplay:** `batsman`, `bowler`, `umpire`, `boundary`, `four`, `six`, `wicket_fallen`, `no_ball`, `wide_ball`, `run_out`, `catch`, `innings`
- **Match information:** `scoreboard`, `overs`, `run_rate`, `partnership`, `powerplay`, `match_result`, `live_match`
- **Competitions:** `trophy`, `tournament`, `championship`, `leaderboard`, `winner`, `runner_up`

## 3. Sizing & Color Conventions
- `14–16px`: Compact metadata (venue, clock, scorecard/BBB capability chips).
- `18–20px`: Navigation and controls.
- `22–24px`: Cards and section headers.
- `28–32px`: Feature highlights.
- `40–64px`: Decorative `3dicons` assets only (leaderboard trophy, empty states).
- Colors follow Krikbuzz semantic theme tokens (`currentColor`): warm white/charcoal primary, muted neutral secondary, copper active/selected, semantic success/danger tokens.

## 4. Accessibility
- Purely decorative icons render with `aria-hidden="true"`.
- Standalone meaningful icons accept `label` which sets `role="img"` and `aria-label`.
- Icon-only interactive controls must carry an explicit accessible name on the parent `<button>` or `<a>`.

## 5. Emoji Audit
Automated Unicode emoji audit across `apps/web/src/` (`U+1F300–U+1FAFF`, `U+2600–U+27BF`, `U+FE0F`) reported **0 decorative emojis**.
