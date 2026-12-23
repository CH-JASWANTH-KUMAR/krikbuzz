# Design Tokens — Krikbuzz Live

## Visual Direction — Crickchamp-Inspired Cricket Broadcast UI

Our primary visual reference for the initial colour direction is the **Crickchamp Live Cricket Score App** case study:
https://www.behance.net/gallery/191030005/Crickchamp-Live-Cricket-Score-App-App-Design-UIUX

> These tokens are **Krikbuzz's proposed implementation baseline**, inspired by the visible Crickchamp artwork. They are **not** verified official Crickchamp brand values or exact source hex codes.

## Core Dark Theme Tokens

```css
:root {
  color-scheme: dark;

  --background: #07152b;
  --foreground: #f5f8ff;

  --card: #0c2040;
  --card-foreground: #f5f8ff;

  --surface-raised: #122b50;
  --surface-hover: #183a6a;
  --surface-selected: #173d73;

  --primary: #0b67f0;
  --primary-hover: #1766d8;
  --primary-foreground: #ffffff;

  --accent: #31a6ff;
  --accent-foreground: #ffffff;

  --muted: #142b4b;
  --muted-foreground: #afc1dc;

  --text-subtle: #8297b3;
  --border: #233b5f;
  --input: #345174;
  --ring: #65a7ff;

  --success: #31b879;
  --danger: #ff7385;
  --danger-solid: #c82e4b;
  --warning: #f2b84b;
}
```

## Supporting Usage Tokens

```css
:root {
  --match-hero-start: #0b2b57;
  --match-hero-middle: #124c91;
  --match-hero-end: #0879f9;

  --event-four: #3185ff;
  --event-six: #49a5ff;
  --event-wicket: #ff7385;
  --event-dot: #8297b3;

  --live-indicator: #ff7385;
  --success-surface: #123b35;
  --warning-surface: #45351b;
  --danger-surface: #431f2a;
  --danger-solid: #c82e4b;
}
```

Use `--match-hero-*` **only** for selected high-importance match surfaces (e.g., live match hero or a featured match card). Most scorecards, commentary rows, tables, and supporting cards must use solid navy/blue surfaces (`--card`, `--surface-raised`) to preserve legibility.

## Colour Application Rules

1. Dark-first interface rooted in the navy and blue visual language.
2. Vivid blue (`--primary`, `--accent`) for primary actions, active tabs, selected filters, links, and important interactive states.
3. White (`--foreground`) for scores, headings, and high-priority match info.
4. Cool muted blue-grey (`--muted-foreground`, `--text-subtle`) for secondary text and metadata.
5. Red (`--danger`, `--danger-solid`) only for wickets, live indicators, errors, and danger states.
6. Green (`--success`) only for successful predictions, positive outcomes, and success states.
7. Amber (`--warning`) only for warnings or semantically appropriate event emphasis.
8. **No** green-and-lime sports branding, random orange accents, purple AI gradients, or unrelated accent colours.
9. **Ask Match** shares the same Krikbuzz blue/navy system — never give it a separate purple colour identity.
10. Keep scorecards, commentary, tables, and dense data areas visually calm and highly readable.
11. Consume semantic CSS variables everywhere — never hardcode arbitrary hex values inside individual components.
12. Always use white text on `--primary` and `--primary-hover`. Use `--danger` for light status text on dark surfaces and `--danger-solid` for red-filled badges/buttons with white text.
13. Never use the Crickchamp logo, brand name, exact illustrations, proprietary assets, or pixel-for-pixel layouts.
14. Any major palette change requires a documented rationale and user review before implementation.

## WCAG 2.2 AA Contrast Verification

Calculated programmatically using the WCAG 2.x relative luminance formula (`(L1 + 0.05) / (L2 + 0.05)`). Targets: **4.5:1** normal text, **3.0:1** large text (≥ 18px regular / ≥ 14px bold) and non-text UI boundaries/focus indicators (SC 1.4.11).

