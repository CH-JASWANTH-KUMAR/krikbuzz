# AGENTS.md — Krikbuzz Live

Permanent engineering, design, and AI agent rules for **Krikbuzz Live**. Every agent session working in this repository must follow these rules.

## Mandatory Pre-Work Reading

1. **Read the relevant installed skills in `.agents/skills/` before significant UI or animation work.**
   - `ui-ux-pro-max` for design systems, layout, palette, and typography intelligence.
   - `frontend-design` for distinctive, non-generic product UI.
   - `gsap-core`, `gsap-timeline`, `gsap-react`, `gsap-utils`, `gsap-performance` before authoring GSAP animations.
2. **Read product and architecture documentation before implementation.**
   - `docs/product/` for scope, personas, and user journeys.
   - `docs/design/DESIGN-TOKENS.md`, `DESIGN-SYSTEM.md`, `ACCESSIBILITY-GUIDELINES.md`, and `DESIGN-REFERENCES.md`.
   - `docs/architecture/SYSTEM-ARCHITECTURE.md`, `API-CONTRACT.md`, `WEBSOCKET-PROTOCOL.md`, `DATABASE-SCHEMA.md`, and `AI-ARCHITECTURE.md`.

## Design & UX Rules

3. **Prioritize UX and usability over decorative design.** Broadcast scoreboards and commentary must stay calm, scannable, and fast under live updates.
4. **Never copy existing cricket apps.** Crickchamp and other references guide direction and UX hierarchy only. Never copy logos, brand names, proprietary illustrations, or pixel-for-pixel layouts.
5. **Build original Krikbuzz components.**
6. **Reuse accessible shadcn/ui primitives where appropriate** (`apps/web/src/components/ui/`). Do not reimplement dialogs, tabs, popovers, selects, or command palettes from scratch.
7. **Use GSAP only for meaningful complex animations** (score change bursts, milestone sequences, orchestrated transitions).
8. **Prefer CSS transitions for simple interactions** (hover, focus, tab underlines, subtle opacity/transform shifts). Respect `prefers-reduced-motion`.
9. **Use Lucide for normal interface icons.**
10. **Use 3D assets and Open Peeps sparingly** (empty states, onboarding, achievements, awards) — never as clutter on live data tables or commentary feeds.
21. **Follow `docs/design/DESIGN-TOKENS.md` for the Crickchamp-inspired navy/blue baseline.** Do not invent per-component hex colours or introduce unrelated accent palettes (no green/lime sports branding, random orange, or purple AI gradients). Ask Match shares the same Krikbuzz blue/navy system.
22. **Keep the dark-first cricket broadcast visual language consistent** across Home, Match Centre, Scorecard, Commentary, Predictions, Leaderboard, Fan Zone Chat, and Ask Match.
23. **Any proposed major colour-system change must be documented with a clear rationale and presented for user review before implementation.**

## Architecture, Security & Quality Rules

11. **Keep the frontend (`apps/web`) and API (`apps/api`) strictly separated.** Share contracts only through `@krikbuzz/shared`.
12. **Use strict TypeScript.** Avoid `any`, unsafe casts, and disabled compiler checks.
13. **Validate all external data with Zod** (env vars, HTTP bodies/params/queries, WebSocket messages, AI tool outputs).
14. **Keep secrets out of source code.** Never hardcode or commit API keys, database passwords, or JWT secrets. Never print secret values in logs or scripts.
15. **Every important feature requires tests** (unit/integration for API, schema, and critical UI behavior).
16. **Never fabricate live match data or AI statistics.** Ground Ask Match answers strictly in verified match state, events, and database records.
17. **Preserve the exact required API contract** documented in `docs/architecture/API-CONTRACT.md` and `docs/architecture/WEBSOCKET-PROTOCOL.md`. Do not rename endpoints or event names.
18. **Implement accessible loading, empty, error, and offline states** for every data-driven view (including WebSocket reconnection banners).
19. **Ensure mobile, tablet, and desktop responsiveness** with WCAG 2.2 AA contrast and keyboard operability.
20. **Run tests and type checks after meaningful changes** (`pnpm typecheck`, `pnpm lint`, `pnpm test`, and relevant builds).

## Reference Libraries & Licensing Policy

- Cloning or downloading a repository into `tooling/reference-libraries/` or `tooling/design-assets/` **does not authorize copying all of its components into the application**.
- Never import directly from `tooling/reference-libraries/` in `apps/` or `packages/`.
- Before reusing or adapting any component, snippet, icon, or illustration:
  1. Inspect its source code for quality, security, and accessibility.
  2. Check its original licence (recorded in `docs/design/ASSET-LICENSES.md` or the reference repo's `LICENSE`).
  3. Adapt it to Krikbuzz design tokens and strict TypeScript conventions.
- Never use premium/paid assets without explicit permission and licensing.
- Never bypass login walls, paywalls, or CAPTCHAs to obtain design assets.
