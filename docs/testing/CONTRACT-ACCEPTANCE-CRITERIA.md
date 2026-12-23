# Contract Acceptance Criteria — Krikbuzz Live

Checklist mapped directly to [ROUND-2-CHALLENGE.md](../product/ROUND-2-CHALLENGE.md), [API-CONTRACT.md](../architecture/API-CONTRACT.md), and [WEBSOCKET-PROTOCOL.md](../architecture/WEBSOCKET-PROTOCOL.md).

## REST Endpoints

- [x] `GET /api/health` returns HTTP `200` and exact JSON `{ "status": "ok" }` *(verified in bootstrap corrective phase)*.
- [ ] `POST /api/auth/signup` accepts `{ email, password, name }`, assigns role `fan`, returns `{ token, user }`.
- [ ] `POST /api/auth/login` accepts `{ email, password }`, returns `{ token, user }`.
- [ ] `GET /api/matches` lists matches including `demo`.
- [ ] `GET /api/matches/:id/balls?since=<seq>` returns `{ balls: [...] }` ordered ascending by strictly increasing integer `seq` (`seq > since`).
- [ ] `POST /api/matches/:id/predictions` accepts `{ innings, over, bucket }` (`0-5` | `6-10` | `11+`), enforces auth, uniqueness, and over-start locking.
- [ ] `GET /api/matches/:id/leaderboard` returns ranked scores reflecting `10` (exact), `3` (adjacent), `0` (miss).
- [ ] `POST /api/matches/:id/chat` accepts `{ text }`, enforces 5 msgs / 10s rate limit (`429`), rejects abusive messages via AI moderation (`422`), persists & broadcasts accepted messages.
- [ ] `POST /api/matches/:id/ask` accepts `{ question }`, returns `{ answer }` strictly grounded in stored match data, refuses unanswerable questions.
- [ ] `POST /api/matches/:id/simulate` strictly enforces `admin` role server-side (`401` unauthenticated, `403` fan).

## WebSocket Protocol

- [ ] Connects at `/ws?matchId=<id>&since=<seq>`.
- [ ] Ball messages include `{ "type": "ball", "seq": <int> }`.
- [ ] 50+ simultaneous connected clients each receive every ball within `1s`.
- [ ] Reconnect after receiving `25` while `26..30` occur yields `26 → 27 → 28 → 29 → 30 → live` with zero gaps, zero duplicates, and zero reordering.
- [ ] `seq` never resets when `demo` loops.
- [ ] AI commentary generation never delays or blocks ball broadcast.
