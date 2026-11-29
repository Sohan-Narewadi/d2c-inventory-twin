# Control room redesign

Status: approved, with one addition: the look must be cutting edge and good to look at (bold dark-first style,
smooth number and shape animation, glowing cycle, product illustrations), still readable and with no new libraries.

## Intent

Make the twin fun and easy for an entry-level finance person. Within a minute they should be able to answer, for a
fictional sneaker and apparel brand:

1. How much stock do we have?
2. How much money is stuck in inventory?
3. How much profit are we actually making?
4. Will we have enough cash to run the business?

It is also the graded FCA IA2 project, so the required working must stay visible on request.

## Approaches

| | Idea | Trade-off |
|---|---|---|
| **A. Control room (chosen)** | One screen, month slider and play button, four answers and a cycle that move together | Quick and demo-friendly; teaches less step by step |
| B. Guided story | One chapter per question | Easiest for beginners; slow to demo |
| C. Owner game | Player makes monthly decisions | Most fun; needs new logic and distracts from the accounting |

## The new home screen ("Control room", replaces Dashboard)

Top to bottom:

1. **Controls:** month slider (Apr–Mar), Play/Pause, and the existing plan toggle (Buy monthly / Festive bulk buy).
2. **Cash verdict**, one sentence for the selected month:
   - green: no overdraft;
   - amber: borrowing, within the limit;
   - red: needs more than the bank allows.
3. **Four answer cards**, each a big number, one plain sentence, and a "Show the working" link:

| Question | Big number (selected month) | Also shown | Links to |
|---|---|---|---|
| Stock | closing units | a shelf per product, with a drawn shoe, tee, hoodie or joggers that fills and empties | Order flow |
| Money in stock | closing stock value | money customers still owe; money we still owe suppliers | Order flow |
| Profit | net profit, April to this month | this month's profit or loss; full-year total; "profit is not cash" | Cash and ratios |
| Cash | closing cash | overdraft against the limit, as a gauge | Cash and ratios |

4. **The cycle:** a ring drawn in SVG: Cash → Stock → Sale → Money collected → Cash.
   - Arc lengths follow stock days and debtor days. A second inner arc shows the days suppliers fund us. The gap is the CCC.
   - Rupee amounts at each stop change with the month. Day counts are **full-year** figures (textbook method) and are
     labelled so, because the engine has no monthly day counts.
   - Clicking a stop explains it in two sentences.
   - Caution: on these figures the bulk plan has a slightly *shorter* year-end CCC (13.2 vs 14.4 days) despite the cash
     crunch. The ring says this plainly and points to the cash verdict.
5. **Year strip:** a small cash and overdraft chart with the selected month marked. Clicking a month selects it.

## The working screens

- Same screens and figures. New visual style: larger type, product colours, rounded cards.
- Navigation becomes: Control room, then a "Show the working" group (Order flow, Landed cost, Cash and ratios,
  Festive twin, Textbook checks), then Inputs.
- **Cash and ratios** is the heaviest screen, so it is reorganised:
  - ratios first, as gauges with a plain-English reading;
  - then collapsible sections, each titled as a question with a one-line explanation:
    cash budget ("When does money come and go?"), journal ("What happened?"), ledger ("What happened to each account?"),
    trial balance ("Do the books balance?"), P&L ("Did we make money?"), balance sheet ("What do we own and owe?").
- Order flow, Landed cost and Festive twin each gain a one-line plain-English takeaway at the top.

## Build

- Plain HTML, CSS and JavaScript. No new libraries, no build step. Still works offline and from disk.
- `js/engine.js` and `js/data.js` do not change.
- New `js/room.js` holds the control room. Its month figures come from one pure function, `monthView(result, month)`,
  tested with `node --test`. `js/app.js` loses the old dashboard and calls the new screen.
- Month slider is a native range input. Animation is off when the system asks for reduced motion. The ring and shelves
  have text equivalents. Light and dark themes, and phone width, both work.
- The Dashboard's integrity checks stay on Textbook checks (already there).
- README updated for the new screen names.

## Done means

- The four questions are answered on the first screen, for any month, in both plans.
- Dragging the slider or pressing Play moves cards, shelves, ring and chart together.
- Switching to Festive bulk buy turns the cash verdict red (overdraft above the ₹30 L limit).
- Existing 12 tests pass, plus tests that `monthView` matches the engine's figures.
- Checked in a real browser: desktop and phone width, light and dark, no console errors.

## Not doing

Game mode, guided story, new accounting logic, new inputs, a framework or animation library.

## Would count as failure

Pretty but wrong numbers; working that an examiner can no longer find; jargon on the first screen with no plain meaning.

## Delivery

Work on a branch and open a pull request. Merging to `main` is your call, since it likely updates the live site.

## Left to the builder

Colours, illustrations, wording of the one-line explanations, animation timing.
