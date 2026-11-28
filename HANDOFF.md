# HANDOFF — read this first

**Status:** control room redesign built on `feat/control-room`, awaiting review and merge.
**Last updated:** 2026-11-29

## Current state
Landing page (scroll story and order game) is the home screen, then the control room and restyled working screens.
`node --test`: 18 pass. Landing checked in headless Chrome (desktop, 390px, reduced motion): no console errors.
The Playwright test window throttles to 1 fps on any repaint, so use headless Chrome for animation checks.
Not verified: other browsers, a real phone, printing, screen reader.

## Next actions
1. Review the pull request and merge when happy.
2. Fill in team names and roll numbers in README.

## Open questions
- Due date.
