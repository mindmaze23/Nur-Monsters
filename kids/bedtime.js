"use strict";

// Bedtime story (bedtime.html): one monster at a time tells something small that happened to it today and says good night.
// The stories live in Supabase (project "Emil Games", table nur_bedtime). A scheduled Claude task writes and records them in
// the monster's own voice, keeping two ready ahead; tapping Nur or Emil plays the oldest ready story and marks it played, so
// the next visit brings the next one and this one goes down to the cellar. One recording holds the story, then a good night
// to Nur, then one to Emil; the row says where each part starts and ends, and the page plays the story and the chosen ending.
// See docs/bedtime.md.

const SUPABASE = "https://ztlucxhbzboyopytpfnq.supabase.co";
const KEY_PUBLIC = "sb_publishable_FJDfR64nwAqTdvV5fq_fiA_lx1HVLFl";   // publishable: the table is read-only to it (RLS)

const $ = s => document.querySelector(s);
const PARAMS = new URLSearchParams(location.search);
const QUIET = PARAMS.has("mute");
const pad2 = n => String(n).padStart(2, "0");
const sticker = id => `kids/assets/m/${pad2(id)}/sticker.webp?v=3`;
const monster = id => MONSTERS.find(m => m.id === id);

/* ---------------- sound ---------------- */
const APP_KEY = "nur-kids.v1";
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
let muted = QUIET || !!read(APP_KEY).muted;
const music = new Audio("kids/assets/music/night.mp3");
music.loop = true; music.volume = .06;
const sfx = (name, vol = .4) => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = vol; a.play().catch(() => {}); };
function setMuted(on) {
  muted = on; music.muted = on; voice.muted = on;
  $("#muteBtn").setAttribute("aria-pressed", on);
  $("#muteBtn").setAttribute("aria-label", on ? "להפעיל צליל" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...read(APP_KEY), muted: on })); } catch { /* private mode */ }
}
const voice = new Audio();
voice.preload = "auto";
$("#muteBtn").addEventListener("click", () => { setMuted(!muted); if (!muted && !telling) music.play().catch(() => {}); });
setMuted(muted);

/* ---------------- stars ---------------- */
$("#stars").innerHTML = Array.from({ length: 70 }, () => {
  const s = (Math.random() * 2.6 + 1.2).toFixed(1);
  return `<i class="star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 62).toFixed(1)}%;--s:${s}px;--t:${(Math.random() * 3 + 2).toFixed(1)}s;--d:-${(Math.random() * 4).toFixed(1)}s"></i>`;
}).join("");

/* ---------------- stories ---------------- */
let stories = [], current = null, telling = false, loop = 0;

