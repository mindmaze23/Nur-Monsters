"use strict";

// Hebrew print letters as pencil strokes, for the writing notebook (kids/notebook.js).
// Each letter sits in a box w wide: y 0 is the top line, 100 the baseline, lamed reaches up to -35 and the final
// letters (and kuf) down to 160. Strokes are listed in the order a child draws them, each one in the direction the
// pencil moves. Letters are laid out right to left; the coordinates inside a letter are ordinary (x grows rightward).
const LETTER_STROKES = {
  "א": { w: 86, d: ["M14 6 L80 96", "M77 6 L75 30 Q73 50 55 58", "M36 38 Q18 46 16 66 L12 96"] },   // traced from Arial
  "ב": { w: 84, d: ["M10 6 H60 Q70 6 70 16 V94", "M84 96 H6"] },
  "ג": { w: 55, d: ["M12 6 H30 Q40 6 40 16 V96", "M40 62 L16 96"] },
  "ד": { w: 80, d: ["M6 6 H76", "M62 6 V96"] },
  "ה": { w: 80, d: ["M8 6 H62 Q72 6 72 16 V96", "M18 42 V96"] },
  "ו": { w: 26, d: ["M6 6 H14 Q19 6 19 16 V96"] },
  "ז": { w: 46, d: ["M6 6 H40", "M23 6 V96"] },
  "ח": { w: 80, d: ["M10 96 V16 Q10 6 20 6 H62 Q72 6 72 16 V96"] },
  "ט": { w: 80, d: ["M12 10 V78 Q12 96 30 96 H56 Q72 96 72 78 V22 Q72 6 56 12 Q44 18 44 34"] },
  "י": { w: 26, d: ["M6 6 H14 Q19 6 19 16 V42"] },
  "כ": { w: 76, d: ["M8 6 H50 Q68 6 68 26 V76 Q68 96 50 96 H8"] },
  "ך": { w: 70, d: ["M8 6 H50 Q62 6 62 18 V160"] },
  "ל": { w: 70, d: ["M12 -32 V0 Q12 8 20 8 H54 Q66 8 64 24 L56 80 Q52 96 36 96"] },
  "מ": { w: 88, d: ["M9 6 L20 36 L12 96", "M23 30 Q34 10 56 10 Q82 10 82 40 V94 H42"] },   // traced from Arial
  "ם": { w: 76, d: ["M8 6 H62 Q70 6 70 14 V96 H8 V6"] },
  "נ": { w: 50, d: ["M8 6 H30 Q40 6 40 16 V96 H6"] },
  "ן": { w: 26, d: ["M6 6 H14 Q19 6 19 16 V160"] },
  "ס": { w: 76, d: ["M8 6 H62 Q70 6 70 14 V60 Q70 96 38 96 Q8 96 8 60 V6"] },
  "ע": { w: 76, d: ["M10 6 L44 86", "M68 6 L44 86 Q30 98 6 96"] },
  "פ": { w: 76, d: ["M8 6 H50 Q68 6 68 26 V76 Q68 96 50 96 H8", "M8 6 V36 H30"] },
  "ף": { w: 70, d: ["M8 6 H50 Q62 6 62 18 V160", "M8 6 V36 H28"] },
  "צ": { w: 76, d: ["M10 6 L66 92 Q68 96 62 96 H6", "M66 6 Q66 34 40 48"] },
  "ץ": { w: 70, d: ["M10 6 Q30 26 38 46 V160", "M62 6 Q62 40 38 46"] },
  "ק": { w: 76, d: ["M8 6 H58 Q68 6 68 16 V64", "M16 36 V160"] },
  "ר": { w: 76, d: ["M8 6 H52 Q68 6 68 22 V96"] },
  "ש": { w: 86, d: ["M78 6 V70 Q78 96 54 96 H32 Q8 96 8 70 V6", "M48 6 Q46 60 30 94"] },
  "ת": { w: 90, d: ["M14 96 V16 Q14 6 24 6 H70 Q80 6 80 16 V96", "M14 96 H0"] },
  "-": { w: 30, d: ["M24 52 H6"], quiet: true },
  "־": { w: 30, d: ["M24 52 H6"], quiet: true },
};
// What each letter is called, shown under it as it is written.
const LETTER_NAMES = {
  "א": "אלף", "ב": "בית", "ג": "גימל", "ד": "דלת", "ה": "הא", "ו": "וו", "ז": "זין", "ח": "חית", "ט": "טית",
  "י": "יוד", "כ": "כף", "ך": "כף סופית", "ל": "למד", "מ": "מם", "ם": "מם סופית", "נ": "נון", "ן": "נון סופית",
  "ס": "סמך", "ע": "עין", "פ": "פא", "ף": "פא סופית", "צ": "צדי", "ץ": "צדי סופית", "ק": "קוף", "ר": "ריש",
  "ש": "שין", "ת": "תו",
};
