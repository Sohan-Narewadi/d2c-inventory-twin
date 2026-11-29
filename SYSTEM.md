# SYSTEM.md — design ground truth

## Problem
Accounting tables hide the story from a beginner.

## The bet
Four plain questions plus a moving cash cycle make the story clear without losing the working.

## Is / is not
- Is: a static teaching tool over a fictional company.
- Is not: a game, real bookkeeping software, or a server app.

## Architecture
inputs → `Engine.compare` → `app.js` (state) → `landing.js`, `room.js` (dashboard), `screens.js` (working screens)

## Key decisions
1. The engine is pure and shared by screens, textbook checks and tests.
2. See `docs/superpowers/specs/` for the control room design.

## How we know it works
`node --test`, the in-app textbook and integrity checks, and a browser pass.
