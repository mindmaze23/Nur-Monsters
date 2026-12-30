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

## Built in stages 2 and 3 (30.12.2026)
- A menu on race.html: Nur or Emil, the level (one to three carrots) and the four tracks as drawn cards with their
  rivals and a row of medals (one per level). Tapping a track starts the race; the world is rebuilt in place, so the
  sound opened by the first tap keeps working. race.html?t=fig&l=hard&k=nur starts a race straight away.
- Levels: easy (auto gas, width 8), medium (gas on up/W, brake on down/S, width 7, sharper bends, 6 roots across the
  floor that halve the speed and bump the kart), hard (width 5.6, sharper still, 8 roots, 2 forks round an island; the
  sunny side of a fork is 20% quicker and Gizron always takes it; the shady side has a row of carrots). On a touch
  screen easy shows left/right at the two sides; medium and hard put steering on the left and gas/brake on the right.
- Bonuses: water drops (1.6 s of 40% more speed, a spray behind the kart), sun beams on the inside of bends (a gentle
  push), rows of five carrots counted on the screen and on the end card. Taken ones come back on the next lap.
- Tracks: the carrot bed (hanging carrots, roots, mushrooms), the fig roots (thick roots arching over the tunnel, figs,
  fireflies), the ant tunnels (lower, many turns, ants walking on the walls, seeds, glowing eggs), the watering pipe
  (green pipe with joint ridges, puddles, falling drops; the floor bump is a fold of the hose).
- Sounds made in code (no files): countdown beeps, a go tone, the engine by speed, a whoosh for a drop, a chime for
  carrots and for sun, thuds for walls and roots; the existing fanfare at the finish. All respect the shared mute.
- Medals: best place per track and level in nur-kids.race (medals["fig-hard"] = 1..3), shown in the menu and on
  Gizron's page in the book (book.js raceMedals) next to a button into the race.
- Ways in: the carrot tunnel in the living room, Gizron's book page, and in the house game a button "למרוץ של גזרון"
  for ten seconds after Gizron has talked (he lives in the vegetable drawer, where the race starts).
- Checks: every one of the 12 layouts was run to the finish with ?auto (the player's kart drives itself): races take
  90-120 s; a perfect self-driving kart wins every one, by 7-11 s on easy, 4-9 s on medium and under 1.5 s on hard.

## Voice lines to record
Spoken lines are played from media/race/NAME.mp3 once NAME is added to the VOICES set at the top of kids/race.js;
until then they are skipped. Gizron's lines in Gizron's own voice, the rest in Shira's (main narrator).

| Name | Voice | When | Text |
| --- | --- | --- | --- |
| g-ready | Gizron | countdown starts | מוכנים? צאו! |
| g-lap | Gizron | a new lap | עוד הקפה! קדימה! |
| g-last | Gizron | the last lap | הקפה אחרונה! |
| g-drop | Gizron | the child takes a water drop | טיפת מים! זינוק! |
| g-sun | Gizron | the child drives through sunlight | קרן שמש! העלים שלי יודעים איפה השמש! |
| g-win | Gizron | Gizron finishes first | הגעתי ראשון! |
| g-kidwin | Gizron | the child wins | ניצחת אותי! כל הכבוד! |
| g-thirsty | Gizron | the child finishes second to fourth | איזה מרוץ! עכשיו אני צמא! |
| s-menu | Shira | the menu opens | בוחרים מי נוהג, כמה קשה, ובאיזה מסלול נוסעים. |
| s-easy | Shira | easy is chosen | בקל הקארט נוסע לבד. מסובבים עם החיצים, ימינה ושמאלה. |
| s-gas | Shira | medium or hard is chosen | החץ למעלה נוסע, החץ למטה עוצר, וימינה ושמאלה מסובבים. |
| s-carrot | Shira | a track is tapped | ערוגת הגזר! |
| s-fig | Shira | a track is tapped | שורשי התאנה! |
| s-ant | Shira | a track is tapped | מנהרות הנמלים! |
| s-pipe | Shira | a track is tapped | צינור ההשקיה! |
| s-medal | Shira | a new or better medal | קיבלת מדליה! היא מחכה בספר המפלצות, בדף של גזרון. |

## Noted for later (not part of the race)
- Print a coloured picture after colouring (a black and white printer prints it in greys).
- Delete saved pictures after they were made ("my pictures").
