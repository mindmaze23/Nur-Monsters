"use strict";

// What each AR monster does while it says its monologue (kids/act.js plays this).
// at: the sentence (index into AR_CUES, made by tools/ar/cues.py). after: seconds into that sentence.
// move: bow, hop, spin, shake (baked by tools/ar/rig.py), or breakup (fly apart into cubes and build back).
// fx: stars, sparkles, hearts, notes, bubbles, leaves, lava, dust, cubes. times / every: repeat it.
// A monster that is not listed here just talks.
const AR_ACTS = {
  // Nitzotz: "Surprise!", shakes his hair, "Puf, puf, puf!" gold stars, and a big bow.
  "32": [
    { at: 3, move: "hop", fx: "sparkles" },
    { at: 6, move: "shake" },
    { at: 6, after: 2.6, fx: "stars", times: 3, every: 0.45 },
    { at: 8, move: "bow" },
    { at: 9, fx: "sparkles" },
  ],
  // Kochvosh: throws stars in the air and catches them, "Ham! Ham! Ham!".
  "35": [
    { at: 1, fx: "stars" },
    { at: 4, fx: "stars", times: 2, every: 0.7 },
    { at: 5, move: "hop", times: 3, every: 0.4 },
    { at: 9, move: "spin" },
  ],
  // Kubik: "Beep, boop!", takes himself apart and builds again every day, and on "Boom!" really falls apart.
  "30": [
    { at: 0, move: "shake", fx: "sparkles" },
    { at: 4, move: "spin" },
    { at: 6, move: "breakup" },
    { at: 8, move: "bow" },
  ],
  // Ponponit: hums "La, la, la", dreams of dancing, and bounces "Hop, hop, hop!".
  "36": [
    { at: 0, move: "spin", fx: "notes" },
    { at: 3, move: "spin", fx: "sparkles" },
    { at: 4, after: 3.6, move: "hop", times: 3, every: 0.55 },
    { at: 5, move: "bow" },
  ],
  // Gaashon: "Boom!" and lava, erupts when he gets cross, sweet inside, bakes sparkly lava figurines.
  "13": [
    { at: 0, move: "shake", fx: "lava" },
    { at: 1, move: "hop" },
    { at: 3, after: 2.4, move: "shake", fx: "lava" },
    { at: 4, fx: "hearts" },
    { at: 7, after: 2.5, fx: "sparkles" },
    { at: 8, move: "bow" },
  ],
};
