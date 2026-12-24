# Krikbuzz Live — Motion System (Phase 8.9)

Reusable, restrained cricket-inspired motion built with the existing `gsap` / `@gsap/react` setup and CSS transitions. No additional animation packages were installed.

## Principles
1. **Data accuracy first:** Score updates animate only when real numeric values change; provider aggregate snapshots never fabricate ball-by-ball delivery animations.
2. **Restrained broadcast tone:** Subtle opacity and `4–6px` vertical shifts (`power2.out`, `0.25s`), avoiding constant distracting motion behind tables or commentary.
3. **Reduced motion compliance:** Every GSAP timeline and CSS transition respects `prefers-reduced-motion: reduce`.

## Implemented Patterns
- **Live score readout** (`match-hero.tsx`): GSAP `useGSAP` with `gsap.matchMedia()` gently eases changed `[data-score-readout]` totals (`y: 6 → 0`).
- **Live indicator dot** (`globals.css`): Subtle `.animate-live-dot` pulse reserved strictly for active live matches.
- **Format tiles & match cards** (`matches-client.tsx`, `provider-match-card.tsx`): Clean hover surface/opacity transitions without layout shift.
- **Panel reveals** (`auth-form.tsx`, `ask-match-panel.tsx`): `<FadeContent />` entrance animation disabled under reduced motion.
