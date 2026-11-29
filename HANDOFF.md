# HANDOFF — read this first

**Status:** released. Live at https://d2c-inventory-twin.vercel.app (and on GitHub Pages from `main`).
**Last updated:** 2026-11-29

## Current state
Light sage design: landing page, dashboard, question-card screens, what-if sliders.
Checked before release: `node --test` 24 pass; headless Chrome from disk and on the live Vercel site (every screen in both
plans, broken inputs and recovery, phone width, no console errors).
Not verified: other browsers, a real phone, printing, screen reader. No independent code review.

## Deploying
Vercel project `d2c-inventory-twin` (team rad117s-projects) is not connected to GitHub (no access to the repo owner's
account), so pushes do not redeploy it. Run `vercel deploy --prod` from an up-to-date `main`. GitHub Pages updates by itself.

## Decisions already made
- Course labels are off the screen at the owner's request; the README keeps the syllabus mapping.
- Textbook-method debtor days rise when sales shift to prepaid (fixed opening balance), so the what-if panel shows rupees owed.

## Next actions
1. Fill in roll numbers in README.
