<div align="center">

# KRIKBUZZ LIVE

**Cricket, live and in one place.**

Follow real cricket fixtures, explore ball-by-ball commentary, test predictions with other fans, and experience an interactive AI-powered match centre built for calm, readable viewing on any screen.

[Live Website](https://krikbuzz-mu-eight.vercel.app/) · [Matches](https://krikbuzz-mu-eight.vercel.app/matches) · [Demo Centre](https://krikbuzz-mu-eight.vercel.app/matches/demo) · [GitHub](https://github.com/CH-JASWANTH-KUMAR/krikbuzz)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-111313?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-111313?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-111313?style=flat-square&logo=redis&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-111313?style=flat-square)

</div>

---

![Krikbuzz Live homepage showing live CricketData.org fixtures](./docs/screenshots/krikbuzz-home.png)

## Product Preview

| Matches Directory | Demo Centre |
| :---: | :---: |
| ![Krikbuzz Live Matches Directory](./docs/screenshots/krikbuzz-matches.png) | ![Krikbuzz Live Demo Centre](./docs/screenshots/krikbuzz-demo-centre.png) |
| **Live Commentary** | **Scorecard** |
| ![Krikbuzz Live ball-by-ball commentary feed](./docs/screenshots/krikbuzz-commentary.png) | ![Krikbuzz Live scorecard](./docs/screenshots/krikbuzz-scorecard.png) |

<div align="center">

![Krikbuzz Live mobile Match Centre](./docs/screenshots/krikbuzz-mobile.png)

*Responsive mobile experience (`390×844`).*

</div>

---

## What is Krikbuzz Live?

Krikbuzz Live brings scores, commentary, match insights, and fan conversation together in a single, uncluttered cricket platform. Instead of switching between crowded score apps, chat rooms, and separate analytics tools, fans get one focused workspace that works cleanly across desktop, tablet, and mobile.

The platform pairs real fixture coverage with live, real-time match interactions and grounded AI assistance. Everything stays honest about where data comes from, so you always know what is synced from a real match and what is part of the interactive simulation.

---

## Explore the Features

- **Live Cricket Matches** — Browse live, upcoming, and completed fixtures by format, competition, or search, complete with team flags and clear update timestamps.
- **Match Centre** — Follow the scoreboard, overs, wickets, current batters and bowler, recent deliveries, and match momentum from one view.
- **Live Commentary** — Read ball-by-ball updates as deliveries arrive, starting with immediate commentary and enriched with concise AI-written broadcast lines when available.
- **Scorecards** — Review batting order, dismissals, bowling figures, extras, run rate, and match totals in a clean tabular layout.
- **AI Match Assistant** — Ask natural questions about a match and receive concise answers grounded in stored match data, complete with verifiable evidence links.
- **Predictions and Leaderboard** — Create an account to predict run totals for the upcoming over, lock in your picks before the over begins, and climb the match leaderboard.
- **Fan Zone** — Join moderated match chat, share quick reactions in real time, and discuss the game alongside other fans without leaving the scoreboard.
- **Demo Centre** — Step into an always-running simulated T20 match to try live updates, commentary, predictions, and Fan Zone chat at any time. Visitors can also enable **Wicket Alerts** directly from the Demo Centre to receive browser push notifications when a wicket falls, when configured on the server and supported by their browser.

---

## How It Works

Krikbuzz Live keeps two clearly separated match experiences:

- **Real Cricket Matches:** Fixtures and available scores are synced from CricketData.org and stored in the application, with honest freshness indicators showing when the data was last updated.
- **Demo Centre:** An independently simulated T20 match designed so anyone can explore real-time updates, commentary, predictions, and fan interactions at any moment. Simulated deliveries are clearly marked and are never presented as real-world cricket results.

---

## Built With

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Node.js, Express, TypeScript, Zod
- **Database and Real-Time Communication:** PostgreSQL (Drizzle ORM), Redis, WebSockets
- **AI and Cricket Data:** Google Gemini, CricketData.org

---

## Run Locally

Make sure PostgreSQL, Redis, and your environment variables are configured first (see the [Development Setup Guide](./docs/development/DEVELOPMENT-SETUP.md) for details).

```bash
git clone https://github.com/CH-JASWANTH-KUMAR/krikbuzz.git
cd krikbuzz
pnpm install
cp .env.example .env
pnpm db:up
pnpm redis:up
pnpm db:migrate
pnpm dev
```

---

## Project Documentation

- [Architecture Overview](./ARCHITECTURE.md)
- [API Contract](./docs/architecture/API-CONTRACT.md)
- [AI Architecture](./docs/architecture/AI-ARCHITECTURE.md)
- [WebSocket Protocol](./docs/architecture/WEBSOCKET-PROTOCOL.md)
- [Database Schema](./docs/architecture/DATABASE-SCHEMA.md)
- [Development Setup](./docs/development/DEVELOPMENT-SETUP.md)

---

## Explore & Share Feedback

Visit the [live website](https://krikbuzz-mu-eight.vercel.app/), jump straight into the [Demo Centre](https://krikbuzz-mu-eight.vercel.app/matches/demo), and share feedback or ideas by opening an issue on GitHub.

### Acknowledgements

- **CricketData.org** for real cricket fixture and match data.
- **Google Gemini** for AI commentary enrichment, grounded match Q&A, innings summaries, and chat moderation.
