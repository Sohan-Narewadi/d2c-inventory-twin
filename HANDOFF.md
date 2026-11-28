# HANDOFF — read this first

**Status:** control room redesign built on `feat/control-room`, awaiting review and merge.
**Last updated:** 2026-11-29
**Owner feedback:** wanted the landing page in the dashboard style, like a brand-analytics product. Rebuilt; awaiting reaction. The dark draft is at commit f6a693e.

## Current state
Light landing page is the home screen, then a light sage dashboard with sidebar and restyled working screens.
`node --test`: 19 pass. Landing checked in headless Chrome (desktop, 390px, reduced motion): no console errors.
The Playwright test window throttles to 1 fps on any repaint, so use headless Chrome for animation checks.
Not verified: other browsers, a real phone, printing, screen reader.

## Next actions
1. Review the pull request and merge when happy.
2. Fill in team names and roll numbers in README.

## Open questions
- Due date.
