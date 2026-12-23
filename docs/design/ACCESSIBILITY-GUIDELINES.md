# Accessibility Guidelines — Krikbuzz Live

Target: **WCAG 2.2 Level AA** across desktop, tablet, and mobile.

## Contrast & Colour

- Enforce contrast ratios verified in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md).
- Never convey meaning by colour alone: pair ball event colours with text labels (`4`, `6`, `W`, `WD`, `NB`, `•`), and prediction outcomes with icons/labels (`Won`, `Missed`, `Locked`).
- Address the two flagged baseline tokens before shipping form controls or filled `--accent` chips:
  - Avoid `#FFFFFF` text on `#31A6FF` (`2.62:1` fails). Use `#07152B` foreground or keep `#31A6FF` for text/icons on dark navy.
  - Raise interactive `--input` borders above `3:1` against `--card` and `--background`.

## Keyboard & Focus

- All controls must be reachable and operable via keyboard (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, arrow keys inside tabs/menus).
- Maintain a visible high-contrast focus indicator using `--ring` (`#65A7FF`, `6.58:1` on `--card`, `7.41:1` on `--background`).
- Use shadcn/ui Radix primitives for dialogs, sheets, popovers, selects, and tabs to inherit proper roving tabindex and focus trapping.

## Screen Readers & Live Regions

- Use semantic HTML landmarks (`header`, `nav`, `main`, `section`, `table` with `caption`/`th scope`).
- Announce major match events (wickets, innings break, connection status changes, prediction locked/resolved) via polite `aria-live="polite"` regions — do **not** flood screen readers with every dot ball or chat message uncontrollably.
- Provide descriptive `aria-label` attributes on icon-only buttons and decorative `aria-hidden="true"` on purely visual icons/3D illustrations.

## Motion & Readability

- Respect `prefers-reduced-motion: reduce`.
- Maintain readable font sizes (`≥ 14px` body, tabular numerals for scores/timers).
- Ensure zoom up to 200% works without clipping or losing functionality.
