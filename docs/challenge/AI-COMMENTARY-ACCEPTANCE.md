# AI Commentary & M6 Acceptance Readiness (Phase 8.14)

## Live Gemini Smoke Verification (New Google AI Studio Project)

Both smoke tests passed cleanly against `gemini-3.5-flash-lite`:

```text
$ pnpm --filter @krikbuzz/api ai:smoke
Gemini key configured: yes
Configured model: gemini-3.5-flash-lite
PASS: model=gemini-3.5-flash-lite status=200 elapsedMs=1781 preview="OK"

$ pnpm --filter @krikbuzz/api ai:moderation-smoke
Configured model: gemini-3.5-flash-lite
Moderation provider initialized: yes
PASS: case=benign model=gemini-3.5-flash-lite allowed=true expected=true elapsedMs=4448
PASS: case=abusive model=gemini-3.5-flash-lite allowed=false expected=false elapsedMs=616
```

## Batch AI Commentary Architecture

- Added `generateBallCommentaryBatch(balls)` on `GeminiAiProvider` (`apps/api/src/modules/ai/provider.ts`) and `GEMINI_COMMENTARY_BATCH_SIZE` (default `6` — one full over per Gemini request, reducing commentary quota consumption by ~6×).
- Added strict `validateBatchCommentaryResponse()` rejecting missing, duplicate, unknown, empty, or malformed sequence outputs so commentary can never attach to the wrong ball.
- Every commentary line carries an explicit truthful `source`: `"gemini"` or `"deterministic_fallback"`.
- Ball persistence and WebSocket `ball` broadcast always execute immediately before any async AI call.

## Interactive Feature Coexistence

- **Moderation:** Verified fail-closed with both benign approval (`true`) and abusive rejection (`false`).
- **Ask Match:** Source-aware grounding across simulator BBB and provider `scores_json` + read-only cached scorecards.
- **Innings Summary (G2):** Triggered at innings completion with deterministic fallback and numeric grounding.
