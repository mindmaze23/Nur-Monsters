"use strict";

// What each AR monster does while it says its monologue (kids/act.js plays this).
// at: the sentence (index into AR_CUES, made by tools/ar/cues.py). after: seconds into that sentence.
// move: bow, hop, spin, shake (baked by tools/ar/rig.py), or breakup (fly apart into cubes and build back).
// fx: stars, sparkles, hearts, notes, bubbles, leaves, lava, dust, cubes. times / every: repeat it.
// The mouth opens with the voice by itself, for every monster whose rig has a mouth.
const AR_ACTS = {
  // Shpitz: draws a whole maze at night in one long line, and asks Nur to find the way out.
  "02": [
    { at: 0, move: "hop" },
    { at: 3, move: "spin", fx: "sparkles" },
    { at: 5, move: "bow" },
  ],
  // Lordi: draws a cat, "Oops!", rubs out the tail for a dragon's, then adds wings.
  "06": [
    { at: 1, move: "hop", fx: "sparkles" },
    { at: 4, move: "shake" },
    { at: 5, after: 1.5, fx: "sparkles" },
    { at: 6, after: 1.3, move: "spin", fx: "stars" },
    { at: 8, move: "hop" },
  ],
  // Tafron: patches torn pillows and gives them a big hug; offers Nur one.
  "08": [
    { at: 0, move: "hop" },
    { at: 3, after: 2.5, fx: "hearts" },
    { at: 5, move: "bow", fx: "hearts" },
  ],
  // Kotznik: every thorn of his crown is a string; loud rock songs, "tring, trang, trung!".
  "09": [
    { at: 0, move: "hop" },
    { at: 3, fx: "notes" },
    { at: 4, move: "shake", fx: "notes" },
    { at: 7, move: "shake" },
    { at: 7, fx: "notes", times: 3, every: 0.4 },
  ],
  // Nurik: "Psst...", the leader of all the monsters, with a secret map, off on a journey.
  "10": [
    { at: 0, fx: "sparkles" },
    { at: 3, move: "spin" },
    { at: 4, fx: "stars" },
    { at: 5, move: "bow" },
  ],
  // Shimshon: collects sunlight in his fur, "Bzzzz...", and glows at night.
  "11": [
    { at: 0, move: "hop", fx: "sparkles" },
    { at: 3, fx: "sparkles" },
    { at: 5, move: "shake", fx: "sparkles" },
    { at: 6, fx: "stars", times: 2, every: 0.5 },
    { at: 7, move: "bow" },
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
  // Yarul: welcomes Nur, covered in moss and leaves; a moss library for beetles; a drop of dew.
  "16": [
    { at: 0, move: "bow" },
    { at: 2, fx: "leaves" },
    { at: 4, fx: "leaves" },
    { at: 5, fx: "bubbles" },
  ],
  // Rav-Yad: a whole drum band in one monster, "Boom! Tak!".
  "19": [
    { at: 0, move: "shake", fx: "notes" },
    { at: 1, move: "hop" },
    { at: 3, fx: "notes", times: 2, every: 0.6 },
    { at: 5, move: "shake", fx: "notes", times: 3, every: 0.5 },
    { at: 6, move: "bow" },
  ],
  // Zardi: grows slowly, a tiny garden on his branches, moves a branch right... and left... towards the sun.
  "22": [
    { at: 4, fx: "leaves" },
    { at: 5, fx: "leaves" },
    { at: 6, after: 2.5, move: "shake" },
    { at: 7, move: "shake" },
    { at: 8, fx: "sparkles" },
    { at: 9, move: "bow" },
  ],
  // Tziutzit: stretches towards the sun every morning and sings back to the birds, "La, la, la!".
  "23": [
    { at: 0, fx: "notes" },
    { at: 1, move: "hop" },
    { at: 3, move: "spin", fx: "sparkles" },
    { at: 4, after: 1.5, fx: "notes", times: 3, every: 0.5 },
    { at: 5, move: "bow" },
  ],
  // Svachon: "Oy... wait...", always tangled, every knot a riddle, a new knitting pattern from each.
  "24": [
    { at: 0, move: "shake" },
    { at: 5, move: "spin" },
    { at: 6, fx: "sparkles" },
    { at: 7, fx: "stars" },
    { at: 8, move: "bow" },
  ],
  // Tzlali: hardly speaks; shadow puppets on the curtain: a cat... a boat... an elephant.
  "25": [
    { at: 0, fx: "dust" },
    { at: 5, fx: "dust" },
    { at: 6, move: "spin" },
    { at: 7, move: "shake" },
    { at: 8, move: "hop" },
    { at: 10, move: "bow" },
  ],
  // Keshton: a rainbow for every feeling, and all the colours together when everyone is happy.
  "26": [
    { at: 0, move: "hop", fx: "sparkles" },
    { at: 3, fx: "hearts" },
    { at: 5, move: "spin", fx: "stars" },
    { at: 6, move: "bow" },
  ],
  // Pasfas: swings like a garden swing, rolls fast in front of the mirror, and makes you dizzy.
  "28": [
    { at: 3, move: "shake" },
    { at: 4, move: "spin", fx: "sparkles" },
    { at: 6, move: "spin" },
  ],
  // Shriron: "Ho ho!", strong enough to lift a sofa, builds careful towers, and has a good heart.
  "29": [
    { at: 0, move: "hop" },
    { at: 3, move: "shake" },
    { at: 4, fx: "dust" },
    { at: 5, after: 4, fx: "stars" },
    { at: 6, fx: "hearts" },
    { at: 7, move: "bow" },
  ],
  // Kubik: "Beep, boop!", takes himself apart and builds again every day, and on "Boom!" really falls apart.
  "30": [
    { at: 0, move: "shake", fx: "sparkles" },
    { at: 4, move: "spin" },
    { at: 6, move: "breakup" },
    { at: 8, move: "bow" },
  ],
  // Nitzotz: "Surprise!", shakes his hair, "Puf, puf, puf!" gold stars, and a big bow.
  "32": [
    { at: 3, move: "hop", fx: "sparkles" },
    { at: 6, move: "shake" },
    { at: 6, after: 2.6, fx: "stars", times: 3, every: 0.45 },
    { at: 8, move: "bow" },
    { at: 9, fx: "sparkles" },
  ],
  // Givolon: never gets excited; sees over the rooftops and writes odd things in his notebook.
  "34": [
    { at: 5, fx: "sparkles" },
    { at: 6, fx: "stars" },
    { at: 9, move: "bow" },
  ],
  // Kochvosh: throws stars in the air and catches them, "Ham! Ham! Ham!".
  "35": [
    { at: 1, fx: "stars" },
    { at: 4, fx: "stars", times: 2, every: 0.7 },
    { at: 5, move: "hop", times: 3, every: 0.4 },
    { at: 9, move: "spin" },
  ],
  // Ponponit: hums "La, la, la", dreams of dancing, and bounces "Hop, hop, hop!".
  "36": [
    { at: 0, move: "spin", fx: "notes" },
    { at: 3, move: "spin", fx: "sparkles" },
    { at: 4, after: 3.6, move: "hop", times: 3, every: 0.55 },
    { at: 5, move: "bow" },
  ],
  // Elef-Ayin: "Wait, wait! Who's that?", suspicious at first, then friends; nothing escapes his eyes.
  "37": [
    { at: 0, move: "shake" },
    { at: 3, move: "hop", fx: "sparkles" },
    { at: 5, fx: "sparkles" },
    { at: 6, fx: "hearts" },
    { at: 8, move: "spin" },
  ],
  // Tamnuni: concentrating, not cross; rings little bells with his arms, "Ding, dong, ding".
  "39": [
    { at: 2, move: "shake" },
    { at: 7, after: 3.6, fx: "notes", times: 3, every: 0.55 },
    { at: 9, move: "bow" },
  ],
  // Raamon: "Quick, quick!", no patience, lava baths and glowing coals, but the fire is make-believe.
  "43": [
    { at: 0, move: "hop", fx: "lava" },
    { at: 1, move: "shake" },
    { at: 3, move: "shake" },
    { at: 5, fx: "lava", times: 2, every: 0.8 },
    { at: 6, fx: "hearts" },
    { at: 7, move: "bow" },
  ],
  // Selkotz: wary of new things but curious, tastes soil with a teaspoon, "Today's mud is yummy!".
  "45": [
    { at: 0, move: "shake" },
    { at: 5, move: "hop", fx: "sparkles" },
    { at: 6, fx: "dust" },
    { at: 8, move: "hop", fx: "hearts" },
    { at: 9, move: "bow" },
  ],
  // Kvarto: four heads play riddles every evening; one asks, one answers, one shouts, one laughs.
  "01": [
    { at: 0, move: "hop" },
    { at: 1, move: "shake" },
    { at: 3, after: 2, move: "spin", fx: "stars" },
    { at: 4, move: "bow" },
  ],
  // Teivon: "Shhh...", a little museum of lost things, opens the lid quietly; keeps secrets forever.
  "03": [
    { at: 1, move: "bow" },
    { at: 3, after: 1.5, fx: "sparkles" },
    { at: 4, move: "shake" },
    { at: 6, move: "hop", fx: "hearts" },
  ],
  // Kartusha: builds a new palace from every scrap of cardboard; a tower today, a ship tomorrow.
  "04": [
    { at: 0, move: "hop" },
    { at: 3, fx: "dust" },
    { at: 4, move: "spin", fx: "stars" },
    { at: 5, move: "bow" },
  ],
  // Mezigon: fills glasses with water at night and plays a whole song, "Ding! Dong!".
  "05": [
    { at: 0, move: "hop" },
    { at: 3, after: 1.5, fx: "bubbles" },
    { at: 4, move: "shake", fx: "notes" },
    { at: 6, fx: "notes", times: 3, every: 0.4 },
    { at: 7, move: "spin" },
    { at: 8, move: "bow" },
  ],
  // Briliant: turns slowly in the morning sun and scatters little rainbows; sparkles in the dark.
  "07": [
    { at: 1, move: "bow" },
    { at: 3, after: 1, move: "spin", fx: "sparkles" },
    { at: 5, fx: "stars" },
    { at: 6, move: "hop", fx: "sparkles" },
  ],
  // Rashrush: "Oh! You scared me!", everything startles him and he jumps and rustles.
  "12": [
    { at: 0, move: "hop" },
    { at: 1, move: "shake" },
    { at: 5, after: 1.5, move: "hop", fx: "dust" },
    { at: 7, move: "shake" },
  ],
  // Beigele: "Kuku!", a little one-eyed friend lives in the hole; hide and seek all day.
  "14": [
    { at: 0, move: "hop", fx: "sparkles" },
    { at: 2, move: "spin" },
    { at: 4, after: 2, move: "shake" },
    { at: 6, move: "hop", fx: "stars" },
  ],
  // Gezeron: leaves like an antenna, loves races under the ground and always comes first.
  "15": [
    { at: 0, move: "hop" },
    { at: 3, move: "shake", fx: "leaves" },
    { at: 4, after: 1.5, move: "spin", fx: "dust" },
    { at: 5, move: "hop" },
  ],
  // Levavon: "Tuk, tuk...", collects heartbeats from hugs and makes a lullaby of them.
  "17": [
    { at: 0, fx: "hearts" },
    { at: 2, move: "bow" },
    { at: 4, fx: "hearts", times: 3, every: 0.5 },
    { at: 5, after: 1, fx: "notes" },
    { at: 6, move: "hop", fx: "hearts" },
  ],
  // Rivoni: "Mmm...", invents cream decorations and spins at the mirror; smells like cake.
  "18": [
    { at: 0, fx: "sparkles" },
    { at: 2, move: "hop" },
    { at: 4, after: 2.5, move: "spin", fx: "stars" },
    { at: 5, fx: "hearts" },
    { at: 6, move: "bow" },
  ],
  // Ananon: "Uuu...", floats above the wardrobe, forgets where it flies, sculpts itself into shapes.
  "20": [
    { at: 0, move: "shake" },
    { at: 3, fx: "bubbles" },
    { at: 5, move: "hop" },
    { at: 6, after: 1, move: "spin", fx: "sparkles" },
    { at: 7, move: "bow" },
  ],
  // Gilufon: carves triangles, circles and stars in wood and sorts the chips by shape.
  "21": [
    { at: 0, move: "bow" },
    { at: 3, move: "shake", fx: "dust" },
    { at: 3, after: 2, fx: "stars" },
    { at: 5, move: "hop" },
  ],
  // Zachlil: one eye, two feelers and lots and lots of legs; builds obstacle courses in the cracks.
  "27": [
    { at: 0, move: "hop" },
    { at: 2, move: "shake" },
    { at: 4, after: 1.5, move: "spin", fx: "dust" },
    { at: 5, move: "hop", fx: "stars" },
  ],
  // Kochavi: a yellow star on the bath's edge; leaves stars on the steamy window.
  "31": [
    { at: 0, move: "hop" },
    { at: 2, fx: "bubbles" },
    { at: 3, move: "spin", fx: "stars" },
    { at: 4, fx: "sparkles" },
    { at: 5, move: "bow" },
  ],
  // Tatspitan: "Shhh...", a row of eyes, each sees something else; a whole detective story.
  "33": [
    { at: 1, move: "bow" },
    { at: 3, move: "shake" },
    { at: 4, move: "spin", fx: "sparkles" },
    { at: 6, move: "hop" },
  ],
  // Piksel: here one moment, gone the next; flies apart through a purple maze and back together.
  "38": [
    { at: 0, move: "hop", fx: "sparkles" },
    { at: 3, move: "breakup" },
    { at: 5, after: 1.5, move: "breakup", fx: "cubes" },
    { at: 6, move: "spin" },
  ],
  // Shluk: "Shluk, shluk!", leaves blue tracks everywhere and paints waves and whirls.
  "40": [
    { at: 0, move: "hop", fx: "bubbles" },
    { at: 3, move: "shake" },
    { at: 4, after: 2, move: "spin", fx: "bubbles" },
    { at: 6, move: "hop" },
    { at: 7, move: "bow" },
  ],
  // Karchon: "Brrr...", calm and cool, sculpts ice crystals in the freezer; bring a sweater!
  "41": [
    { at: 0, move: "shake" },
    { at: 2, move: "bow" },
    { at: 5, after: 2, fx: "sparkles" },
    { at: 6, move: "spin", fx: "stars" },
    { at: 7, move: "shake" },
  ],
  // Ptilon: stands at the fan when nobody looks, and all its strings draw shapes in the air.
  "42": [
    { at: 0, move: "bow" },
    { at: 2, move: "shake" },
    { at: 4, after: 2, move: "spin", fx: "sparkles" },
    { at: 6, move: "hop" },
  ],
  // Migdaloni: knits itself new stripes, very tall so careful not to fall; don't forget to brush!
  "44": [
    { at: 0, move: "hop" },
    { at: 3, move: "spin", fx: "sparkles" },
    { at: 3, after: 2.5, move: "shake" },
    { at: 4, move: "bow", fx: "bubbles" },
  ],
  // Garbonit: lives in the sock drawer, dances ballet at night: a leg up to the ceiling, a twirl on tiptoe.
  "46": [
    { at: 0, move: "hop", fx: "stars" },
    { at: 3, after: 1.5, move: "spin", fx: "notes" },
    { at: 4, after: 1.8, move: "hop" },
    { at: 4, after: 3.6, move: "spin", fx: "sparkles" },
    { at: 5, move: "bow" },
    { at: 6, move: "hop", fx: "hearts" },
  ],
};
