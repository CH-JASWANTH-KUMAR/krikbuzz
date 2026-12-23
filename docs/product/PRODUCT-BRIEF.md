# Product Brief — Krikbuzz Live

## Overview

**Krikbuzz Live** is a real-time cricket match centre with interactive live predictions, a live leaderboard, match fan-zone chat, and an AI match assistant (**Ask Match**).

This document defines product scope for implementation after the infrastructure bootstrap. No application screens or backend business logic are implemented during bootstrap.

## Problem Statement

Cricket fans following live matches often juggle multiple tabs: one for ball-by-ball scores, another for commentary, a chat group for reactions, and manual searches to understand match momentum or player stats. Existing apps frequently crowd the screen with ads, inconsistent visual contrast, or distracting neon accents.

## Product Vision

Deliver a calm, broadcast-grade, dark-first cricket match centre where fans can:

1. **Follow every ball live** via low-latency WebSocket updates (score, run rate, required rate, batting/bowling cards, over strip, commentary).
2. **Play along with live predictions** during over/ball windows, with server-authoritative locking and resolution.
3. **Compete on a live leaderboard** synced immediately after prediction settlements.
4. **Talk in a match-scoped Fan Zone** with real-time chat and safe moderation/rate limits.
5. **Ask grounded questions with Ask Match** powered by Gemini, strictly backed by actual match state, commentary events, and database records — never fabricated statistics.

## Core Modules

| Module | Purpose |
| --- | --- |
| Home / Match Hub | Discover live, upcoming, and completed matches |
| Match Centre | Featured live hero, tabs for Scorecard, Commentary, Predictions, Leaderboard, Fan Zone, Ask Match |
| Scorecard | Structured batting, bowling, fall-of-wickets, and extras tables |
| Commentary | Chronological ball-by-ball feed with event badges (`4`, `6`, `W`, extras) |
| Live Simulator (API) | Deterministic/controlled ball-by-ball event emitter for live demonstration and testing |
| Predictions | Timed prediction questions with clear open/locked/resolved states |
| Leaderboard | Live rankings, user score delta, rank highlight |
| Fan Zone Chat | Real-time match-scoped chat with validation and rate limiting |
| Ask Match (AI) | Grounded natural-language Q&A over live match events and stats |
| Auth | JWT-based authentication managed by `@krikbuzz/api` |

## Non-Goals (Bootstrap Phase)

- No application UI screens, mockups, or production styles yet.
- No ball simulator, auth workflow, or Gemini prompt handlers yet.
- No fabricated live match feeds or unlicensed third-party assets.