| Pairing | Hex Values | Ratio | Target | Result |
| --- | --- | --- | --- | --- |
| `--foreground` on `--background` | `#F5F8FF` / `#07152B` | **17.16:1** | 4.5:1 | PASS |
| `--foreground` on `--card` | `#F5F8FF` / `#0C2040` | **15.24:1** | 4.5:1 | PASS |
| `--foreground` on `--surface-raised` | `#F5F8FF` / `#122B50` | **13.28:1** | 4.5:1 | PASS |
| `--foreground` on `--surface-hover` | `#F5F8FF` / `#183A6A` | **10.66:1** | 4.5:1 | PASS |
| `--foreground` on `--surface-selected` | `#F5F8FF` / `#173D73` | **10.12:1** | 4.5:1 | PASS |
| `--muted-foreground` on `--background` | `#AFC1DC` / `#07152B` | **9.98:1** | 4.5:1 | PASS |
| `--muted-foreground` on `--card` | `#AFC1DC` / `#0C2040` | **8.86:1** | 4.5:1 | PASS |
| `--muted-foreground` on `--surface-raised` | `#AFC1DC` / `#122B50` | **7.72:1** | 4.5:1 | PASS |
| `--muted-foreground` on `--muted` | `#AFC1DC` / `#142B4B` | **7.78:1** | 4.5:1 | PASS |
| `--text-subtle` on `--background` | `#8297B3` / `#07152B` | **6.10:1** | 4.5:1 | PASS |
| `--text-subtle` on `--card` | `#8297B3` / `#0C2040` | **5.42:1** | 4.5:1 | PASS |
| `--text-subtle` on `--surface-raised` | `#8297B3` / `#122B50` | **4.73:1** | 4.5:1 | PASS |
| `--primary-foreground` on `--primary` | `#FFFFFF` / `#0B67F0` | **4.99:1** | 4.5:1 | PASS |
| `--primary-foreground` on `--primary-hover` | `#FFFFFF` / `#1766D8` | **5.35:1** | 4.5:1 | PASS |
| `--accent-foreground` on `--accent` | `#FFFFFF` / `#31A6FF` | **2.62:1** | 4.5:1 | **FAIL — Action Needed** |
| `--accent` on `--background` (link/icon) | `#31A6FF` / `#07152B` | **6.97:1** | 4.5:1 | PASS |
| `--accent` on `--card` (link/icon) | `#31A6FF` / `#0C2040` | **6.19:1** | 4.5:1 | PASS |
| `--success` on `--background` | `#31B879` / `#07152B` | **7.18:1** | 4.5:1 | PASS |
| `--success` on `--card` | `#31B879` / `#0C2040` | **6.37:1** | 4.5:1 | PASS |
| `--success` on `--success-surface` | `#31B879` / `#123B35` | **4.85:1** | 4.5:1 | PASS |
| `--danger` on `--background` | `#FF7385` / `#07152B` | **6.99:1** | 4.5:1 | PASS |
| `--danger` on `--card` | `#FF7385` / `#0C2040` | **6.20:1** | 4.5:1 | PASS |
| `--danger` on `--danger-surface` | `#FF7385` / `#431F2A` | **5.48:1** | 4.5:1 | PASS |
| White on `--danger-solid` | `#FFFFFF` / `#C82E4B` | **5.32:1** | 4.5:1 | PASS |
| `--warning` on `--background` | `#F2B84B` / `#07152B` | **10.19:1** | 4.5:1 | PASS |
| `--warning` on `--card` | `#F2B84B` / `#0C2040` | **9.05:1** | 4.5:1 | PASS |
| `--warning` on `--warning-surface` | `#F2B84B` / `#45351B` | **6.60:1** | 4.5:1 | PASS |
| `--event-four` on `--card` | `#3185FF` / `#0C2040` | **4.57:1** | 4.5:1 | PASS |
| `--event-six` on `--card` | `#49A5FF` / `#0C2040` | **6.26:1** | 4.5:1 | PASS |
| `--border` on `--background` (divider) | `#233B5F` / `#07152B` | **1.62:1** | 3.0:1 | FAIL if sole UI boundary |
| `--input` on `--background` (control border) | `#345174` / `#07152B` | **2.24:1** | 3.0:1 | **FAIL — Action Needed** |
| `--input` on `--card` (control border) | `#345174` / `#0C2040` | **1.99:1** | 3.0:1 | **FAIL — Action Needed** |
| `--ring` on `--background` (focus ring) | `#65A7FF` / `#07152B` | **7.41:1** | 3.0:1 | PASS |
| `--ring` on `--card` (focus ring) | `#65A7FF` / `#0C2040` | **6.58:1** | 3.0:1 | PASS |
| `--foreground` on `--match-hero-start` | `#F5F8FF` / `#0B2B57` | **13.19:1** | 4.5:1 | PASS |
| `--foreground` on `--match-hero-middle` | `#F5F8FF` / `#124C91` | **8.00:1** | 4.5:1 | PASS |
| `--foreground` on `--match-hero-end` | `#F5F8FF` / `#0879F9` | **3.86:1** | 4.5:1 | **AA-Large only (≥3:1)** |

### Required Adjustments During Implementation (Documented for Review)

1. **`--accent-foreground` on `--accent` (`#31A6FF`):** White text fails at 2.62:1. Either use `--accent` strictly as a foreground/icon/border colour on dark navy surfaces (where it passes at 6.19:1+), OR set `--accent-foreground: #07152B` when text sits on an `--accent`-filled chip.
2. **`--input` border contrast (`#345174`):** Below 3:1 non-text contrast on both `--background` (2.24:1) and `--card` (1.99:1). Lighten interactive input borders (for example, `#5275A0` or similar blue-grey) when building form controls so boundaries meet WCAG 2.2 SC 1.4.11 while staying in the navy/blue family.
3. **`--border` (`#233B5F`):** Appropriate for decorative dividers and subtle card separation where elevation/fill already separates surfaces; do not rely on it as the sole boundary of interactive controls.
4. **`--match-hero-end` (`#0879F9`):** Only place large bold text (scores, team codes) over the bright end stop, or apply a subtle navy scrim behind smaller metadata on the hero gradient.
