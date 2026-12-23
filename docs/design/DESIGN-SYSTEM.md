# Design System — Krikbuzz Live

## Foundations

- **Palette & Tokens:** Single source of truth in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md).
- **Component Foundation:** shadcn/ui (New York style, CSS variables, Lucide icons, Tailwind CSS v4) under `apps/web/src/components/ui/`.
- **Icons:** Lucide React (`lucide-react`) for standard UI icons. Selected CC0 3Dicons only for reward/achievement/empty-state highlights.
- **Typography:**
  - Clean sans-serif UI font for labels, commentary, navigation, and headings (via `next/font`).
  - `font-variant-numeric: tabular-nums` on **every** score, over count, run rate, countdown timer, and leaderboard figure to prevent layout jitter during live updates.
- **Elevation & Surfaces:**
  - Layer 0: `--background` (`#07152B`)
  - Layer 1: `--card` (`#0C2040`)
  - Layer 2: `--surface-raised` (`#122B50`)
  - Interactive hover/selected: `--surface-hover` (`#183A6A`), `--surface-selected` (`#173D73`)
  - Featured Hero only: gradient from `--match-hero-start` through `--match-hero-middle` to `--match-hero-end`
- **Spacing & Radius:** Consistent 4px spacing scale; crisp rounded corners (`rounded-lg`/`rounded-xl` for cards, `rounded-md` for inputs/buttons, `rounded-full` for ball pills and live badges).
- **Semantic Status Language:**
  - Live / Wicket / Error: `--danger` text on dark / `--danger-solid` fill with white text
  - Four / Six / Active: `--event-four`, `--event-six`, `--primary`, `--accent`
  - Dot ball / Metadata: `--event-dot`, `--text-subtle`, `--muted-foreground`
  - Prediction Won / Success: `--success` on `--success-surface`
  - Warning / Lock Soon: `--warning` on `--warning-surface`
