# UX State Matrix — Krikbuzz Live

Comprehensive matrix preventing silent failures across all 17 critical states.

| # | State | What the User Sees | Action They Can Take | How Application Recovers | Repeat Action Needed? |
| --- | --- | --- | --- | --- | --- |
| 1 | **Initial loading** | Compact app shell + immediate route-level loading state (no blank white screen) | Wait briefly | Hydrates once REST responds | No |
| 2 | **Skeleton loading** | Layout-matched navy shimmer blocks mirroring Hero / Scorecard / Commentary / Chat | Switch tabs freely | Replaces skeletons smoothly when data resolves | No |
| 3 | **Empty leaderboard** | Calm empty state ("No predictions settled yet") + optional CC0 trophy/Open Peeps | Click "Make a prediction" | Populates automatically via WS `leaderboard` after first settled over | No |
| 4 | **No predictions yet** | Friendly note in history list alongside active open next-over card | Select `0-5` / `6-10` / `11+` and submit | Updates immediately after first `201` response | No |
| 5 | **Prediction locked** | Bucket buttons disabled + `Locked — over in progress` badge (`--warning`) | Wait for over to finish or pick the next open over | Server broadcasts `prediction.resolved` when over ends | Only for future overs |
| 6 | **Prediction submitted** | Clear confirmation badge ("Saved for Innings X · Over Y") + subtle toast | Continue watching match | Persists through reload; transitions to `Locked` → `Settled` | No |
| 7 | **Prediction rejected** | Inline error stating exact reason (`409` duplicate, `409` locked, `401` unauth, `400` invalid) | Sign in, choose next open over, or retry | Keeps form interactive; never silently drops click | Yes, if retrying a valid over |
| 8 | **AI response loading** | Thinking indicator inside `AIMessage` thread ("Checking stored match data…") | Continue reading scoreboard | Replaces with grounded reply when `POST /ask` returns | No |
| 9 | **AI unable to answer** | `UnsupportedAnswer` card plainly stating stored match data cannot answer | Ask a different question or tap a suggested chip | Immediate — no reload required | Optional (rephrase) |
| 10 | **Chat moderation rejection (`422`)** | Inline `role="alert"` notice ("Message blocked by moderation — please keep it respectful"); message **not** added to feed; **draft retained** | Edit text and resend | Clears on next successful submission | Yes (edit & resend) |
| 11 | **Chat rate limit (`429`)** | Inline warning ("Slow down — max 5 messages per 10 seconds") + brief cooldown timer | Wait until cooldown expires | Composer re-enables automatically | Yes (after cooldown) |
| 12 | **WebSocket disconnected** | Slim persistent banner: `Disconnected from live feed` (`--danger-surface`) | Click `Reconnect` or read cached/REST data | Auto-reconnect starts with exponential backoff | No |
| 13 | **WebSocket reconnecting** | Banner shifts to `Reconnecting to live feed…` (`--warning-surface`) | Wait or trigger manual retry | Transitions to replay upon socket open | No |
| 14 | **Missed-ball replay** | Subtle status: `Syncing missed deliveries…` while server replays `since=<lastSeq>` | Keep reading; updates stream in order (`26 → 27 → … → live`) | Clears to `LIVE` once replay watermark + buffer drain | No |
| 15 | **API request failure** | Scoped inline `ErrorState` with plain message (never blanking working modules) | Click `Retry` | Re-runs failed request cleanly | Yes (if user clicks retry) |
| 16 | **No network (offline)** | Persistent `OfflineState` showing "Offline · showing last known score from HH:MM" | Browse already-loaded Scorecard/Commentary | Browser `online` event triggers REST refresh + WS replay | No |
| 17 | **Admin unauthorized (`401` / `403`)** | `401`: sign-in prompt to `/login`. `403`: clear "Admin access required" screen with link to `/matches/demo` | Log in with authorized account or return home | Enforced server-side on `POST /api/matches/:id/simulate` | Yes (with admin account) |
