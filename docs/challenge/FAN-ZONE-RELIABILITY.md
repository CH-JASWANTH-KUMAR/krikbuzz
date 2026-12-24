# Fan Zone Reliability & Gemini Moderation (Phase 8.9.1)

## Exact Root Cause

1. **Stale JWT Foreign-Key Failure (Fixed in Phase 8.9):** `POST /api/matches/:id/chat` now calls `repo.findUserById()` before moderation/persistence and returns `401 AUTH_SESSION_INVALID` if the user row no longer exists.
2. **Moderation Unavailable Error (Identified in Phase 8.9.1):**
   - `server.ts` properly initializes `GeminiAiProvider` with `env.GEMINI_API_KEY` and `gemini-3.5-flash-lite`.
   - Live probe against `GeminiAiProvider.moderateMessage()` returned **HTTP `429`** (`"You exceeded your current quota, please check your plan and billing details"`).
   - Previously, `apps/api/src/app.ts` caught every moderation exception identically and returned the generic message: `"Chat moderation service is not configured or temporarily unavailable."`.

## Fixes Implemented

- **Dedicated Smoke Test:** Added `apps/api/src/scripts/ai-moderation-smoke.ts` (`pnpm --filter @krikbuzz/api ai:moderation-smoke`), calling the exact `GeminiAiProvider.moderateMessage()` method used by `POST /api/matches/:id/chat` with both a benign cricket message and an abusive test fixture.
- **Granular Error Classification (Fail-Closed):** Updated `POST /api/matches/:id/chat` to classify errors via `classifyGeminiError()` and return structured sanitized error codes:
  - `MODERATION_NOT_CONFIGURED`
  - `MODERATION_RATE_LIMITED` (`429`)
  - `MODERATION_AUTH_ERROR` (`401`/`403`)
  - `MODERATION_MODEL_UNAVAILABLE` (`404`)
  - `MODERATION_TIMEOUT`
  - `MODERATION_UPSTREAM_UNAVAILABLE` (`5xx`)
  - `MODERATION_INVALID_REQUEST` / `MODERATION_INVALID_RESPONSE`
- **Fail-Closed Safety Preserved:** Messages are never bypassed or persisted when moderation fails.
- **Privacy-Safe Structured Logging:** Logs only `matchId`, `model`, `category`, `status`, `retryable`, and `code` — never message bodies, SQL parameters, JWTs, or API keys.
- **Frontend Draft Safety:** `FanZoneChat` keeps the draft on retryable errors and displays the specific server message explaining why messages cannot be sent safely.
