# HANDOFF — read this first

**Status:** redesign complete on `feat/control-room`, PR #1 open, waiting for the owner to review and merge.
**Last updated:** 2026-11-29

## Current state
Light sage design: landing page, dashboard, and working screens laid out as question cards with graphic answers
(tables behind "Show the numbers"), what-if sliders on Cost per item, Festive plan and Your numbers.
`node --test`: 24 pass. Checked in headless Chrome (desktop and 390px): every card, sliders, save and undo, no console errors.
Not verified: other browsers, a real phone, printing, screen reader. No independent code review.

The Playwright test window throttled to 1 fps on any repaint, so use headless Chrome for animation checks.

## Decisions already made
- Course labels are off the screen at the owner's request (2026-11-29); the README keeps the syllabus mapping.
- Textbook-method debtor days rise when sales shift to prepaid (fixed opening balance), so the what-if panel shows rupees owed.

## Next actions
1. Owner reviews and merges PR #1 (updates the live site).
2. Fill in team names and roll numbers in README.

## Open questions
- Due date.
