# Two new games: hide and seek in the yard, Rivoni's kitchen (2026-12-27)

Approved by the user on 2026-12-27, with a Kolbo cap of 350 credits for the whole of this work.

## The living room, redrawn
- `kids/assets/living.webp` was redrawn from the old picture (same style and furniture) with four doors and a carrot
  tunnel: pink = party, blue = flashlight game, green = stories, **orange = Rivoni's kitchen (`cook.html`)**,
  tunnel = Gizron's race (`race.html`). The orange door opens `cook.html`.

## A. Hide and seek in the yard (`hide.html`, `kids/hide.js`, `kids/hide.css`)
- A new, wide, sunny backyard (`kids/assets/hide/yard.webp`) with hiding places: the tree, bushes, the porch rail,
  the fence, the window, the bin, the flower pots, the wheelbarrow, the shed (side and window), the sandbox,
  the doghouse (roof and door) and the stone wall.
- Monsters (any of the collection, never the same one twice in a short while) peek out; a tap catches one: sparkles,
  its name on a tag, a trick, and back into hiding. One left alone hides again. **No losing, ever.**
- A round lasts 80 s (the sun crosses a bar). The pace rises: 1 → 4 monsters at once, peeks from 3.3 s to 1.5 s.
- The audience: a cat on the fence, two birds on the washing line, a snail on the wall and a hedgehog. They cheer
  each catch and throw a party (confetti, fanfare) at the end. Nur and Emil stand in front, seen from behind.
- End: 1–3 stars (always at least one), the count and the best score (`localStorage` `nur-kids.hide`).
- Ways in: a bush-with-eyes button in the gate's corner, and a spot over the bicycle in the gate picture.
- Monsters react with a trick and sounds only. A short spoken line for each of the 46 monsters (~460 credits)
  is an option for later.

## B. Rivoni's kitchen (`cook.html`, `kids/cook.js`, `kids/cook-data.js`, `cook-card.html`)
- 2D worktop in the Nuri style: bowl, pan, oven, a shelf of ingredients; Rivoni beside it, in his own voice.
- Pick a recipe from a picture cookbook; each step is spoken by Rivoni with a small picture. Drag ingredients into
  the bowl (counting practice), and a gesture for each action (stir in circles, tap to crack, swipe to cut, flick to
  flip, press the oven and wait).
- A mistake: the ingredient bounces back, Rivoni corrects kindly ("אופס, עוד לא! קודם צריך…"), the right one twinkles.
- The end: decorate the dish (Rivoni loves decorations), Rivoni tastes and dances, and a printable recipe card
  (dish picture, ingredients, steps) to cook it for real with the parents. Made recipes sit on a "my recipes" shelf.
- Five real recipes: pancakes, fruit salad, chocolate-chip cookies, pizza, banana shake.
- Rivoni's lines: one recording per recipe, cut automatically at the pauses.
- Order: pancakes end to end first, then the other four.

### Built so far
- Kitchen picture `kids/assets/cook/kitchen.webp`; 45 ingredient, tool, dish and topping pictures in `kids/assets/cook/`
  (cut from five sticker sheets).
- Rivoni's lines: `media/cook/common.mp3` (13 lines shared by every recipe) and `media/cook/pancakes.mp3` (11),
  cut by `tools/cook/cut.py` into `media/cook/NAME-NN.mp3`. Each new recipe needs one recording of its own.
- Pancakes, end to end. The other four show in the cookbook as "בקרוב".
