# Interaction & Motion Flows — Krikbuzz Live

Detailed motion choreography paired with [ANIMATION-GUIDELINES.md](./ANIMATION-GUIDELINES.md). Uses **GSAP** (`gsap` + `@gsap/react`) only for meaningful multi-step moments, and **CSS transitions** for everyday hover, focus, and selection states.

## Motion Specification Matrix

| Interaction / Event | Engine | Trigger | Visual Behaviour | Duration Range | Blocks Input? | Reduced-Motion Alternative |
| --- | --- | --- | --- | --- | --- | --- |
| **Score changing after delivery** | GSAP (`useGSAP`) | New `ball` event increments score/overs | Brief crisp vertical tick/crossfade on changed numeral only (tabular width prevents layout jump) | `180–260ms` | No | Instant numeral update with brief subtle tint fade |
| **Boundary event (`4` / `6`)** | GSAP Timeline | `ball` with `runs === 4` or `6` | Short non-blocking highlight pulse on ball pill + subtle edge accent flash in `--event-four` / `--event-six` | `400–650ms` | No | Static highlighted pill + crisp label swap |
| **Wicket event (`W`)** | GSAP Timeline | `ball` with `isWicket === true` | Coordinated attention pulse on status strip (`--danger-solid`) + concise dismissal callout slide | `500–700ms` | No | Instant high-contrast `WICKET` callout banner + polite `aria-live` |
| **Prediction result (`+10` / `+3` / `0`)** | GSAP (`useGSAP`) | WS `prediction.resolved` | Result badge scale-settle (`0.96 → 1`) + points counter update in `--success` / `--warning` | `250–380ms` | No | Instant state badge + text update |
| **Leaderboard rank movement** | CSS transform / GSAP Flip (optional) | WS `leaderboard` changes row order | Subtle vertical settle on moved rows + brief highlight tint | `220–320ms` | No | Instant reorder with `+2`/`-1` text indicator |
| **AI response appearance** | CSS opacity/transform | `POST /api/matches/:id/ask` resolves | Calm upward fade-in (`4px → 0`, opacity `0 → 1`) replacing thinking skeleton | `180–240ms` | No | Instant render |
| **Chat message arrival** | CSS transition | WS `chat` arrives while pinned near bottom | Lightweight opacity fade-in; **zero** bounce or layout thrash | `120–180ms` | No | Instant append |
| **Connection / reconnection state** | CSS transition | WS state changes (`disconnected` → `syncing` → `live`) | Smooth height/opacity banner reveal & subtle live dot pulse only while `LIVE` | `160–240ms` | No | Static banner & steady dot (no pulse) |

## Non-Negotiable Motion Rules

1. **Never animate continuously.** Scoreboards stay visually still between deliveries.
2. **Never delay live data.** Incoming WebSocket events update application state immediately; visual transitions decorate the arrival asynchronously.
3. **Rapid-event safety.** Use GSAP `overwrite: "auto"` and scoped `useGSAP()` cleanup so rapid simulation bursts never queue overlapping stuck timelines.
4. **GPU-composited only.** Animate `transform` and `opacity` — avoid animating `width`, `height`, or layout-thrashing offsets during live updates.
5. **Simple interactions stay CSS.** Hover, focus-visible ring, tab indicator, and button press states use lightweight CSS transitions (`120–180ms`).
