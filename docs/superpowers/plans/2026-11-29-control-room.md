# Control Room Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Replace the Dashboard with an animated, plain-English control room and make the working screens friendlier.

**Architecture:** `js/room.js` holds two pure functions (month figures, ring geometry) plus the control room DOM, which is
built once and then updated in place so values animate. `js/app.js` owns state and tabs and calls it.

**Tech Stack:** Plain HTML, CSS, JavaScript, inline SVG. `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-28-control-room-design.md`

## Global Constraints

- `js/engine.js` and `js/data.js` do not change.
- No new libraries, no build step; works offline and from disk.
- Bold dark-first look; light theme and phone width still work; no animation under reduced motion.
- Existing 12 tests keep passing.

## Review Focus

- Invalid inputs while on the control room: show "Results paused", stop playback, recover when fixed.
- Playback running when the user leaves the screen: the timer stops.
- User-added products: any name draws (generic box icon); user text is HTML-escaped.
- Overdraft limit 0, losses (negative profit), undefined day counts: no NaN or broken ring.
- Collapsible sections on Cash and ratios stay open when a dropdown re-renders the screen.

## Tasks

### Task 1: Project template files
- [ ] Copy `CLAUDE.md`, `SYSTEM.md`, `HANDOFF.md`, `.github/pull_request_template.md`, `.env.example`; fill them in; merge `.gitignore` entries.
- [ ] Commit.

### Task 2: Pure view logic
**Files:** Create `js/room.js`, `tests/room.test.js`.
**Produces:**
- `Room.monthView(result, m, odLimit)` → `{units, products:[{code,name,kind,units,max}], stockValue, debtors, creditors, profitMonth, profitToDate, profitYear, cash, od, status}`; `status` is `'safe'|'borrowing'|'over'`; `kind` is `'shoe'|'tee'|'hoodie'|'jogger'|'box'`.
- `Room.ringArcs({dio,dso,dpo})` → `{stock:[a,b], collect:[a,b], supplier:[a,b], gap:[a,b]|null}` as fractions of a turn, or `null` if any day count is missing.
- [ ] Failing tests: base Oct (7750 units, stock 5035899.9, od 1559390.73, `borrowing`), bulk Sep `over`, base Apr `safe`, limit 0 with borrowing is `over`, unknown name is `box`, ring fractions for 20/30/40 days, null days.
- [ ] Implement, run `node --test`, commit.

### Task 3: Control room screen and new look
**Files:** Modify `js/room.js`, `js/app.js`, `index.html`, `css/style.css`.
**Produces:** `Room.render(host, {res, plan, odLimit, company})`, `Room.stop()`.
- [ ] Slider, Play, verdict, four cards with links, product shelves, SVG ring with clickable stops and bulk-CCC caveat, clickable year strip.
- [ ] Wire as default tab `room`; delete `renderDashboard`; group nav under "Show the working".
- [ ] Dark-first tokens and restyle. Commit.

### Task 4: Friendlier working screens
**Files:** Modify `js/app.js`, `css/style.css`.
- [ ] Cash and ratios: ratio gauges first, then question-titled `<details>` that remember open state.
- [ ] One-line takeaway on Order flow and Landed cost. Commit.

### Task 5: Verify and deliver
- [ ] Browser: desktop and phone width, dark and light, both plans, play, every tab, no console errors.
- [ ] Update README and HANDOFF; commit, push, open PR starting "What to check:". Do not merge.
