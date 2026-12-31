# Names, spoken results and records (2026-12-29)

Asked for by the user:
1. In hide and seek every monster shouts its name when it is caught.
2. The narrator reads the result out in all the games.
3. A table of records in hide and seek for Nur and for Emil; the player is chosen when the game starts.

## Built
- `hide.html`: the player is picked first; best three rounds for each brother (`localStorage` `nur-kids.hide`, `top`).
  The record from before there were players stays in `best` and is shown under the table. Records live on the device.
- `kids/narrator.js`: `Narrator.say(...)` plays `media/results/NAME.mp3`; a missing recording is skipped.
  Used in hide and seek, the race, the kitchen, the house game (all found) and "who is it".
- The shouts: `media/hide/NN.mp3`.

## Before publishing: the recordings
`python3 tools/results/script.py --all` prints every line. 75 narrator lines (Shira) and 46 shouts (each monster's own
voice). They cost Kolbo credits, so they need a cap from the user. Do not merge to `main` without them.

## State (2026-12-31)
The player choice and the table of records are merged into the current site code. So are the shouts: they needed no new
recordings, `tools/hide/names.py` cuts each name out of the monster's writing-notebook recording. The narrator's results are
still on the branch `nur-scores-and-names` (`kids/narrator.js`, `media/results`, `tools/results`, and the calls in
the other games). In `kids/hide.js` it is switched off by `VOICES`: turn it on, and load `kids/narrator.js` in
`hide.html`, once every recording exists.
