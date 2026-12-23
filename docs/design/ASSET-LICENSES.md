# Asset Licenses — Krikbuzz Live

Every external asset stored in `tooling/` or later copied into `apps/web/public/` must be logged here with its origin, license, and usage constraints.

## Downloaded Design Assets

### 1. 3Dicons V1 (Selected Free CC0 Collection)

- **Official website:** https://3dicons.co/ (archived v1: https://old.3dicons.co/)
- **Source repository:** https://github.com/realvjy/3dicons (cloned to `tooling/design-assets/3dicons/original/3dicons-v1`, gitignored)
- **License:** **CC0 1.0 Universal (Public Domain Dedication)** — copy saved at `tooling/design-assets/3dicons/LICENSE-CC0-1.0.txt`
- **Selected files:** `tooling/design-assets/3dicons/selected/` (14 PNGs, `dynamic-color` variant ONLY; **no `premium` assets downloaded**)
- **Manifest:** `tooling/manifests/3dicons-selected.json`
- **Included icons:** `trophy`, `medal`, `crown`, `star`, `chat`, `chat-bubble`, `chat-text`, `target`, `fire`, `flash`, `chart`, `tick`, `sphere`, `megaphone`
- **Notes / Gaps:** 3dicons V1 does **not** include a dedicated cricket ball icon; `sphere` is kept only as an optional abstract proxy. Custom SVG or licensed cricket ball artwork should be sourced or designed separately if needed.
- **Warning:** The 3dicons website also lists paid/premium collections (`premium` CDN paths). Never download or ship premium assets without explicit purchase/license approval.

### 2. Open Peeps (Manual Download Pending)

- **Official website:** https://www.openpeeps.com/
- **Creator:** Pablo Stanley
- **License:** **CC0 1.0 Universal (Public Domain Dedication)** (per official website)
- **Local directory:** `tooling/design-assets/open-peeps/`
- **Status:** **NOT pre-downloaded.** The official distribution uses a Gumroad/Figma/Sketch checkout flow (free at `$0`). Per bootstrap rules, no checkout bypass or third-party remix downloads were used.
- **Manual action required:** Visit https://www.openpeeps.com/, download the official free library, extract into `tooling/design-assets/open-peeps/`, and update this file with the downloaded filename/date.

## Reference Code Repositories (`tooling/reference-libraries/`)

| Repository | URL | License Check Policy |
| --- | --- | --- |
| ui-ux-pro-max-skill | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill | Read `LICENSE` in clone before reuse |
| anthropic-skills | https://github.com/anthropics/skills | Preserved `LICENSE.txt` inside `.agents/skills/frontend-design/` |
| gsap-skills | https://github.com/greensock/gsap-skills | Read `LICENSE` in clone; note GSAP runtime license terms for commercial use |
| react-bits | https://github.com/DavidHDev/react-bits | Check repo license before adapting any snippet |
| uiverse-galaxy | https://github.com/uiverse-io/galaxy | MIT (verify per-item attribution rules in repo `LICENSE`) |
| shadcn-ui | https://github.com/shadcn-ui/ui | MIT |
| lucide | https://github.com/lucide-icons/lucide | ISC |

## General Asset Rules

- Never use copyrighted screenshots from Behance, Mobbin, ScreensDesign, or Pinterest in the shipped app.
- Never use paid/premium packs without written permission and license verification.
- Keep original license files alongside downloaded assets.
- Use 3D icons and Open Peeps sparingly — never clutter live scoreboards or commentary rows.
