# Krikbuzz Live — Design System (Black Monochrome)

**Status:** Active (supersedes prior navy/blue and charcoal/copper baselines per user redesign mandate)  
**Themes:** Dark (`Black Monochrome`) & Light (`Neutral Minimal`)  
**Implementation:** `apps/web/src/app/globals.css`

## 1. Rationale for Color-System Change

Per `AGENTS.md` rule 23, this major color-system transition is explicitly documented:
- **Removed:** All blue/navy branding, copper/brown accents, decorative gradients, and thick colored left borders on match cards.
- **Adopted:** A calm, high-contrast **Black Monochrome** dark theme and **Neutral Minimal** light theme inspired by editorial sports journalism and broadcast scoreboards.
- **Semantic restraint:** Muted red (`--danger`), muted green (`--success`), and muted amber (`--warning`) appear only when meaning requires them (live status, wickets, prediction success, or warnings).

## 2. Dark Theme Tokens (`Black Monochrome`)

| Role | Token | Hex |
|---|---|---|
| Canvas | `--background` | `#080909` |
| Navigation | `--navigation` | `#0D0F0F` |
| Primary surface | `--card` | `#111313` |
| Secondary surface | `--surface-secondary` | `#171A1A` |
| Raised surface | `--surface-raised` | `#202323` |
| Selected surface | `--surface-selected` | `#292D2D` |
| Borders | `--border` | `#303434` |
| Primary text | `--foreground` | `#F4F4F1` |
| Secondary text | `--secondary-foreground` | `#B6BAB6` |
| Muted text | `--muted-foreground` | `#858A86` |
| Active / primary CTA | `--primary` | `#FFFFFF` |

Semantic accents (restrained):
- Live / wicket: `--danger: #C96F6B`, `--danger-solid: #9E3F3B`, `--danger-surface: #221615`
- Success / correct prediction: `--success: #7FA886`, `--success-surface: #151E16`
- Warning: `--warning: #BFA065`, `--warning-surface: #211C14`

## 3. Light Theme Tokens (`Neutral Minimal`)

| Role | Token | Hex |
|---|---|---|
| Canvas | `--background` | `#F5F5F2` |
| Navigation | `--navigation` | `#FFFFFF` |
| Primary surface | `--card` | `#FFFFFF` |
| Secondary surface | `--surface-secondary` | `#F0F0EC` |
| Raised surface | `--surface-raised` | `#E8E9E4` |
| Selected surface | `--surface-selected` | `#E1E3DD` |
| Borders | `--border` | `#DFE2DC` |
| Primary text | `--foreground` | `#171919` |
| Secondary text | `--secondary-foreground` | `#626764` |
| Muted text | `--muted-foreground` | `#858A86` |
| Active / primary CTA | `--primary` | `#171919` |

## 4. Typography & Numerals

- **Display / Scoreboard:** `Barlow Condensed` (`--font-score`) — strong vertical weight for main team scores and page headings.
- **UI & Body:** `Plus Jakarta Sans` (`--font-sans`) — clean, legible interface copy and match metadata.
- **Monospace:** `Geist Mono` (`--font-mono`) — endpoints, identifiers, and technical notices.
- **Tabular Numerals:** `.tabular-stats` (`font-variant-numeric: tabular-nums`) applied to all scores, overs, run rates, timestamps, and counts.

## 5. Layout & Spacing Scale

- 4px base grid with max content width `1440px`.
- **Desktop (`>= 1024px`):** `px-8`, card padding `20–24px`, section gap `40–48px`, grid gap `20px`.
- **Tablet (`768px–1023px`):** `px-6`, responsive 2-column layouts.
- **Mobile (`320px–767px`):** `px-4`, single-column layouts, fixed bottom navigation, zero horizontal overflow.

## 6. Iconography

Reuses the centralized icon system in `apps/web/src/components/icons/`:
- `AppIcon` (Lucide outline icons, stroke 1.8) for general UI actions.
- `CricketIcon` (custom 24×24 SVG cricket icons, stroke 1.8) for cricket domain semantics.
- `DecorativeIcon` (local CC0 3D PNG assets) used sparingly on feature callouts and empty states.
