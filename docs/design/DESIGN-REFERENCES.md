# Design References — Krikbuzz Live

Curated external websites, visual inspiration, and component references. These are **research references**, not installable npm packages.

> **Important:** Never copy logos, brand names, proprietary illustrations, or pixel-for-pixel layouts from any reference. Never bulk-scrape galleries, bypass login walls, or download copyrighted designs from Behance, Mobbin, or Pinterest.

## Primary Cricket UX Reference

- **Crickchamp — Live Cricket Score App (Behance)**
  https://www.behance.net/gallery/191030005/Crickchamp-Live-Cricket-Score-App-App-Design-UIUX
  - Primary visual and cricket-specific UX reference.
  - Study: dark navy/blue visual language, layered blue match surfaces, bright saturated blue active tabs/actions, crisp white score typography, restrained event/status colours, scoreboard hierarchy, player profiles, scorecards, commentary, tournament tables, and navigation flows.
  - Avoid copying: brand identity, logo, proprietary artwork, illustrations, or exact screen compositions.

## Reference Catalog

| Website | URL | Category | Intended Use in Krikbuzz | Relevant Screens / Components | Avoid Copying |
| --- | --- | --- | --- | --- | --- |
| Crickchamp | https://www.behance.net/gallery/191030005/Crickchamp-Live-Cricket-Score-App-App-Design-UIUX | Primary Cricket UX | Dark navy/blue broadcast direction, cricket hierarchy, tab/score clarity | Home, Match Hero, Scorecard, Commentary, Points Table | Logo, brand name, exact layouts, proprietary illustrations |
| Mobbin | https://mobbin.com/ | UX Research | Real-world mobile & web UX flows, auth, empty states, tab bars | Auth flow, Match hub, Navigation, Onboarding | Specific brand layouts, copyrighted imagery, proprietary copy |
| ScreensDesign | https://screensdesign.com/ | UX Research | Screen pattern benchmarking and interaction flows | Live feed cards, Prediction flows, Profile/Leaderboard | Exact screen clones or branded visual assets |
| Dark.design | https://dark.design/ | Visual Design | Dark-mode elevation, surface separation, typography contrast | Global dark theme, Cards, Modals, Tables | Brand palettes that deviate from Krikbuzz navy/blue |
| Bento Grids | https://bentogrids.com/ | Visual Design | Modular summary layout rhythm on desktop/tablet | Home featured grid, Match summary overview | Overly dense decorative cards lacking real data |
| Saaspo | https://saaspo.com/ | Visual Design | Clean SaaS hierarchy, spacing, calm information architecture | Navigation header, Auth cards, Settings/Profile | Generic marketing clichés or purple/neon SaaS themes |
| Selected.site | https://selected.site/ | Visual Design | Editorial spacing, typographic restraint, polish cues | Typography scale, Section rhythm | Heavy editorial effects incompatible with live scores |
| Supahero | https://supahero.io/ | Visual Design | Hero composition balance and focal hierarchy | Featured Live Match Hero | Oversized marketing hero blocking live scores |
| Navbar Gallery | https://navbar.gallery/ | Component Reference | Compact, scannable top/bottom navigation patterns | Desktop navbar, Mobile tab/bottom nav | Complex mega-menus unnecessary for match centre |
| CTA.gallery | https://cta.gallery/ | Component Reference | Clear primary/secondary action phrasing and contrast | Sign-in CTA, Prediction submit, Jump-to-live | Aggressive sales/marketing urgency patterns |
| Footer.design | https://footer.design/ | Component Reference | Minimal, grounded footer organization | Global app footer | Bloated link directories |
| Uiverse | https://uiverse.io/ | Component Reference | Micro-interaction inspiration (CSS states, loaders, toggles) | Buttons, Loaders, Toggles, Badges, Notifications | Over-animated/glowing neon widgets; check licenses |
| React Bits | https://reactbits.dev/ | Component Reference | Selective React motion & text effect patterns | Subtle score reveals, empty-state polish | Importing entire catalog or heavy WebGL backgrounds |
| Open Peeps | https://www.openpeeps.com/ | Illustrations (CC0) | Friendly human line illustrations for calm states | Empty states, Onboarding, Waiting states | Excessive cartoon usage in data-dense views |
| 3Dicons | https://3dicons.co/ | 3D Assets (CC0 V1 / mixed) | Selective reward and achievement visuals | Trophies, Medals, Stars, Leaderboard highlights | Premium/paid packs without license; cluttering scorecards |
| Pinterest | https://www.pinterest.com/ | Moodboard / Research | Broad visual exploration when searching specific patterns | General mood research only | Downloading/reusing copyrighted artwork |

## Local Reference Repositories (`tooling/reference-libraries/`)

Managed via `scripts/bootstrap-references.sh` (gitignored, never imported directly into `apps/` or `packages/`):

- `ui-ux-pro-max-skill` — design intelligence and data source
- `anthropic-skills` — original `frontend-design` skill source
- `gsap-skills` — GSAP best-practice references
- `uiverse-galaxy` — community CSS/HTML UI reference snippets
- `shadcn-ui` — accessible Radix/React UI primitives reference
- `lucide` — icon library reference

*(Note: React Bits is **not** cloned locally; use the `@react-bits` registry configured in `apps/web/components.json` per [REACT-BITS-COMPONENT-STRATEGY.md](./REACT-BITS-COMPONENT-STRATEGY.md).)*
