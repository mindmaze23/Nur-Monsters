"use strict";

// When each sentence of an AR monologue starts, in seconds (tools/ar/cues.py).
// media/ar/acts.js times a monster's moves by the index of a sentence here.
const AR_CUES = {
  "13": [0.17, 0.6, 1.15, 4.85, 9.03, 10.13, 13.1, 13.25, 18.14],
  "30": [0.0, 0.6, 1.05, 6.14, 7.29, 13.26, 16.53, 16.68, 18.6],
  "32": [0.0, 1.08, 2.14, 2.88, 3.33, 4.12, 8.19, 12.31, 13.78, 14.81],
  "35": [0.0, 1.16, 2.22, 6.55, 8.14, 10.93, 11.16, 11.51, 12.52, 13.9],
  "36": [0.0, 0.93, 1.68, 6.66, 8.67, 14.17]
};
