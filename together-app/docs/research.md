# Why İkilim

Written on 24 December 2026 from web searches, including App Store and Google Play pages that they returned. The stores themselves could not be searched directly.

## What is crowded

Two-player collections on one phone (2 Player Games: The Challenge, CoPlay, Duoo, Two Seater, DuoPlay and many more) mostly offer air hockey, tic-tac-toe and other known games in a split screen. Couple apps lean on question cards. Party apps lean on charades and trivia. Games where partners know different things (Keep Talking and Nobody Explodes, Tick Tock, The Past Within) usually need two devices, a printed manual, or hiding the screen.

## The gap

One flat phone that shows two people two different things at the same moment, with nothing to fold, pass or hide.

Closest things found:

| What | How it hides information | How İkilim differs |
|---|---|---|
| Peekaboard | Fold an iPhone Duo's half towards you, or hold an eye button and pass the phone | Works on any flat phone, both look at once |
| Keep Talking and Nobody Explodes | One player keeps the screen, the others keep a manual | Both look at the same screen |
| Tilt-to-read generators, anamorphic photo apps | One stretched message, same for everyone | Two crossed pictures, one for each seat, as a game |
| Lumisight Table (research) | Special table that shows each side its own picture | No special hardware |

I found no app or game that uses two crossed, stretched pictures to give two seats different information. That is not proof that none exists. One result, US patent 11,235,228 ("Board game apparatus and method of playing the same"), could not be opened from here and should be read before a commercial launch.

## Ideas that lost

| Idea | Why not |
|---|---|
| Whispering a rhythm round the table by vibration | Phones differ too much, and browsers on iPhone cannot vibrate |
| Everyone holds a corner of the phone and tilts a marble | Dropped phones, and close to existing marble games |
| Siblings each draw a childhood home, then overlay them | Lovely once, little reason to return |
| Fair division of chores or belongings | Useful, but a calculator rather than something done together |
| Exquisite corpse by link | Done well already |

## Why this one won

- It is one sentence to explain and strange enough to make people at the next table ask.
- One person brings it and everyone else needs nothing: no install, no account, no connection.
- Boards are made by code and checked by code, so there is no content to keep up.
- Naming odd shapes to each other is known to make pairs build their own shared words. The app keeps those words.

## What was tested

Real screens from the app were bent to the view from each seat (a 71 mm wide phone, eyes 33 cm away, 17° above the table) and given to separate AI readers who knew only their own seat.

- Medium: both seats read all six Match tiles well enough to find the answer, and every knot in Thread.
- Hard, where both pictures share a colour: red described all eight Match motifs correctly, but blue could make out only a few, because the repeats got in each other's way. Hard now shows fewer repeats, and a fresh reader in blue's seat then described all eight recognisably, though rating most of them 3 to 5 out of 5 for difficulty.
- Secret note: both readers wrote down their own message without a mistake.
- From straight above, a patient reader could still work out the answer by comparing shapes piece by piece, on Medium and on Hard. Match now closes its board after ten seconds (eight on Hard) and a tap opens it again. Leaning in reads a tile at once, comparing from above takes far longer, so it no longer pays. It is still not a secret from someone determined to cheat.
- Trail: one reader in blue's seat described its pictures in a few words each. Another in red's seat, given only those words, found the right tile at all five steps.
- Colour blindness: the red and blue were run through simulations of the three common kinds. They stay far apart in all of them (colour difference 89 or more). The light board was run through them too: every pair of its colours that has to be told apart stays 69 or more apart.
- First minute: two readers who knew nothing, one in English and one in Turkish, went through the opening screens and explained them back. Both got the seats, the leaning and the talking right. What they stumbled over was rewritten: when to lean, which edge, who draws, what repeated pictures mean, and Turkish lines that read stiffly.
- Two weeks of daily sets were generated and judged. The old number game, Count, turned into reading numbers aloud by the third day, so Trail replaced it. The smallest Thread board always had the same way through; now ways are drawn from every possible one, and each player's own knots leave at least three that look open. Each weekday has its own mix.
- Reflections, worked out from how glass reflects and simulated on real screens. At the angle people lean to (12 to 23°), glass mirrors 14 to 33% of whatever stands opposite. In a room by day the pictures on the dark board keep a contrast of about 1.8, on the light board about 3.4. Under a window it is 1.1 against 1.5, so neither board is comfortable there, and a lamp wipes out about two tiles for one player. So the board is light whenever the app is light, the guide and the pause screen say to keep the window or lamp behind one of the players, and the pause screen can change the board in mid-game.
- Sizes: the smallest detail was worked out for a 5 inch phone, a 6.1 and a 6.8 inch one, and a foldable closed and open, for eyes 75 to 450 mm above the table. It never drops below 3 minutes of arc, and good eyes can make out 1. On the open foldable the far row looks a fifth flatter than the near one and still reads well.
- Stuck pairs: every mode now has help on the pause screen (hide some wrong tiles, or draw half of the way), and the way there shows itself after a minute or three snags. A knot someone has hit stays marked, so every mistake gets a pair further. Two fingers on two different tiles are answered with a nudge to talk.
- The Android build was played on an emulator with real two-finger touches: guide, a whole daily set, naming, sharing, Back, restart and unfolding in mid-game. No crash. Unfolding first left pictures cut off, because Android kept the old pixel density; every screen is now redrawn when it changes.
- The iPhone build was made on GitHub and opened on iPhone 17 and iPad mini simulators, in English and Turkish. The first pages of the guide work there. They showed the leaning picture sliding under the camera cut-out, which is fixed. A whole game has not been played on iPhone yet.
- Android keeps touches that start on its own swipe bar at the bottom. Hiding the bar did not free them, so the red edge sits above it.

Not tested: real people on a real phone. The numbers on reflections come from a simulation, not from a lamp. The reading check at the end of the guide is there to catch what it missed.

## Sources

- [Peekaboard](https://applestan.com/peekaboard/)
- [Emajon Game Room on iPhone Duo](https://www.ithinkdiff.com/emajon-game-room-two-player-games-iphone-duo/)
- [Asymmetric co-op puzzle games](https://escapegaming.io/articles/asymmetric-co-op-puzzle-games)
- [Co-op games on one phone](https://raimzy.com/guides/best-co-op-games-to-play-together-on-one-phone)
- [Tilt to read, with stretch and angle table](https://www.freewebtools.com/tilt-to-read/)
- [Lumisight Table](https://www.researchgate.net/publication/234777104_Lumisight_table_interactive_view-dependent_display-table_surrounded_by_multiple_users)
- [Ad hoc conceptual pacts](https://arxiv.org/html/2509.05566), on pairs inventing shared names for shapes
- [Kilim motifs](https://en.wikipedia.org/wiki/Kilim_motifs), for the names and meanings in the app
