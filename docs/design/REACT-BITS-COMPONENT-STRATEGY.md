# React Bits Component Strategy — Krikbuzz Live

## Policy

**Never clone or download the complete React Bits repository.**  
The previous shallow/sparse clone (`tooling/reference-libraries/react-bits/`) consumed ~852 MB due to showcase assets and was removed.

Official resources:
- **Website:** https://reactbits.dev/
- **GitHub:** https://github.com/DavidHDev/react-bits
- **Official Registry:** `https://reactbits.dev/r/{name}.json` (configured as `@react-bits` in [components.json](../../apps/web/components.json))

## Selective Adoption Workflow

When a genuine UI/UX need emerges during implementation:

1. Browse https://reactbits.dev/ for a candidate component that improves clarity or delight without distracting from live match data.
2. Inspect its source implementation, dependencies, responsiveness, accessibility (`prefers-reduced-motion`, keyboard support, contrast), and license.
3. Install **only that single component** via the shadcn registry:
   ```bash
   pnpm dlx shadcn@latest add @react-bits/<component-name> -c apps/web
   ```
4. Adapt colours, spacing, and typography strictly to Krikbuzz's navy/blue tokens in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md).
5. Strip unused demo code, comments, or heavy dependencies.
6. Verify the component with typecheck, lint, unit tests, and bundle impact check.

## Potential Future Categories (Do NOT Install Yet)

- **Milestone text animations** (e.g., `FOUR`, `SIX`, `WICKET`, half-century/century moments).
- **Subtle reveal effects** for secondary editorial/summary sections.
- **Score-change transitions** (preferring GSAP for orchestrated live bursts).
- **Loading and state transitions** where calmer than standard skeletons.
- **Selected interactive hover/focus accents** aligned with Krikbuzz blue/navy surfaces.

## What to Avoid

- Importing heavy WebGL/shader backgrounds behind dense scoreboards or commentary feeds.
- Adding competing animation frameworks alongside `gsap` / `@gsap/react`.
- Leaving unused registry components in `apps/web/src/components/`.
