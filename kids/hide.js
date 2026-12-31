"use strict";
/* "Hide and seek in the yard": monsters peek out from behind the bushes, the tree, the shed and the doghouse, and the
   child catches them with a tap. A caught monster shows off a trick and ducks back; one left alone just hides again.
   Nur or Emil is chosen first, and each has his own column in the table of records.
   Nothing is ever lost. Over the round the pace rises: more monsters at once, shorter peeks. The cat, the birds, the
   hedgehog and the snail cheer every catch, and throw a party when the sun has crossed the sky. */
const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const pick = a => a[Math.floor(Math.random() * a.length)];
const PARAMS = new URLSearchParams(location.search);
const QUIET = PARAMS.has("mute"), DEBUG = PARAMS.has("debug");
const ROUND = (+PARAMS.get("round") || 80) * 1000;   // ms; ?round=10 for quick checks
const sticker = id => `kids/assets/m/${pad2(id)}/sticker.webp?v=3`;

/* ---------------- the yard ---------------- */
// Each hiding place, in % of the yard picture. Its edge is the thing the monster hides behind:
// up = the bottom edge (a bush, a wall, a sill); right / left = it slides out sideways past that edge; win = a frame.
const SPOTS = [
  { k: "tree",    t: "right", x: 10.3, y: 20,   w: 6.5, h: 13 },
  { k: "bushL",   t: "up",    x: 10.2, y: 33,   w: 8,   h: 12 },
  { k: "porch",   t: "up",    x: 26.5, y: 30.8, w: 5.4, h: 8.7 },
  { k: "fenceL",  t: "up",    x: 19.1, y: 30.4, w: 4.6, h: 6.6 },
  { k: "window",  t: "win",   x: 47.8, y: 26.5, w: 6.5, h: 10.5 },
  { k: "fenceR",  t: "up",    x: 69.1, y: 30.4, w: 4.6, h: 6.6 },
  { k: "bin",     t: "up",    x: 38.2, y: 43,   w: 6.5, h: 10 },
  { k: "pots",    t: "up",    x: 53.2, y: 42,   w: 6.4, h: 9 },
  { k: "barrow",  t: "up",    x: 69.2, y: 44,   w: 6,   h: 9.5 },
  { k: "shed",    t: "left",  x: 73.2, y: 35,   w: 6.5, h: 13 },
  { k: "shedWin", t: "win",   x: 92,   y: 41.5, w: 3.6, h: 7 },
  { k: "sandbox", t: "up",    x: 16,   y: 63,   w: 7.5, h: 11 },
  { k: "dogRoof", t: "up",    x: 59,   y: 52,   w: 7,   h: 10 },
  { k: "dogDoor", t: "win",   x: 59.3, y: 68.5, w: 4.4, h: 11 },
  { k: "bushR1",  t: "up",    x: 75,   y: 53,   w: 8.5, h: 13 },
  { k: "bushR2",  t: "up",    x: 87.4, y: 54.5, w: 8.5, h: 13 },
  { k: "wallL",   t: "up",    x: 4.9,  y: 69,   w: 9,   h: 14 },
  { k: "wallR",   t: "up",    x: 24.7, y: 69,   w: 9,   h: 14 },
];
// The audience: x is the middle of the feet, y where they stand, h the height (all in % of the yard).
const FANS = [
  { k: "cat",      x: 64,   y: 37.6, h: 13 },
  { k: "birds",    x: 84.5, y: 25.2, h: 8 },
  { k: "snail",    x: 19,   y: 81.6, h: 7.5 },
  { k: "hedgehog", x: 42.5, y: 97,   h: 12 },
];
const KIDS = [{ k: "nur", x: 50.5, y: 100, h: 21 }, { k: "emil", x: 56.5, y: 100, h: 20 }];

