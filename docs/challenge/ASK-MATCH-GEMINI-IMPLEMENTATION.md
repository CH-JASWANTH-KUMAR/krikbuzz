# Ask Match & Gemini AI Implementation (Phase 8.8)

## Root Cause Analysis

1. **Aggregate Question Refusal:** `extractGroundedContext()` in `apps/api/src/modules/ai/provider.ts` returned `null` immediately whenever `cycleBalls.length === 0`. Real provider matches carry `scores_json`, `tossSummary`, `venue`, `series`, and `statusText` without ball-by-ball rows, causing Ask Match to refuse even basic questions like *"How many wickets have fallen?"*.
2. **Deprecated Gemini Model:** `GEMINI_MODEL` in `apps/api/src/config/env.ts` and `GeminiAiProvider` defaulted to `gemini-2.5-flash` (deprecated December 1, 2026).

## Fixes Implemented

- **Model Migration:** Default model updated to `gemini-3.5-flash-lite` in `env.ts` and `ai/provider.ts`.
- **Controlled Smoke Test:** Added `apps/api/src/scripts/ai-smoke.ts` (`pnpm --filter @krikbuzz/api ai:smoke`). Verified live: `MODEL: gemini-3.5-flash-lite STATUS: SUCCESS MS: 1903 TEXT: "OK"`.
- **Error Classification:** Added `classifyGeminiError()` distinguishing `auth_error` (401/403), `model_not_found` (404), `rate_limited` (429), `invalid_request` (400), `upstream_unavailable` (5xx), `timeout`, and `empty_response`.
- **Source-Aware Grounding:** Implemented `buildGroundedMatchContext()` supporting both simulator BBB records and provider aggregate `scores_json` + cached scorecard details.
- **Dynamic Suggested Questions & UI:** Updated `AskMatchPanel` (`apps/web/src/components/ask-match/ask-match-panel.tsx`) to show capability-appropriate suggested questions and accurate grounding labels (`"Answers grounded in verified live score data."` vs `"Answers grounded in stored ball-by-ball match data."`).
