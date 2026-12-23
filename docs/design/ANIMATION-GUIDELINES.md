# Animation Guidelines — Krikbuzz Live

## Tooling Split

- **CSS transitions & keyframes:** Default choice for hover states, focus rings, tab indicators, subtle fades, skeleton shimmer, and live dot pulse.
- **GSAP (`gsap` + `@gsap/react`):** Reserved for meaningful, multi-step, or orchestrated sequences:
  - Major live event celebration (e.g., `FOUR`, `SIX`, `WICKET` callout banner)
  - Scoreboard numeral transition when score/wicket changes
  - Staggered initial reveal of featured hero or resolved prediction/rank update

Before authoring GSAP code, read the installed skills under `.agents/skills/gsap-*` (`gsap-core`, `gsap-timeline`, `gsap-react`, `gsap-utils`, `gsap-performance`).

## Performance & Accessibility Rules

1. Animate only GPU-composited properties (`transform`, `opacity`) — never animate `width`, `height`, `top`, `left`, or expensive blurs continuously.
2. Always scope GSAP animations with `useGSAP` (`@gsap/react`) and proper cleanup so rapid WebSocket updates never leak timelines.
3. Respect `prefers-reduced-motion: reduce` globally and inside GSAP (`gsap.matchMedia()`). Disable celebratory bursts and sliding motion under reduced motion; preserve instant clear state changes.
4. Keep durations crisp: micro-interactions `120–180ms`, state transitions `200–300ms`, milestone bursts `≤ 700ms`.
5. Never block user input (clicks, tabs, form submit) during an animation.
6. Do not install competing animation libraries (e.g., Framer Motion alongside GSAP).
