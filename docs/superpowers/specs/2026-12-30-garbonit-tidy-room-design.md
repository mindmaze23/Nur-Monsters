# Garbonit's messy room (tidy.html) — 30.12.2026

A 2D finding-and-folding game with Garbonit (monster 46), approved by the user on 30.12.2026 ("תתחיל במשחק של גרבונית").

## The game
- The kids' room in a mess (kids/assets/tidy/room.webp, a new Nuri-style picture). Ten garments are hidden in each round,
  chosen at random from 22 hiding places; each one is half behind something (the bean bag, the toy box, the curtain,
  a drawer, the wardrobe door...). The thing in front is a copy of the room picture cut to its shape and laid over the
  garment. Two hiding places go in the same round only if neither one's cover falls over the other's garment.
- Nine kinds of clothes (kids/assets/tidy/*.webp): T-shirt, sweater, pajama shirt, trousers, dress, shorts, skirt, socks,
  scarf. The tenth garment repeats a kind in another colour (hue-rotate).
- Tapping a garment opens the folding table. Garbonit names it, says what to fold, and a pink arrow shows which way. The
  child folds by dragging along the arrow; past 40% the fold completes, otherwise it springs back. Two or three folds a
  garment (sleeves to the middle, then in half; or in half side to side, then up). Each fold is two copies of what the
  garment looks like so far: the part that stays and the flap, turned 180° in 3D around the fold line.
- A folded garment lands on the shelf (ten places at the top). After 22 s without a find, or a tap on Garbonit, she gives
  a hint and one garment twinkles. No clock and nothing to lose. When all ten are folded, Garbonit's ballet clip plays
  (media/video/70.mp4). Rounds tidied are kept in localStorage nur-kids.tidy.
- Ways in: a pair of socks in the kids' room on the house map (index.html#/room/kids), and a button on Garbonit's page in
  the book.

## Garbonit's lines (media/tidy/NAME.mp3, her own Kolbo voice)
intro, one per kind of garment (tshirt, sweater, trousers, shorts, dress, skirt, socks, scarf, pajama), hint, end,
drag, sleeve, sleeve2, halfup, halfside, sock, again, praise1–3. Recorded in two takes, cut with tools/cook/cut.py.

## Checks
`tidy.html?go` starts at once, `?all` puts a garment in every hiding place, `?debug` outlines them, `?mute` is silent;
`window.__tidy.find(i)` and `__tidy.fold()` play without a mouse.

## Cost
13 (room) + 11 (clothes sheet) + 45 (two recordings) = 69 credits, of the 120 approved.
