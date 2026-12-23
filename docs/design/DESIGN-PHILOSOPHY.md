# Design Philosophy — Krikbuzz Live

1. **Broadcast clarity over decoration.** A cricket fan glancing at the screen mid-over should read score, wickets, overs, and required rate in under 2 seconds.
2. **Dark-first navy & blue identity.** Grounded in the Crickchamp-inspired navy/blue surface hierarchy defined in [DESIGN-TOKENS.md](./DESIGN-TOKENS.md).
3. **Calm data surfaces, vivid focal states.** Use the hero gradient only on the primary live match hero or featured card. Tables, scorecards, and commentary use solid navy/blue layers.
4. **One coherent system — including AI.** Ask Match uses the same Krikbuzz tokens, never a purple AI theme.
5. **Meaningful motion only.** Motion confirms state changes (score increment, wicket alert, new ball pill, prediction lock/resolve) and never delays reading.
6. **Honest states.** Always design explicit loading skeletons, empty states, validation errors, offline/reconnecting banners, and "insufficient data" AI responses.
7. **Accessible by default.** WCAG 2.2 AA contrast, tabular numerals for live figures, keyboard navigation, and `prefers-reduced-motion` support.