/* ---------------- sound ---------------- */
const APP_KEY = "nur-kids.v1", KEY = "nur-kids.hide";
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const S = read(KEY);   // { top: { nur: [scores, best first], emil: [...] }, best: the record from before there were players }
const NAMES = { nur: "נור", emil: "אמיל" }, TOP = 3;
S.top ||= {}; for (const k in NAMES) S.top[k] ||= [];
let who = null;
let muted = QUIET || !!read(APP_KEY).muted;
const sfx = (name, vol = .6) => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = vol; a.play().catch(() => {}); };
const music = new Audio("kids/assets/music/party.mp3");
music.loop = true; music.volume = .13; music.muted = muted;
// Every monster shouts its own name in its own voice (media/hide/NN.mp3), and the narrator reads the result
// (kids/narrator.js). Both wait for their recordings (docs/superpowers/specs/2026-12-29-names-results-records.md).
const VOICES = false;
const shout = id => { if (muted || !VOICES) return; const a = new Audio(`media/hide/${pad2(id)}.mp3?v=1`); a.volume = 1; a.play().catch(() => {}); };
function setMuted(on) {
  muted = on; music.muted = on;
  if (on && VOICES) Narrator.stop();
  $("#muteBtn").setAttribute("aria-pressed", on);
  $("#muteBtn").setAttribute("aria-label", on ? "להפעיל צליל" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...read(APP_KEY), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => setMuted(!muted));
setMuted(muted);

/* ---------------- building the yard ---------------- */
const scene = $("#scene"), box = $("#spots");
const pct = (el, { x, y, w, h }) => { el.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%`; };
const spotEls = SPOTS.map((s, i) => {
  const el = document.createElement("div");
  el.className = `spot ${s.t}`; el.dataset.i = i; pct(el, s);
  box.append(el);
  return el;
});
function place(list, cls, src) {
  return list.map(f => {
    const el = document.createElement("div");
    el.className = cls;
    el.style.cssText = `left:${f.x}%;top:${f.y}%;height:${f.h}%;animation-delay:${-Math.random() * 2}s`;
    el.innerHTML = `<img src="${src(f.k)}" alt="" draggable="false">`;
    $("#crowd").append(el);
    return el;
  });
}
const fans = place(FANS, "fan", k => `kids/assets/hide/${k}.webp?v=1`);
const kids = place(KIDS, "kid", k => `kids/assets/avatars/${k}_back_stand.webp`);
function cheer(els) {
  for (const el of els) { el.classList.remove("cheer", "hop"); void el.offsetWidth; el.classList.add(el.classList.contains("kid") ? "hop" : "cheer"); }
}

/* ---------------- peeking ---------------- */
// Where a monster shows itself in each kind of place, and where it hides.
const HIDDEN = { up: "0 110%", win: "0 110%", right: "-110% 0", left: "110% 0" };
const SHOWN = { up: "0 6%", win: "0 8%", right: "-36% 0", left: "36% 0" };
const SHY = { up: "0 46%", win: "0 40%", right: "-62% 0", left: "62% 0" };
let state = "idle", t0 = 0, score = 0, spawnTimer = 0, tick = 0;
const recent = [];

function peekFrames(t, shy) {
  const out = (shy ? SHY : SHOWN)[t], hid = HIDDEN[t];
  return [
    { translate: hid, rotate: "0deg" }, { translate: out, rotate: "0deg", offset: .16 },
    { rotate: "-8deg", offset: .34 }, { rotate: "8deg", offset: .52 }, { translate: out, rotate: "0deg", offset: .84 },
    { translate: hid, rotate: "0deg" },
  ];
}
function trickFrames(t, from) {
  const hid = HIDDEN[t];
  if (t === "right" || t === "left") {   // out from behind it, two happy hops, and back
    return [{ translate: from }, { translate: "0 0", offset: .2 }, { translate: "0 -24%", offset: .35 }, { translate: "0 0", offset: .5 },
      { translate: "0 -24%", offset: .65 }, { translate: "0 0", offset: .8 }, { translate: hid }];
  }
  const top = t === "win" ? "0 2%" : "0 -22%", low = t === "win" ? "0 10%" : "0 2%";
  return pick([
    [{ translate: from, rotate: "0deg" }, { translate: top, rotate: "0deg", offset: .2 }, { translate: top, rotate: "360deg", offset: .6 }, { translate: hid, rotate: "360deg" }],
    [{ translate: from, scale: "1 1" }, { translate: top, scale: "1 1", offset: .18 }, { scale: "-1 1", offset: .34 }, { scale: "1 1", offset: .5 }, { translate: top, scale: "-1 1", offset: .66 }, { translate: hid, scale: "1 1" }],
    [{ translate: from }, { translate: top, offset: .15 }, { translate: low, offset: .28 }, { translate: top, offset: .42 }, { translate: low, offset: .55 }, { translate: top, offset: .7 }, { translate: hid }],
    [{ translate: from, scale: "1", rotate: "0deg" }, { translate: top, scale: "1.4", rotate: "-8deg", offset: .25 }, { rotate: "8deg", offset: .45 }, { translate: top, scale: "1.4", rotate: "0deg", offset: .65 }, { translate: hid, scale: "1", rotate: "0deg" }],
  ]);
}

function nextMonster() {
  const shown = new Set([...box.querySelectorAll("img")].map(i => +i.dataset.id));
  const pool = MONSTERS.filter(m => !shown.has(m.id) && !recent.includes(m.id));
  const m = pick(pool.length ? pool : MONSTERS);
  recent.push(m.id); if (recent.length > 12) recent.shift();
  return m;
}
// How far into the round we are (0..1) sets the pace: more monsters at once, quicker peeks.
const pace = p => ({ most: p < .18 ? 1 : p < .42 ? 2 : p < .72 ? 3 : 4, dur: 3300 - 1800 * p, gap: 1500 - 1000 * p });

function peek() {
  const free = spotEls.filter(el => !el.firstChild);
  if (!free.length) return;
  const el = pick(free), s = SPOTS[+el.dataset.i], m = nextMonster(), p = Math.min(1, (performance.now() - t0) / ROUND);
  const img = new Image();
  img.src = sticker(m.id); img.alt = m.name; img.draggable = false; img.dataset.id = m.id;
  el.append(img);
  const anim = img.animate(peekFrames(s.t, Math.random() < .2), { duration: pace(p).dur, easing: "ease-in-out", fill: "forwards" });
  anim.onfinish = () => { if (!el.classList.contains("caught")) img.remove(); };
  img.addEventListener("pointerdown", e => { e.preventDefault(); caught(el, img, anim, s, m); });
}

function caught(el, img, anim, s, m) {
  if (el.classList.contains("caught") || state !== "play") return;
  el.classList.add("caught");
  const r = img.getBoundingClientRect(), sr = scene.getBoundingClientRect();
  const x = r.left + r.width / 2 - sr.left, y = r.top - sr.top;
  sparkles(x, y + r.height / 3, 16);
  sfx("sparkle", VOICES ? .3 : .55);
  if (VOICES) shout(m.id); else setTimeout(() => sfx("pop", .45), 120);
  nameTag(m.name, x, Math.max(y, 30));
  score++; $("#score").textContent = score;
  const chip = $(".score"); chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump");
  cheer([pick(fans), pick(fans), pick(kids)]);
  anim.commitStyles(); anim.cancel();
  const from = getComputedStyle(img).translate || SHOWN[s.t];
  img.animate(trickFrames(s.t, from), { duration: 1700, easing: "ease-in-out", fill: "forwards" })
    .onfinish = () => { img.remove(); el.classList.remove("caught"); };
}

function sparkles(x, y, n) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement("i");
    s.className = "sparkle";
    const a = i / n * Math.PI * 2, d = 50 + Math.random() * 70;
    s.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
    $("#fx").append(s);
    setTimeout(() => s.remove(), 1000);
  }
}
function nameTag(text, x, y) {
  const t = document.createElement("div");
  t.className = "name"; t.textContent = text; t.style.left = x + "px"; t.style.top = y + "px";
  $("#fx").append(t);
  setTimeout(() => t.remove(), 1700);
}

/* ---------------- the round ---------------- */
function loop() {
  if (state !== "play") return;
  const p = (performance.now() - t0) / ROUND;
  if (p >= 1) return finish();
  const { most, gap } = pace(p);
  if (box.querySelectorAll(".spot:not(.caught) img").length < most) peek();
  spawnTimer = setTimeout(loop, gap * (.6 + Math.random() * .8));
}
function sunTick() {
  if (state !== "play") return;
  $("#sun").style.right = Math.min(100, (performance.now() - t0) / ROUND * 100) + "%";
  tick = requestAnimationFrame(sunTick);
}
const best = k => S.top[k][0] || 0;
// The table of records: a column for each brother, his best rounds from the top. `mark` lights up the round just played.
function drawTable(mark = -1) {
  const html = Object.keys(NAMES).map(k => `<div class="col ${k === who ? "me" : ""}"><b>${NAMES[k]}</b><ol>${
    Array.from({ length: TOP }, (_, i) => `<li class="${k === who && i === mark ? "new" : ""}"><i>${["🥇", "🥈", "🥉"][i]}</i>${S.top[k][i] ?? "–"}</li>`).join("")}</ol></div>`).join("");
  for (const t of document.querySelectorAll(".table")) t.innerHTML = html;
  $("#oldBest").hidden = !S.best; $("#oldBest").textContent = `השיא מלפני הטבלה: ${S.best}`;
}
function choose(k) { who = k; start(); }
function start() {
  if (VOICES) Narrator.stop();
  for (const el of spotEls) { el.replaceChildren(); el.classList.remove("caught"); }
  for (const f of fans) f.classList.remove("party");
  score = 0; $("#score").textContent = "0";
  $("#start").hidden = $("#done").hidden = true; $("#hud").hidden = false;
  state = "play"; t0 = performance.now();
  if (!muted) { music.currentTime = 0; music.play().catch(() => {}); }
  sfx("tap", .6);
  setTimeout(loop, 700);
  sunTick();
}
function finish() {
  state = "done"; clearTimeout(spawnTimer); cancelAnimationFrame(tick);
  for (const img of box.querySelectorAll("img")) img.getAnimations().forEach(a => a.finish());
  for (const f of fans) f.classList.add("party");
  cheer(kids);
  sfx("fanfare", .6); confetti(60);
  const isRecord = score > best(who), list = S.top[who];
  let mark = -1;
  if (score > 0) {
    mark = list.findIndex(n => score > n); if (mark < 0) mark = list.length;
    list.splice(mark, 0, score); list.length = Math.min(list.length, TOP);
  }
  drawTable(mark);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ }
  const stars = score >= 18 ? 3 : score >= 9 ? 2 : 1;
  $("#stars").innerHTML = "<span>★</span>".repeat(stars);
  $("#doneTitle").textContent = score === 0 ? "המפלצות התחבאו טוב!" : score === 1 ? "תפסת מפלצת אחת!" : `תפסת ${score} מפלצות!`;
  $("#doneSub").textContent = score === 0 ? "בסיבוב הבא נתפוס אותן" : isRecord ? `שיא חדש ל${NAMES[who]}!` : `כל הכבוד, ${NAMES[who]}! החיות בחצר עושות לך מסיבה.`;
  const round = t0;
  setTimeout(() => {
    if (state !== "done" || t0 !== round) return;
    $("#done").hidden = false;
    music.pause();
    if (!muted && VOICES) Narrator.say(score > 60 ? "hide-many" : `hide-${pad2(score)}`, isRecord && `record-${who}`);
  }, 2600);
}
function confetti(n) {
  const colours = ["#ffd36b", "#ff7eb6", "#7ad7c6", "#a99bff", "#9fd27a", "#ff9a3c"];
  for (let i = 0; i < n; i++) {
    const c = document.createElement("i");
    c.className = "confetti";
    const ms = 1800 + Math.random() * 1800;
    c.style.cssText = `left:${Math.random() * 100}%;background:${pick(colours)};animation-duration:${ms}ms;animation-delay:${Math.random() * 600}ms`;
    $("#fx").append(c);
    setTimeout(() => c.remove(), ms + 700);
  }
}

for (const b of document.querySelectorAll("[data-kid]")) b.addEventListener("click", () => choose(b.dataset.kid));
$("#againBtn").addEventListener("click", start);
$("#switchBtn").addEventListener("click", () => {
  if (VOICES) Narrator.stop();
  sfx("tap", .6); who = null; state = "idle"; drawTable();
  $("#done").hidden = $("#hud").hidden = true; $("#start").hidden = false;
});
drawTable();
document.addEventListener("visibilitychange", () => { if (document.hidden) music.pause(); else if (state === "play" && !muted) music.play().catch(() => {}); });

// ?debug: every hiding place outlined, each with a monster showing itself, to check the places against the picture.
if (DEBUG) {
  scene.classList.add("debug");
  spotEls.forEach((el, i) => {
    const img = new Image();
    img.src = sticker(MONSTERS[i % MONSTERS.length].id);
    img.style.translate = SHOWN[SPOTS[i].t];
    el.append(img);
  });
}
window.__hide = { SPOTS, get state() { return state; }, get score() { return score; }, choose, finish,
  catchAny() { const img = box.querySelector(".spot:not(.caught) img"); if (img) img.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); return !!img; } };
