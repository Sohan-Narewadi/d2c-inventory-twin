# CLAUDE.md — how to work in D2C Inventory Twin

Read this, then `HANDOFF.md`, then `SYSTEM.md`. `SYSTEM.md` wins on design.

## Project summary
Browser-only teaching tool (FCA IA2, Project 20): a fictional sneaker and apparel brand's orders flow into stock, cash
and accounts. For an entry-level finance reader and the examiner.

## Repo layout
- `js/engine.js` pure accounting; `js/data.js` sample inputs
- `js/landing.js` home page; `js/room.js` dashboard; `js/screens.js` working screens; `js/app.js` state, tabs, input tables
- `css/style.css`; `tests/` (node --test); `docs/superpowers/` specs and plans

## Stack
Plain HTML, CSS, JavaScript. No build, no dependencies: it must run offline and from disk.

## Commands
```bash
python -m http.server 8000   # or open index.html
node --test                  # all tests
```

## Hard rules
1. Never commit to `main`; branch and open a PR. `main` likely feeds the live GitHub Pages site.
2. No force-push of pushed branches. Never commit `.env`.
3. Required working must stay reachable on screen. Why: the project is graded on it.
   Course labels (module numbers, slide references) stay off the screen; the README holds the mapping.
4. Report faithfully: say what failed or was not checked.

## Definition of done
Four questions (stock, money in stock, profit, enough cash) answered on the first screen, and the working one click away.

PR descriptions open with a "What to check:" line.
