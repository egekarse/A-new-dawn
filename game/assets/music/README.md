# The music

`tune.mp3` is "Tıkır Tıkır", which came with the game's new look. It is the file as it came: 57.6 seconds, 24 bars at 100 beats a minute, A major, -21 LUFS. Its last note has died away before the end, so it goes round without a seam, also on phones that leave a short gap there.

`opening.mp3` is the same piece with a breath before its first bar and the wood of the letters in it. `tools/sounds.py` writes it to the times in `src/ui/intro.ts`. The game plays it with the opening and for the first round, then `tune.mp3`.

Still to be written here before the game goes to a store: who or what made it, and under which terms.

To swap the piece, replace `tune.mp3` and run `tools/sounds.py`, where the places of its first note and its beat are written down. How loud the game plays it is `LOUD` in `src/music.ts`, and the notes of the game are tuned to it by `UP` in `tools/sounds.py`.
