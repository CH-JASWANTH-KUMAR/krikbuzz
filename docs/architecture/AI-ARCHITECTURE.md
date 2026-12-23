# AI Architecture — Ask Match (Gemini)

Provider: **Google Gemini API** via the official `@google/genai` SDK in `@krikbuzz/api`.

> **Status:** Bootstrap only. `@google/genai` is installed and `GEMINI_API_KEY` is declared in `.env.example`, but no prompt handlers or routes are implemented yet.

## Core Principles

1. **Zero fabrication.** Ask Match may **only** report facts, scores, overs, dismissals, player figures, and turning points present in the live match database context.
2. **Explicit insufficiency.** When the user asks something outside available data (e.g., historical career stats not stored in DB, future guaranteed outcomes), the model must clearly state that the data is unavailable.
3. **Server-side only.** `GEMINI_API_KEY` never leaves `@krikbuzz/api`. Clients call the API, never Gemini directly.
4. **Input & output safety.** Validate prompts and length limits with Zod, apply rate limiting, and sanitize output rendering (no raw HTML injection).
5. **Visual consistency.** Ask Match shares Krikbuzz's dark navy/blue design tokens — no separate purple AI identity.

## Planned Grounded Request Flow

1. User submits a match-scoped question from `apps/web/src/components/ask-match/`.
2. `@krikbuzz/api` validates request body (`matchId`, `question`) and enforces rate limits.
3. Context builder retrieves authoritative match snapshot, current innings stats, recent ball events, and key wickets from PostgreSQL.
4. Prompt template enforces grounding rules and injects structured match context cleanly separated from user input.
5. `@google/genai` generates a concise response; API validates/normalizes output and returns `{ answer, contextSummary, insufficientData }`.
6. Graceful fallback returns an actionable error state if `GEMINI_API_KEY` is missing or the upstream API is unavailable.
