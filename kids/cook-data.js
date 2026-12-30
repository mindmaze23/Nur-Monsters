"use strict";
/* Rivoni's kitchen (cook.html): the recipes. Each one lists what stands on the shelves (its ingredients and a couple of
   things that do not belong, so there is something to choose), the steps Rivoni leads, and the recipe card printed at
   the end (cook-card.html), written for the grown-up who cooks it for real with the child.
   Lines are cut from Rivoni's recordings (media/cook/NAME-NN.mp3, tools/cook/cut.py).
   Step kinds: add (drag an item to a place, `count` times), stir (circle on the bowl), pour / move (drag one place to
   another; `serve` turns the place it lands on into the finished dish), wait (watch it cook), flip (flick the pan
   upwards), cut (knife back and forth on the board, the pieces hop into the bowl), roll (rolling pin on the tray),
   drop (tap the tray to put balls of dough on it), oven (carry the tray into the oven), bake (watch the oven),
   blend (hold the blender, or the coffee machine with `fill` naming the cup it fills, down),
   place (carry a thing to a spot on another: the cup under the machine's spout). A stir `at` the juicer squeezes the orange. `icon` is what the speech bubble shows, when not the item or the place. */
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
  {
    id: "fruitsalad", name: "סלט פירות", dish: "d_fruitsalad", ready: true, intro: "fruitsalad-00",
    shelf: [
      { k: "banana", x: 20, y: 34.8, h: 9 }, { k: "strawberry", x: 30, y: 34.8, h: 9 }, { k: "apple", x: 40, y: 34.8, h: 9 },
      { k: "honey", x: 52, y: 34.8, h: 10 }, { k: "sauce", x: 76, y: 34.8, h: 11 },
      { k: "olives", x: 26, y: 46.7, h: 8 }, { k: "milk", x: 42, y: 46.7, h: 11 },
    ],
    tools: ["board", "bowl", "plate"], at: { board: { x: 25, y: 73, h: 13 }, bowl: { x: 50, y: 73, h: 19 }, plate: { x: 75, y: 73, h: 12 } },
    steps: [
      { say: "fruitsalad-01", do: "add", item: "banana", to: "board" },
      { say: "fruitsalad-02", do: "cut", at: "board", into: "bowl", slices: "banana_slices", icon: "knife" },
      { say: "fruitsalad-03", do: "add", item: "strawberry", to: "board" },
      { say: "fruitsalad-02", do: "cut", at: "board", into: "bowl", slices: "strawberry_halves", icon: "knife" },
      { say: "fruitsalad-04", do: "add", item: "apple", to: "board" },
      { say: "fruitsalad-02", do: "cut", at: "board", into: "bowl", slices: "apple_chunks", icon: "knife" },
      { say: "fruitsalad-05", do: "add", item: "honey", to: "bowl", specks: "#f2b632" },
      { say: "fruitsalad-06", do: "stir", at: "bowl", turns: 2 },
      { say: "fruitsalad-07", do: "move", from: "bowl", to: "plate", serve: true },
    ],
    card: {
      title: "סלט הפירות של ריבוני",
      serves: "ל־4 ילדים",
      ingredients: [
        ["banana", "בננה"], ["strawberry", "כוס תותים"], ["apple", "תפוח"], ["orange", "תפוז (אם רוצים)"], ["honey", "כף דבש"],
      ],
      steps: [
        "שוטפים היטב את כל הפירות.",
        "קולפים את הבננה ואת התפוז.",
        "חותכים את הבננה לפרוסות. ילדים יכולים לחתוך עם סכין פלסטיק.",
        "מבוגר חותך את התותים ואת התפוח לחתיכות קטנות.",
        "שמים הכול בקערה ומוסיפים כף דבש.",
        "מערבבים בעדינות ומגישים קר. בתיאבון!",
      ],
    },
  },
  {
    id: "cookies", name: "עוגיות שוקולד צ׳יפס", dish: "d_cookies", ready: true, intro: "cookies-00",
    shelf: [
      { k: "butter", x: 20, y: 34.8, h: 7 }, { k: "sugar", x: 31, y: 34.8, h: 12 }, { k: "flour", x: 43, y: 34.8, h: 13 },
      { k: "chips", x: 56, y: 34.8, h: 12 }, { k: "olives", x: 76, y: 34.8, h: 8 },
      { k: "egg", x: 24, y: 46.7, h: 8.5 }, { k: "sauce", x: 38, y: 46.7, h: 11 }, { k: "banana", x: 52, y: 46.7, h: 8 },
    ],
    tools: ["bowl", "tray", "plate"], at: { bowl: { x: 34, y: 73, h: 19 }, tray: { x: 56, y: 73, h: 11 }, plate: { x: 76, y: 73, h: 12 } },
    steps: [
      { say: "cookies-01", do: "add", item: "butter", to: "bowl", blob: "#fbe27a" },
      { say: "cookies-02", do: "add", item: "sugar", to: "bowl", blob: "#ffffff" },
      { say: "cookies-03", do: "add", item: "egg", to: "bowl", blob: "#f7c843", sfx: "click" },
      { say: "cookies-04", do: "add", item: "flour", to: "bowl", blob: "#f3ecdf" },
      { say: "cookies-05", do: "stir", at: "bowl", turns: 3, batter: "#e8c58a" },
      { say: "cookies-06", do: "add", item: "chips", to: "bowl", specks: "#4a2a14" },
      { say: "cookies-07", do: "drop", at: "tray", from: "bowl", count: 3, ball: "cookie_dough", icon: "cookie_dough" },
      { say: "cookies-08", do: "oven", from: "tray" },
      { say: "cookies-09", do: "bake", at: "tray", ms: 4000, icon: "mitt" },
      { say: "cookies-10", do: "move", from: "tray", to: "plate", serve: true },
    ],
    card: {
      title: "עוגיות השוקולד צ׳יפס של ריבוני",
      serves: "כ־20 עוגיות",
      ingredients: [
        ["butter", "100 גרם חמאה רכה"], ["sugar", "חצי כוס סוכר"], ["egg", "ביצה אחת"], ["flour", "כוס וחצי קמח"],
        [null, "כפית אבקת אפייה"], ["chips", "חצי כוס שוקולד צ׳יפס"],
      ],
      steps: [
        "מבוגר מחמם תנור ל־180 מעלות ומרפד תבנית בנייר אפייה.",
        "מערבבים בקערה את החמאה והסוכר.",
        "מוסיפים את הביצה ומערבבים.",
        "מוסיפים קמח ואבקת אפייה, ומערבבים לבצק.",
        "מוסיפים את השוקולד צ׳יפס.",
        "מגלגלים כדורים קטנים ומניחים על התבנית, רחוק אחד מהשני.",
        "אופים 10 עד 12 דקות. מבוגר מוציא מהתנור, ומחכים שיתקררו. בתיאבון!",
      ],
    },
  },
  {
    id: "pizza", name: "פיצה", dish: "d_pizza", ready: true, intro: "pizza-00",
    shelf: [
      { k: "dough", x: 21, y: 34.8, h: 10 }, { k: "sauce", x: 33, y: 34.8, h: 13 }, { k: "cheese", x: 46, y: 34.8, h: 10 },
      { k: "olives", x: 59, y: 34.8, h: 9 },
      { k: "banana", x: 24, y: 46.7, h: 8 }, { k: "strawberry", x: 36, y: 46.7, h: 8 }, { k: "honey", x: 48, y: 46.7, h: 10 },
    ],
    tools: ["tray", "plate"], at: { tray: { x: 40, y: 73, h: 16 }, plate: { x: 72, y: 73, h: 13 } },
    steps: [
      { say: "pizza-01", do: "add", item: "dough", to: "tray", food: "dough" },
      { say: "pizza-02", do: "roll", at: "tray", base: "pizza_base", icon: "pin" },
      { say: "pizza-03", do: "add", item: "sauce", to: "tray", layer: "sauce", sfx: "splash" },
      { say: "pizza-04", do: "add", item: "cheese", to: "tray", layer: "cheese" },
      { say: "pizza-05", do: "add", item: "olives", to: "tray", layer: "olives" },
      { say: "pizza-06", do: "oven", from: "tray" },
      { say: "pizza-07", do: "bake", at: "tray", ms: 4000, swap: "d_pizza", icon: "mitt" },
      { say: "pizza-08", do: "move", from: "tray", to: "plate", serve: true },
    ],
    card: {
      title: "הפיצה של ריבוני",
      serves: "פיצה משפחתית אחת",
      ingredients: [
        ["dough", "בצק פיצה מוכן"], ["sauce", "חצי כוס רוטב עגבניות"], ["cheese", "כוס וחצי גבינה צהובה מגוררת"],
        ["olives", "זיתים"], [null, "קצת שמן זית לתבנית"],
      ],
      steps: [
        "מבוגר מחמם תנור ל־220 מעלות.",
        "מרדדים את הבצק לעיגול ומניחים אותו על תבנית משומנת.",
        "מורחים רוטב עגבניות בכף, עד קרוב לשוליים.",
        "מפזרים הרבה גבינה.",
        "מקשטים בזיתים.",
        "אופים 10 עד 12 דקות, עד שהגבינה מבעבעת. מבוגר מוציא מהתנור ופורס. בתיאבון!",
      ],
    },
  },
  {
    id: "shake", name: "שייק בננה", dish: "d_shake", ready: true, intro: "shake-00", dishH: 22, decoH: 46,
    shelf: [
      { k: "banana", x: 22, y: 34.8, h: 9 }, { k: "strawberry", x: 33, y: 34.8, h: 9 }, { k: "milk", x: 45, y: 34.8, h: 13 },
      { k: "honey", x: 57, y: 34.8, h: 10 },
      { k: "olives", x: 26, y: 46.7, h: 8 }, { k: "cheese", x: 40, y: 46.7, h: 9 }, { k: "egg", x: 54, y: 46.7, h: 8.5 },
    ],
    tools: ["blender", "glass"], at: { blender: { x: 40, y: 73, h: 26 }, glass: { x: 63, y: 73, h: 15 } },
    steps: [
      { say: "shake-01", do: "add", item: "banana", to: "blender", blob: "#fbe38a" },
      { say: "shake-02", do: "add", item: "strawberry", to: "blender", blob: "#ef5b6b" },
      { say: "shake-03", do: "add", item: "milk", to: "blender", blob: "#fffdf6", sfx: "splash" },
      { say: "shake-04", do: "add", item: "honey", to: "blender", blob: "#f2b632" },
      { say: "shake-05", do: "blend", at: "blender", ms: 2500, color: "#f8d7b4" },
      { say: "shake-06", do: "pour", from: "blender", to: "glass", serve: true },
    ],
    card: {
      title: "שייק הבננה של ריבוני",
      serves: "2 כוסות",
      ingredients: [
        ["banana", "בננה בשלה"], ["strawberry", "4 תותים"], ["milk", "כוס חלב קר"], ["honey", "כפית דבש"],
        [null, "קוביות קרח (אם רוצים)"],
      ],
      steps: [
        "קולפים את הבננה ושוברים אותה לחתיכות.",
        "שוטפים את התותים ומורידים את העלים.",
        "שמים הכול בבלנדר, עם החלב והדבש.",
        "מבוגר מפעיל את הבלנדר, עד שהשייק חלק.",
        "מוזגים לכוסות ושותים מיד. בתיאבון!",
      ],
    },
  },
  {
    id: "coffee", name: "קפה לאבא ולאמא", dish: "d_coffee", ready: true, intro: "coffee-00", dishH: 12, decoH: 34,
    shelf: [
      { k: "coffee", x: 21, y: 34.8, h: 12 }, { k: "water", x: 33, y: 34.8, h: 12 }, { k: "foam", x: 45, y: 34.8, h: 11 },
      { k: "cucumber", x: 58, y: 34.8, h: 6 }, { k: "tomato", x: 74, y: 34.8, h: 8 },
      { k: "sugar", x: 23, y: 46.7, h: 11 }, { k: "olives", x: 53, y: 46.7, h: 8 },
    ],
    tools: ["machine", "cup", "plate"], at: { machine: { x: 38, y: 73, h: 28 }, cup: { x: 58, y: 73, h: 8 }, plate: { x: 75, y: 73, h: 12 } },
    steps: [
      { say: "coffee-01", do: "add", item: "coffee", to: "machine" },
      { say: "coffee-02", do: "add", item: "water", to: "machine", sfx: "splash" },
      { say: "coffee-03", do: "place", from: "cup", to: "machine", spot: { x: 36.3, y: 66.3 } },
      { say: "coffee-04", do: "blend", at: "machine", fill: "cup", ms: 2200, color: "#6b3a1e", hint: "left:37%;top:15%;width:26%;aspect-ratio:1" },
      { say: "coffee-05", do: "add", item: "foam", to: "cup", foam: "radial-gradient(ellipse at 50% 45%, #fff3e0 0 28%, #d9b58a 52%, #8a5530 78%)" },
      { say: "coffee-06", do: "add", item: "sugar", to: "cup", specks: "#ffffff" },
      { say: "coffee-07", do: "move", from: "cup", to: "plate" },
    ],
    card: {
      title: "הקפה של ריבוני לאבא ולאמא",
      serves: "כוס אספרסו אחת, ושוקו חם לילדים",
      ingredients: [
        ["coffee", "כף קפה טחון לאספרסו"], ["water", "מים קרים למכונה"], ["foam", "קצת חלב לקצף"], ["sugar", "כפית סוכר (אם רוצים)"],
        ["cocoa", "לילדים: כוס חלב חם וכפית קקאו"],
      ],
      steps: [
        "מבוגר ממלא מים במכונת האספרסו ומדליק אותה.",
        "שמים כף קפה טחון בידית ולוחצים קצת.",
        "מעמידים כוס קטנה מתחת לברז ולוחצים על הכפתור. המכונה חמה: רק מבוגר!",
        "מקציפים קצת חלב ושופכים מעל הקפה.",
        "מוסיפים סוכר אם רוצים, ומגישים לאבא ולאמא.",
        "ולילדים: חלב חם עם כפית קקאו, ומערבבים. בתיאבון!",
      ],
    },
  },
  {
    id: "muffins", name: "מאפינס אוכמניות", dish: "d_muffins", ready: true, intro: "muffins-00", dishH: 15,
    shelf: [
      { k: "flour", x: 20, y: 34.8, h: 14 }, { k: "sugar", x: 32, y: 34.8, h: 12 }, { k: "milk", x: 44, y: 34.8, h: 13 },
      { k: "blueberry", x: 56, y: 34.8, h: 7 }, { k: "salt", x: 76, y: 34.8, h: 9 },
      { k: "egg", x: 24, y: 46.7, h: 8.5 }, { k: "tomato", x: 38, y: 46.7, h: 8 }, { k: "pepper", x: 52, y: 46.7, h: 9 },
    ],
    tools: ["bowl", "tray", "plate"], at: { bowl: { x: 34, y: 73, h: 19 }, tray: { x: 56, y: 73, h: 11 }, plate: { x: 76, y: 73, h: 12 } },
    steps: [
      { say: "muffins-01", do: "add", item: "flour", to: "bowl", blob: "#f3ecdf" },
      { say: "muffins-02", do: "add", item: "sugar", to: "bowl", blob: "#ffffff" },
      { say: "muffins-03", do: "add", item: "egg", to: "bowl", blob: "#f7c843", sfx: "click" },
      { say: "muffins-04", do: "add", item: "milk", to: "bowl", blob: "#fffdf6", sfx: "splash" },
      { say: "muffins-05", do: "stir", at: "bowl", turns: 3, batter: "#f3dfae" },
      { say: "muffins-06", do: "add", item: "blueberry", to: "bowl", specks: "#4b4f9e" },
      { say: "muffins-07", do: "drop", at: "tray", from: "bowl", count: 3, ball: "muffin_cup", ballW: 30, icon: "muffin_cup" },
      { say: "muffins-08", do: "oven", from: "tray" },
      { say: "muffins-09", do: "bake", at: "tray", ms: 4000, ballSwap: "muffin", icon: "mitt" },
      { say: "muffins-10", do: "move", from: "tray", to: "plate", serve: true },
    ],
    card: {
      title: "מאפינס האוכמניות של ריבוני",
      serves: "12 מאפינס",
      ingredients: [
        ["flour", "2 כוסות קמח"], ["sugar", "חצי כוס סוכר"], ["egg", "2 ביצים"], ["milk", "כוס חלב"],
        ["oil", "חצי כוס שמן"], [null, "2 כפיות אבקת אפייה"], ["blueberry", "כוס אוכמניות"],
      ],
      steps: [
        "מבוגר מחמם תנור ל־180 מעלות, ומניחים מנז׳טים בתבנית מאפינס.",
        "מערבבים בקערה קמח, סוכר ואבקת אפייה.",
        "מוסיפים ביצים, חלב ושמן, ומערבבים רק עד שהכול מתחבר.",
        "מוסיפים אוכמניות ומערבבים בעדינות.",
        "ממלאים כל מנז׳ט עד שלושה רבעים.",
        "אופים 20 עד 25 דקות, עד שקיסם יוצא נקי. מבוגר מוציא מהתנור. בתיאבון!",
      ],
    },
  },
  {
    id: "breakfast", name: "ארוחת בוקר", dish: "d_breakfast", ready: true, intro: "breakfast-00", dishH: 15, decoH: 42,
    shelf: [
      { k: "cucumber", x: 21, y: 34.8, h: 6 }, { k: "tomato", x: 32, y: 34.8, h: 9 }, { k: "orange", x: 43, y: 34.8, h: 9 },
      { k: "egg", x: 54, y: 34.8, h: 8.5 }, { k: "chips", x: 76, y: 34.8, h: 12 },
      { k: "banana", x: 24, y: 46.7, h: 8 }, { k: "choco", x: 38, y: 46.7, h: 7 }, { k: "lemon", x: 52, y: 46.7, h: 8 },
    ],
    tools: ["board", "bowl", "juicer", "glass", "pan", "plate"],
    at: { board: { x: 19, y: 73, h: 11 }, bowl: { x: 32, y: 73, h: 15 }, juicer: { x: 45, y: 73, h: 9 }, glass: { x: 55.5, y: 73, h: 12 },
      pan: { x: 66.5, y: 72.5, h: 12 }, plate: { x: 79, y: 73, h: 11 } },
    steps: [
      { say: "breakfast-01", do: "add", item: "cucumber", to: "board" },
      { say: "fruitsalad-02", do: "cut", at: "board", into: "bowl", slices: "cucumber_slices", icon: "knife" },
      { say: "breakfast-02", do: "add", item: "tomato", to: "board" },
      { say: "fruitsalad-02", do: "cut", at: "board", into: "bowl", slices: "tomato_chunks", icon: "knife" },
      { say: "breakfast-03", do: "add", item: "orange", to: "juicer", food: "orange_half" },
      { say: "breakfast-04", do: "stir", at: "juicer", turns: 2, batter: "#ffa22e", whisk: false, icon: "orange_half" },
      { say: "breakfast-05", do: "pour", from: "juicer", to: "glass", color: "#ffa22e" },
      { say: "breakfast-06", do: "add", item: "egg", to: "pan", food: "egg_fried", sfx: "click" },
      { say: "breakfast-07", do: "wait", at: "pan", ms: 3200 },
      { say: "breakfast-08", do: "move", from: "pan", to: "plate", serve: true },
    ],
    card: {
      title: "ארוחת הבוקר של ריבוני",
      serves: "ארוחת בוקר לאחד",
      ingredients: [
        ["cucumber", "מלפפון"], ["tomato", "עגבנייה"], ["oil", "כפית שמן זית וקורט מלח"], ["orange", "2 תפוזים"],
        ["egg", "ביצה"], ["butter", "קצת חמאה למחבת"], [null, "פרוסת לחם"],
      ],
      steps: [
        "שוטפים את המלפפון והעגבנייה. ילדים חותכים עם סכין פלסטיק, מבוגר עוזר.",
        "שמים בקערה, ומוסיפים שמן זית וקורט מלח.",
        "מבוגר חוצה את התפוזים. סוחטים כל חצי על המסחטה ומסובבים.",
        "שופכים את המיץ לכוס.",
        "מבוגר מחמם מחבת עם קצת חמאה ושובר לתוכה ביצה.",
        "מחכים שהלבן יתקשה, בערך שלוש דקות, ומעבירים לצלחת עם הסלט ופרוסת לחם. בתיאבון!",
      ],
    },
  },
  {
    id: "cake", name: "עוגת שוקולד", dish: "d_cake", ready: true, intro: "cake-00", dishH: 16,
    shelf: [
      { k: "flour", x: 20, y: 34.8, h: 14 }, { k: "sugar", x: 32, y: 34.8, h: 12 }, { k: "cocoa", x: 44, y: 34.8, h: 11 },
      { k: "milk", x: 56, y: 34.8, h: 13 }, { k: "cucumber", x: 76, y: 34.8, h: 6 },
      { k: "egg", x: 24, y: 46.7, h: 8.5 }, { k: "salt", x: 38, y: 46.7, h: 9 }, { k: "lemon", x: 52, y: 46.7, h: 8 },
    ],
    tools: ["bowl", "tin", "plate"], at: { bowl: { x: 34, y: 73, h: 19 }, tin: { x: 56, y: 73, h: 11 }, plate: { x: 76, y: 73, h: 12 } },
    steps: [
      { say: "muffins-01", do: "add", item: "flour", to: "bowl", blob: "#f3ecdf" },
      { say: "muffins-02", do: "add", item: "sugar", to: "bowl", blob: "#ffffff" },
      { say: "cake-01", do: "add", item: "cocoa", to: "bowl", blob: "#6b3b22" },
      { say: "muffins-03", do: "add", item: "egg", to: "bowl", blob: "#f7c843", sfx: "click" },
      { say: "muffins-04", do: "add", item: "milk", to: "bowl", blob: "#fffdf6", sfx: "splash" },
      { say: "cake-02", do: "stir", at: "bowl", turns: 3, batter: "#5a2e1a" },
      { say: "cake-03", do: "pour", from: "bowl", to: "tin", food: "cake_batter" },
      { say: "muffins-08", do: "oven", from: "tin" },
      { say: "cake-04", do: "bake", at: "tin", ms: 4500, swap: "cake_top", icon: "mitt" },
      { say: "muffins-10", do: "move", from: "tin", to: "plate", serve: true },
    ],
    card: {
      title: "עוגת השוקולד של ריבוני",
      serves: "עוגה עגולה אחת",
      ingredients: [
        ["flour", "כוס וחצי קמח"], ["sugar", "כוס סוכר"], ["cocoa", "חצי כוס קקאו"], ["egg", "2 ביצים"],
        ["milk", "כוס חלב"], ["oil", "חצי כוס שמן"], [null, "2 כפיות אבקת אפייה"], ["choco", "לציפוי: 100 גרם שוקולד וחצי כוס שמנת"],
      ],
      steps: [
        "מבוגר מחמם תנור ל־180 מעלות ומשמן תבנית עגולה.",
        "מערבבים בקערה קמח, סוכר, קקאו ואבקת אפייה.",
        "מוסיפים ביצים, חלב ושמן, ומערבבים עד שהבלילה חלקה.",
        "שופכים לתבנית.",
        "אופים 30 עד 35 דקות, עד שקיסם יוצא כמעט נקי. מבוגר מוציא מהתנור.",
        "כשהעוגה מתקררת, ממיסים שוקולד עם שמנת ושופכים מעל. בתיאבון!",
      ],
    },
  },
];
// Where the tools stand on the worktop (bottom middle, % of the kitchen picture) and how tall they are.
// A recipe can move them with its own `at`.
const TOOLS = {
  bowl: { x: 36, y: 73, h: 19 }, pan: { x: 57, y: 72.5, h: 14 }, plate: { x: 76, y: 73, h: 12 },
  board: { x: 25, y: 73, h: 13 }, tray: { x: 56, y: 73, h: 11 }, blender: { x: 40, y: 73, h: 26 }, glass: { x: 63, y: 73, h: 15 },
  machine: { x: 38, y: 73, h: 32 }, cup: { x: 58, y: 73, h: 7 }, juicer: { x: 45, y: 73, h: 9 }, tin: { x: 56, y: 73, h: 11 },
};
// The oven drawn in the kitchen picture, bottom left (bottom middle, width and height, %).
const OVEN = { x: 9.65, y: 96.5, w: 13.5, h: 21.8 };
const DECORATIONS = ["cream", "strawberry", "blueberry", "cherry", "sprinkles", "heart", "star", "mint", "banana_slices", "choco"];