async function api(path, init = {}) {
  const r = await fetch(`${SUPABASE}/rest/v1/${path}`, { ...init, headers: { apikey: KEY_PUBLIC, Authorization: `Bearer ${KEY_PUBLIC}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.status === 204 ? null : r.json();
}

function note(text) { $("#note").textContent = text; $("#note").hidden = !text; }

function show(story) {
  current = story;
  const m = story && monster(story.monster_id);
  $("#teller").hidden = !m;
  $("#kids").hidden = !m;
  $("#stage").classList.remove("asleep");
  if (!m) return;
  note("");
  $("#tellerImg").src = sticker(m.id);
  $("#tellerImg").alt = m.name;
  $("#tellerName").textContent = m.name;
  voice.src = story.audio_url;
}

async function load() {
  try {
    stories = await api("nur_bedtime?select=*&order=id.asc");
  } catch {
    note("אין חיבור כרגע. נסו שוב עוד מעט.");
    return;
  }
  const ready = stories.filter(s => s.status === "ready");
  if (ready.length) show(ready[0]);
  else {
    show(null);
    note(stories.length ? "המפלצות עוד כותבות סיפור חדש. בינתיים אפשר לשמוע סיפור מהמרתף." : "המפלצות עוד כותבות את הסיפור הראשון.");
  }
  $("#cellarBtn").hidden = !stories.some(s => s.status === "played");
}

/* ---------------- telling ---------------- */
// Plays the story up to body_end, then the chosen kid's good night, watching the clock every frame.
function tell(kid) {
  if (!current || telling) return;
  const s = current;
  if (s.status === "ready" && !s.marked && !QUIET) {   // a test run (?mute) never uses a story up
    s.marked = true;
    api("rpc/nur_bedtime_play", { method: "POST", body: JSON.stringify({ p_id: s.id, p_kid: kid }) }).catch(() => { s.marked = false; });
  }
  if (muted && !QUIET) setMuted(false);
  telling = true;
  $("#stage").classList.add("telling");
  $("#stage").classList.remove("asleep");
  $("#stopBtn").hidden = false;
  music.pause();
  const [from, to] = kid === "emil" ? [+s.emil_start, +s.emil_end] : [+s.nur_start, +s.nur_end];
  let part = "story";
  if (QUIET) { loop = setTimeout(finish, 1500); return; }
  voice.currentTime = 0;
  voice.play().catch(finish);
  const watch = () => {
    if (!telling) return;
    const t = voice.currentTime;
    if (part === "story" && t >= +s.body_end) { part = "night"; voice.currentTime = from; }
    else if (part === "night" && (t >= to - .02 || voice.ended)) { finish(); return; }
    else if (voice.ended) { finish(); return; }
    loop = requestAnimationFrame(watch);
  };
  loop = requestAnimationFrame(watch);
}

function finish(stopped) {
  if (!telling) return;
  telling = false;
  cancelAnimationFrame(loop); clearTimeout(loop);
  voice.pause();
  $("#stage").classList.remove("telling");
  $("#stopBtn").hidden = true;
  $("#cellarBtn").hidden = false;
  if (stopped !== true) { $("#stage").classList.add("asleep"); sfx("sparkle", .25); }
  if (!muted) setTimeout(() => { if (!telling) music.play().catch(() => {}); }, 1200);
}

for (const b of document.querySelectorAll(".kid")) b.addEventListener("click", () => tell(b.dataset.kid));
$("#stopBtn").addEventListener("click", () => finish(true));
document.addEventListener("visibilitychange", () => { if (document.hidden && telling) finish(true); });

/* ---------------- the cellar ---------------- */
const date = iso => new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
function openCellar() {
  const played = stories.filter(s => s.status === "played").sort((a, b) => (b.played_at || "").localeCompare(a.played_at || ""));
  $("#cellarList").innerHTML = played.length
    ? played.map(s => { const m = monster(s.monster_id); return m ? `<button data-id="${s.id}"><img src="${sticker(m.id)}" alt=""><b>${m.name}</b><small>${date(s.played_at || s.created_at)}</small></button>` : ""; }).join("")
    : `<p class="cellar-empty">עוד אין כאן סיפורים. אחרי ששומעים סיפור, הוא יורד למרתף.</p>`;
  $("#cellar").hidden = false;
  sfx("door", .3);
}
$("#cellarBtn").addEventListener("click", openCellar);
$("#cellarClose").addEventListener("click", () => { $("#cellar").hidden = true; });
$("#cellar").addEventListener("click", e => {
  if (e.target === $("#cellar")) { $("#cellar").hidden = true; return; }
  const b = e.target.closest("button[data-id]");
  if (!b) return;
  if (telling) finish(true);
  show(stories.find(s => s.id === +b.dataset.id));
  $("#cellar").hidden = true;
});

/* ---------------- start ---------------- */
// Browsers keep sound off until the first tap, so the night music starts with it.
document.addEventListener("pointerdown", () => { if (!muted && !telling) music.play().catch(() => {}); }, { once: true });
load();
window.__bedtime = { get stories() { return stories; }, get current() { return current; }, tell, finish };
