# Bedtime story (סיפור לפני השינה)

Every evening a monster tells something small that happened to it today and says good night to the kid who is going to
sleep. Each time a story is played, the next one is written and recorded, by a different random monster.

## The parts

- **The pouf corner** in the living room (`index.html`, in front of the bookshelf, `kids/assets/bedtime/poufs.webp`) opens
  `bedtime.html`.
- **`bedtime.html` + `kids/bedtime.js` + `kids/bedtime.css`**: a night sky, the poufs, tonight's monster, and two buttons,
  Nur and Emil. Tapping a kid plays the story, then that kid's good night, and marks the story played. The next visit brings
  the next story; a played story goes down to **the cellar** (מרתף הסיפורים), where it can be heard again without using
  anything up. `?mute` is a test run: silent, and it never marks a story played.
- **Supabase**, project "Emil Games" (`ztlucxhbzboyopytpfnq`), table `public.nur_bedtime`: one row a story. The site reads
  it with the publishable key (read-only by RLS) and marks a story played only through `public.nur_bedtime_play(p_id, p_kid)`.
  Columns: `monster_id`, `story` (the text, in plain Hebrew), `audio_url` (the Kolbo recording), `body_end`, `nur_start`,
  `nur_end`, `emil_start`, `emil_end` (seconds), `credits`, `status` (`ready` | `played`), `created_at`, `played_at`,
  `played_by`.
- **The scheduled task `nur-bedtime-story`** (every 2 hours, on this computer) keeps two stories ready: when one was played,
  it writes and records the next.

## Writing a story (what the task does)

1. `select count(*) from nur_bedtime where status = 'ready'` — two or more ready: stop.
2. Monthly cap: `select coalesce(sum(credits), 0) from nur_bedtime where created_at >= date_trunc('month', now())` must stay
   under **400 credits** (the user's cap, 31.12.2026). A story costs about 20.
3. `select monster_id from nur_bedtime order by id desc limit 19`, then `python tools/bedtime/pick.py <those ids, comma
   separated>`: a random monster that told none of the last 19 stories, with its home, traits, Kolbo voice and AR monologue.
4. The story: 50–70 words, in the monster's own voice and character, about one small, gentle thing that happened to it
   today at its home in the house, ending calm and sleepy ("עכשיו אני הולך לישון…"). No names of kids inside the story (the
   good night carries the name). Hebrew without niqqud; ambiguous words in Latin letters with the stress mark, the monster's
   own name too, as in its monologue (see `docs/ar-monsters.md`). Write the text, then:
   `<story> [long pause] לילה טוב, נור. חלומות מתוקים! [long pause] לילה טוב, אמיל. חלומות מתוקים!`
5. Kolbo `generate_speech`: model `cartesia_sonic_3_5`, language `he-IL`, the monster's voice.
6. `python tools/bedtime/times.py <audio URL>` prints the five times. If it fails, the pauses were not found: record once
   more; if it fails again, stop.
7. Insert the row (the `story` column in plain Hebrew, the monster's name in Hebrew letters).
