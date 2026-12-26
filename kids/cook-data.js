"use strict";
/* Rivoni's kitchen (cook.html): the recipes. Each one lists what stands on the shelves (its ingredients and a couple of
   things that do not belong, so there is something to choose), the steps Rivoni leads, and the recipe card printed at
   the end (cook-card.html), written for the grown-up who cooks it for real with the child.
   Lines are cut from Rivoni's recordings (media/cook/NAME-NN.mp3, tools/cook/cut.py).
   Step kinds: add (drag an item to a place, `count` times), stir (circle on the bowl), pour / move (drag one place to
   another), wait (watch it cook), flip (flick the pan upwards). */
const COMMON = { hello: "common-00", oops: "common-01", good: ["common-02", "common-03", "common-04"],
  count: ["common-05", "common-06", "common-07"], decorate: "common-08", yum: "common-09", card: "common-10",
  printAsk: "common-11", almost: "common-12" };

const RECIPES = [
  {
    id: "pancakes", name: "פנקייק", dish: "d_pancakes", ready: true, intro: "pancakes-00",
    shelf: [
      { k: "flour", x: 21, y: 34.8, h: 14 }, { k: "milk", x: 33, y: 34.8, h: 13 }, { k: "sugar", x: 45, y: 34.8, h: 12 },
      { k: "olives", x: 74, y: 34.8, h: 8 },
      { k: "egg", x: 23, y: 46.7, h: 8.5 }, { k: "egg", x: 30, y: 46.7, h: 8.5 }, { k: "banana", x: 52, y: 46.7, h: 8 },
    ],
    tools: ["bowl", "pan", "plate"],
    steps: [
      { say: "pancakes-01", do: "add", item: "flour", to: "bowl", blob: "#f3ecdf" },
      { say: "pancakes-02", do: "add", item: "egg", count: 2, to: "bowl", blob: "#f7c843", sfx: "click" },
      { say: "pancakes-03", do: "add", item: "milk", to: "bowl", blob: "#fffdf6", sfx: "splash" },
      { say: "pancakes-04", do: "add", item: "sugar", to: "bowl", blob: "#ffffff" },
      { say: "pancakes-05", do: "stir", at: "bowl", turns: 3, batter: "#f1d79c" },
      { say: "pancakes-06", do: "pour", from: "bowl", to: "pan", food: "pancake" },
      { say: "pancakes-07", do: "wait", at: "pan", ms: 3600 },
      { say: "pancakes-08", do: "flip", at: "pan" },
      { say: "pancakes-09", do: "wait", at: "pan", ms: 2600 },
      { say: "pancakes-10", do: "move", from: "pan", to: "plate" },
    ],
    card: {
      title: "הפנקייק של ריבוני",
      serves: "כ־8 פנקייקים",
      ingredients: [
        ["flour", "כוס קמח"], ["egg", "2 ביצים"], ["milk", "כוס חלב"], ["sugar", "כף סוכר"],
        [null, "כפית אבקת אפייה"], ["butter", "קצת חמאה למחבת"],
      ],
      steps: [
        "שמים בקערה את הקמח, הביצים, החלב, הסוכר ואבקת האפייה.",
        "מערבבים עד שאין גושים.",
        "מבוגר מחמם מחבת עם קצת חמאה, על אש בינונית.",
        "שופכים למחבת מצקת של בלילה.",
        "כשמופיעות בועות, הופכים.",
        "עוד דקה, ומעבירים לצלחת.",
        "מקשטים בפירות, בדבש או בסירופ. בתיאבון!",
      ],
    },
  },
  { id: "fruitsalad", name: "סלט פירות", dish: "d_fruitsalad", ready: false },
  { id: "cookies", name: "עוגיות שוקולד צ׳יפס", dish: "d_cookies", ready: false },
  { id: "pizza", name: "פיצה", dish: "d_pizza", ready: false },
  { id: "shake", name: "שייק בננה", dish: "d_shake", ready: false },
];
// Where the tools stand on the worktop (bottom middle, % of the kitchen picture) and how tall they are.
const TOOLS = {
  bowl: { x: 36, y: 73, h: 19 }, pan: { x: 57, y: 72.5, h: 14 }, plate: { x: 76, y: 73, h: 12 },
};
const DECORATIONS = ["cream", "strawberry", "blueberry", "cherry", "sprinkles", "heart", "star", "mint", "banana_slices"];
