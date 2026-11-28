# HANDOFF — read this first

**Status:** control room redesign built on `feat/control-room`, awaiting review and merge.
**Last updated:** 2026-11-29
**Owner feedback:** the landing page is a draft to keep; it should later feel more like a finance and brand-analysis product.

## Current state
Landing page (draft) is the home screen, then a light sage dashboard with sidebar and restyled working screens.
`node --test`: 19 pass. Landing checked in headless Chrome (desktop, 390px, reduced motion): no console errors.
The Playwright test window throttles to 1 fps on any repaint, so use headless Chrome for animation checks.
Not verified: other browsers, a real phone, printing, screen reader.

## Next actions
1. Review the pull request and merge when happy.
2. Fill in team names and roll numbers in README.

## Open questions
- Due date.
