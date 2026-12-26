# Gizron's race: a kart race in the tunnels (design)

Approved in chat on 26.12.2026.

## Idea
From Gizron's story (monster 15): he loves races under the ground, between the garden beds; he digs fast, goes
round roots and always comes first; his leaves are an antenna that always knows where the sun is; after the race he
drinks a lot of water. The race starts in the vegetable drawer of the fridge and goes down into the tunnels. The
finish line is a small pool of water. Gizron's leaves are the compass in the corner of the screen.

Nur or Emil drives against three monsters: Gizron always (it is his race) and two that suit the track.

## Tracks: 4 themes x 3 levels = 12 layouts
| Track | Look | With Gizron |
| --- | --- | --- |
| Carrot bed | orange earth tunnels between carrot roots | Salkots (45), Zachlil (27) |
| Fig roots | thick twisting roots | Zardi (22), Yarul (16) |
| Ant tunnels | narrow galleries, many turns | Gilufon (21), Rashrush (12) |
| Watering pipe | puddles, drips, a green pipe | Shluk (40), Kochavi (31) |

Closed loops, three laps, about two minutes a race.

## Levels
- Easy: the kart drives itself, the child only steers; wide tunnels, slow monsters.
- Medium: gas and brake, sharper bends, roots on the floor.
- Hard: narrow tunnels, forks, fast monsters.

## In the race
- Gentle bonuses: water drops (a boost forward), sun beams from above that show a shortcut, carrots to collect.
- No shooting and no hitting: a kart that bumps a root or a wall only slows down; karts push each other aside softly.
- Places 1 to 3 win a medal, kept on Gizron's page in the book. Every level and track is open from the start.
- Keys: arrows or WASD; on a tablet, buttons on the screen.

## Build
- `race.html` + `kids/race.js` + `kids/race.css`, three.js like the house game (same import map).
- Tunnels, karts and bonuses are built in code in the Nuri style: no credits.
- The brothers are the same drawn sprites as in the house game; monsters are the light models in `media/ar/lod`
  (they all have the clips idle, talk, bow, hop, spin, shake).
- The racing works along the track: each racer has a distance along the loop, a side offset and a speed. Bends push
  outwards with the speed, so steering matters even on easy; walls clamp and slow.
- Ways in: a button in the living room, the vegetable drawer in the house game, Gizron's page in the book.

## Stages
1. One working track: the carrot bed on easy. Kart, driving, three opponents, laps, finish.
2. The levels, bonuses, all 12 layouts and a menu (level, track, Nur or Emil).
3. Sounds, voices (optional, about 10 recordings, up to 150 credits, only with a cap from the user), medals in the
   book, every way in.

## Noted for later (not part of the race)
- Print a coloured picture after colouring (a black and white printer prints it in greys).
- Delete saved pictures after they were made ("my pictures").
