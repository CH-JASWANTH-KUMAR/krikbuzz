# User Flow Diagrams — Krikbuzz Live

Visual Mermaid flows complementing [USER-JOURNEYS.md](../product/USER-JOURNEYS.md).

## 1. First-Time Fan Journey

```mermaid
flowchart TD
    Start["Open Krikbuzz (/)"] --> Fetch["GET /api/matches"]
    Fetch -->|OK| ShowHome["Featured Live Match (demo) Above the Fold"]
    Fetch -->|Error| Retry["Inline Error Banner + Retry"]
    Retry --> Fetch
    ShowHome --> Click["Select Live Match (demo)"]
    Click --> LoadCentre["Load /matches/demo (Overview)"]
    LoadCentre --> Hydrate["GET /api/matches/demo/balls?since=0"]
    Hydrate --> ConnectWS["Connect /ws?matchId=demo&since=lastSeq"]
    ConnectWS --> Live["Live Scoreboard (< 2s comprehension)"]
    Live --> Tab["Switch to Commentary / Scorecard"]
```

## 2. Prediction Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Open: Over N+1 not yet started
    Open --> Submitting: Fan selects 0-5 / 6-10 / 11+ & submits
    Submitting --> Rejected: 401 unauth / 409 duplicate or locked
    Rejected --> Open: Unauth prompt or keep selection for retry
    Submitting --> Saved: 201 Created (1 per fan/innings/over)
    Saved --> Locked: Over N+1 begins (WS prediction.lock)
    Open --> Locked: Over N+1 begins without pick
    Locked --> Settled: Over N+1 finishes (WS prediction.resolved)
    Settled --> Exact["Exact Match: +10 pts"]
    Settled --> Adjacent["Adjacent Bucket: +3 pts"]
    Settled --> Miss["Non-Adjacent: 0 pts"]
    Exact --> Leaderboard["Leaderboard Updates (WS leaderboard)"]
    Adjacent --> Leaderboard
    Miss --> Leaderboard
```

## 3. Reconnection & Race-Safe Missed-Ball Replay

```mermaid
sequenceDiagram
    participant Client as Web/Mobile Client
    participant API as API / WS Server
    participant DB as PostgreSQL

    Note over Client,API: Client has lastReceivedSeq = 25
    Client--xAPI: Network disconnect
    API->>DB: Persist balls 26, 27, 28, 29, 30
    Note over Client: Shows Reconnecting Banner
    Client->>API: Reconnect /ws?matchId=demo&since=25
    Note over API: Enter BUFFERING state (subscribe before DB read)
    API->>DB: SELECT * FROM balls WHERE matchId='demo' AND seq > 25 ORDER BY seq ASC
    DB-->>API: Returns seq 26..30 (watermark = 30)
    API-->>Client: Replay 26, 27, 28, 29, 30 in order
    Note over API: Drain buffer (drop seq <= 30, send seq > 30 ascending)
    API-->>Client: Live ball seq 31, 32...
    Note over Client: Banner clears -> LIVE
```

## 4. Fan Chat Submission, Rate Limit & AI Moderation

```mermaid
flowchart TD
    Compose["Fan types message & clicks Send"] --> AuthCheck{"Signed in?"}
    AuthCheck -->|No| LoginPrompt["Inline sign-in CTA"]
    AuthCheck -->|Yes| Post["POST /api/matches/:id/chat { text }"]
    Post -->|201 Created| Approved["Persisted & broadcast via WS 'chat'"]
    Post -->|422 Unprocessable| ModReject["Not saved; show inline moderation notice & keep draft"]
    Post -->|429 Too Many Requests| RateLimit["Show cooldown notice (max 5 msgs / 10s)"]
    Post -->|400 / 5xx| GenericErr["Show inline error + retry"]
```

## 5. Admin Simulation Flow

```mermaid
flowchart TD
    Start["Visit /admin"] --> Auth{"Authenticated?"}
    Auth -->|No| ToLogin["Redirect / prompt /login"]
    Auth -->|Yes| Role{"Server role === admin?"}
    Role -->|No (fan)| Denied["403 Unauthorized View + link to /matches/demo"]
    Role -->|Yes| Controls["Admin Simulation Panel"]
    Controls --> Trigger["POST /api/matches/demo/simulate"]
    Trigger -->|200 / 202| Confirm["Show updated seq & broadcast live"]
    Trigger -->|401 / 403 / 500| Err["Display explicit server error"]
```
