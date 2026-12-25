# Ten-minute field test

You need the phone, a door, a table, a tape measure and one A4 sheet. Every accuracy figure so far comes from
made-up hands in a simulation. This is the first real check.

**Rule:** count first, write the app's numbers down, and only then use the tape. Do not press "Use a tape" until the end,
because the app learns from it.

## 1. Set up (2 minutes)

Start a stopwatch as you open the app for the first time. Stop it when you see your first length: ____ seconds.
Then go to Settings, Your hand, Set it, and follow the paper steps.

## 2. Count (5 minutes)

Start a new count each time. Use the "And a bit?" buttons for the leftover.

| | What to count | App says | Range | Tape | Inside the range? |
|---|---|---|---|---|---|
| 1 | Table, long side | | | | |
| 2 | Table, long side again | | | | |
| 3 | Table, short side | | | | |
| 4 | Table, short side again | | | | |
| 5 | Table, floor to top | | | | |
| 6 | Doorway width, along the floor | | | | |
| 7 | Doorway width again, along the floor | | | | |
| 8 | Door leaf width, on the upright door | | | | |
| 9 | Doorway height, up the frame | | | | |
| 10 | Doorway height again | | | | |

## 3. Ask it (3 minutes)

Save the doorway from rows 6 and 9 as a place. In "Will it fit?" enter the table's tape sizes, open the door and read
the advice. Could two people really do that? If the table is easy to move, try it.

## What it means

| You see | It means |
|---|---|
| 8 or more of 10 inside the range | Good. That is what the app promises. |
| 7 or fewer inside | **Worry.** The ranges are too narrow for real hands. Widen `SETTING` in `src/engine/hand.ts`. |
| Rows 8 to 10 all too long by more than 5%, the table fine | **Worry.** Your hand opens less on upright things than I allowed for. |
| Two counts of one length differ by a whole span | Did the app warn you when you pressed "Count again"? It should. |
| It says "Fits" and the table does not go through | **Stop.** This is the one mistake that costs people money. Send me the sizes. |
| More than 60 seconds to the first length | The start is too slow for a stranger. |

One person is a start, not proof. Four more people, one with small hands, would tell far more than another
simulation.
