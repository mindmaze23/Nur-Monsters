"use strict";

const WW = 2720, WH = 1530;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const pad2 = n => String(n).padStart(2, "0");
const byId = new Map(MONSTERS.map(m => [m.id, m]));
const roomOf = key => ROOMS.find(r => r.key === key);
const inRoom = key => MONSTERS.filter(m => m.room === key);
// Bumped whenever monster images are replaced, so browsers fetch the new pictures.
const ASSET_V = "?v=3";
const asset = (id, file) => `kids/assets/m/${pad2(id)}/${file}${ASSET_V}`;
// Bumped whenever recordings are replaced, so browsers fetch the new audio instead of a cached copy.
const AUDIO_V = "?v=7";
const pick = list => list[Math.floor(Math.random() * list.length)];
const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- saved progress ---------------- */
const KEY = "nur-kids.v1";
const S = Object.assign({ gender: null, found: [], art: [], muted: false, music: true }, (() => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
})());
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: progress lives for this visit only */ } }
const isFound = id => S.found.includes(id);
// The sticker album also holds the monsters met in the game (visit.html) and the ones seen on a QR sticker (ar.html).
const readKey = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const inAlbum = id => isFound(id) || (readKey("nur-kids.visit")?.visited || []).includes(id) || (readKey("nur-kids.real") || []).includes(id);
const albumCount = () => MONSTERS.filter(m => inAlbum(m.id)).length;
const roomDone = key => inRoom(key).every(m => isFound(m.id));

/* ---------------- sound ---------------- */
const GENDERED = new Set(["intro", "pick", "found", "detective", "hint", "roomdone", "color", "whois", "shadow", "draw"]);
const Sound = {
  voice: null,
  music: new Audio(),
  musicName: null,
  sfxPool: {},
  init() {
    this.music.loop = true;
    this.music.volume = .22;
  },
  src(key) {
    if (GENDERED.has(key)) key += S.gender === "girl" ? "_g" : "_b";
    return `kids/assets/voice/${key}.mp3${AUDIO_V}`;
  },
  stopVoice() {
    if (this.voice) { this.voice.onended = null; this.voice.pause(); this.voice = null; }
    this.unduck();
  },
  play(src) {
    this.stopVoice();
    if (S.muted) return Promise.resolve();
    const a = new Audio(src);
    this.voice = a;
    this.duck();
    return new Promise(resolve => {
      const done = () => { if (this.voice === a) { this.voice = null; this.unduck(); } resolve(); };
      a.onended = done;
      a.onerror = done;
      a.play().catch(done);
    });
  },
  say(key) { return this.play(this.src(key)); },
  sfx(name, vol = .7) {
    if (S.muted) return;
    const a = new Audio(`kids/assets/sfx/${name}.mp3`);
    a.volume = vol;
    a.play().catch(() => {});
  },
  setMusic(name) {
    if (name === this.musicName && !this.music.paused) return;
    this.musicName = name;
    if (!name || S.muted || !S.music) { this.music.pause(); return; }
    const src = `kids/assets/music/${name}.mp3`;
    if (!this.music.src.endsWith(src)) this.music.src = src;
    this.music.play().catch(() => {});
  },
  duck() { this.music.volume = .06; },
  unduck() { this.music.volume = this.musicName === "party" ? .5 : .22; },
  applyMute() {
    if (S.muted) { this.stopVoice(); this.music.pause(); }
    else if ($("#videoBox").hidden) this.setMusic(this.musicName);
    $("#videoEl").muted = S.muted;
    const btn = $("#muteBtn");
    btn.setAttribute("aria-pressed", String(S.muted));
    btn.setAttribute("aria-label", S.muted ? "להחזיר את הצלילים" : "השתקה");
    btn.querySelector("use").setAttribute("href", S.muted ? "#i-mute" : "#i-sound");
  }
};

/* ---------------- effects ---------------- */
function confetti(n = 60) {
  const fx = $("#fx");
  const colors = ["#ff7eb6", "#ffd36b", "#7ad7c6", "#a99bff", "#9be27c", "#ff9a5c"];
  for (let i = 0; i < n; i++) {
    const c = document.createElement("i");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = pick(colors);
    c.style.animationDuration = 1.6 + Math.random() * 1.6 + "s";
    c.style.animationDelay = Math.random() * .4 + "s";
    fx.append(c);
    setTimeout(() => c.remove(), 3800);
  }
}
function sparkles(x, y, n = 10) {
  const fx = $("#fx");
  for (let i = 0; i < n; i++) {
    const s = document.createElement("i");
    s.className = "sparkle";
    const a = (i / n) * Math.PI * 2, d = 50 + Math.random() * 60;
    s.style.left = x + "px"; s.style.top = y + "px";
    s.style.setProperty("--dx", Math.cos(a) * d + "px");
    s.style.setProperty("--dy", Math.sin(a) * d + "px");
    fx.append(s);
    setTimeout(() => s.remove(), 1000);
  }
}
function flyToAlbum(img) {
  const from = img.getBoundingClientRect(), to = $("#albumBtn").getBoundingClientRect();
  const f = img.cloneNode();
  f.className = "flyer";
  Object.assign(f.style, { left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px" });
  document.body.append(f);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const s = Math.min(to.width / from.width, to.height / from.height);
    f.style.transform = `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px, ${to.top + to.height / 2 - (from.top + from.height / 2)}px) scale(${s}) rotate(-30deg)`;
    f.style.opacity = ".3";
  }));
  setTimeout(() => {
    f.remove();
    sparkles(to.left + to.width / 2, to.top + to.height / 2, 12);
    updateBadge(true);
  }, 900);
}
function updateBadge(bump) {
  const b = $("#albumBadge");
  b.textContent = albumCount();
  b.hidden = !albumCount();
  if (bump) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
}

/* ---------------- routing ---------------- */
let current = null;
const screens = { gate: "#gate", living: "#livingScreen", house: "#houseScreen", room: "#houseScreen", story: "#storyScreen", stories: "#storiesScreen", album: "#albumScreen", party: "#partyScreen", color: "#colorScreen", whois: "#whoisScreen", draw: "#drawScreen" };
// Setting the hash it already has fires no hashchange (the gate shown at #/living before a kid is picked, say, as
// when coming back from the game), so then the screen is drawn here.
function go(to) {
  const hash = to ? "#/" + to : "";
  if (location.hash === hash || (!hash && !location.hash)) route();
  else location.hash = hash;
}
function route() {
  const [name = "", arg] = location.hash.replace(/^#\/?/, "").split("/");
  let view = screens[name] ? name : "gate";
  if (view !== "gate" && !S.gender) view = "gate";
  if (view === "room" && !roomOf(arg)) view = "house";
  Sound.stopVoice();
  closeOverlays();
  stopHint();
  for (const s of $$(".screen")) s.classList.toggle("active", s.matches(screens[view]));
  $("#bar").hidden = view === "gate";
  $("#restartBtn").hidden = !["house", "room"].includes(view);
  for (const b of $$(".bar-btn[data-go]")) b.classList.toggle("here", b.dataset.go === view);
  const prev = current;
  current = view;
  if (prev === "party" && view !== "party") stopParty();
  ({ gate: showGate, living: showLiving, house: showHouse, room: () => showRoom(arg), story: () => showStory(arg), stories: showStories, album: showAlbum, party: showParty, color: () => showColor(arg), whois: showWhois, draw: showDraw })[view]();
}

/* ---------------- gate ---------------- */
function centreScene(screen) {
  const wrap = $(screen + " .scene-wrap");
  requestAnimationFrame(() => { wrap.scrollLeft = (wrap.scrollWidth - wrap.clientWidth) / 2; });
}
// Monsters take turns peeking out of windows, the chimney, the bushes and over the fence.
// Each spot is the opening they rise from: its bottom edge is the sill, roof or bush they hide behind.
const PEEK_SPOTS = [
  { x: 48.7, y: 33, w: 4.3, h: 10.6, win: 1 }, { x: 32, y: 57.1, w: 4.8, h: 10.4, win: 1 }, { x: 64.7, y: 57.1, w: 4.9, h: 10.4, win: 1 },
  { x: 35.8, y: 0, w: 3.6, h: 7.9 }, { x: 66, y: 2.4, w: 5, h: 8.8 }, { x: 15, y: 32, w: 5, h: 10.6 },
  { x: 41.5, y: 63, w: 4.5, h: 9.2 }, { x: 60.5, y: 63, w: 5, h: 9.2 }, { x: 34.5, y: 73, w: 5.5, h: 9.7 },
  { x: 75, y: 73.5, w: 5.5, h: 9.8 }, { x: 8, y: 88, w: 5, h: 12 }, { x: 83.4, y: 31, w: 4.6, h: 8.7 },
];
const PEEK_MOVES = [["wave", 3400], ["shy", 2100], ["pop", 2800]];
const PEEK_TRICKS = ["spin", "flip", "hops", "grow"];
let peekTimer = 0;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function peekLoop() {
  clearTimeout(peekTimer);
  if (current !== "gate" || reducedMotion.matches) return;
  const box = $("#peekers");
  const busy = new Set([...box.children].map(p => +p.dataset.spot));
  const shown = new Set([...box.children].map(p => +p.dataset.id));
  const free = PEEK_SPOTS.map((_, i) => i).filter(i => !busy.has(i));
  if (box.childElementCount < 3 && free.length) {
    const spot = pick(free), s = PEEK_SPOTS[spot];
    const m = pick(MONSTERS.filter(m => !shown.has(m.id)));
    const [move, ms] = pick(PEEK_MOVES);
    const p = document.createElement("div");
    p.className = s.win ? "peek win" : "peek";
    p.dataset.spot = spot; p.dataset.id = m.id;
    p.style.cssText = `left:${s.x}%;top:${s.y}%;width:${s.w}%;height:${s.h}%`;
    p.innerHTML = `<img src="${asset(m.id, "sticker.webp")}" alt="" style="animation:peek-${move} ${ms}ms ease-in-out both">`;
    let gone = setTimeout(() => p.remove(), ms + 100);
    // Caught while it is up: it shows off a trick, then ducks back down.
    p.firstChild.addEventListener("pointerdown", e => {
      e.stopPropagation();
      if (p.classList.contains("caught")) return;
      p.classList.add("caught");
      const r = p.firstChild.getBoundingClientRect();
      sparkles(r.left + r.width / 2, r.top + r.height / 3, 14);
      Sound.sfx("sparkle");
      p.firstChild.style.animation = `trick-${pick(PEEK_TRICKS)} 1.7s ease-in-out both`;
      clearTimeout(gone); gone = setTimeout(() => p.remove(), 1800);
    });
    box.append(p);
  }
  peekTimer = setTimeout(peekLoop, 700 + Math.random() * 1300);
}
function showGate() {
  Sound.setMusic(null);
  centreScene("#gate");
  peekLoop();
  $("#gateGo").hidden = false;
  $("#chooser").hidden = true;
}
$("#gateGo").addEventListener("click", async () => {
  Sound.sfx("door");
  $("#gateGo").hidden = true;
  if (S.gender) { Sound.setMusic("night"); go("living"); return; }
  $("#chooser").hidden = false;
  await wait(900);
  await Sound.say("welcome");
  if (current === "gate" && !S.gender) Sound.say("choose");
});
for (const b of $$(".kid-pick")) b.addEventListener("click", () => {
  S.gender = b.dataset.g;
  save();
  Sound.sfx("sparkle");
  Sound.setMusic("night");
  introPending = true;
  go("living");
});

/* ---------------- living room ---------------- */
// Every corner of the living room leads to one activity; on a tall phone the room scrolls sideways.
function showLiving() {
  Sound.setMusic("night");
  centreScene("#livingScreen");
}

/* ---------------- house & rooms ---------------- */
const vp = $("#viewport"), world = $("#world"), worldTop = $("#worldTop"), dark = $("#dark");
let xf = { tx: 0, ty: 0, s: .2 };
let roomKey = null;
let introPending = false;
let beam = { x: 0, y: 0 };

function setXform(t, animate = true) {
  xf = t;
  for (const el of [world, worldTop]) {
    el.style.transition = animate ? "" : "none";
    el.style.transform = `translate(${t.tx}px, ${t.ty}px) scale(${t.s})`;
  }
  // Eyes keep a readable size on screen when the whole house is in view.
  const eyeWidth = Math.min(28, Math.max(12, t.s * WW * .03));
  worldTop.style.setProperty("--es", Math.max(1, eyeWidth / (60 * t.s)).toFixed(2));
}
function fitRect(r, margin, reserveRight = 0) {
  const vw = vp.clientWidth - reserveRight, vh = vp.clientHeight;
  const rx = r.x / 100 * WW, ry = r.y / 100 * WH, rw = r.w / 100 * WW, rh = r.h / 100 * WH;
  const s = Math.min((vw - margin * 2) / rw, (vh - margin * 2) / rh);
  return { s, tx: vw / 2 - (rx + rw / 2) * s, ty: vh / 2 - (ry + rh / 2) * s };
}
// The activity buttons sit on the right of the house view.
const houseFit = () => fitRect(HOUSE_RECT, 12, vp.clientWidth > vp.clientHeight ? 96 : 0);
const HOUSE_RECT = { x: 2, y: 3, w: 93, h: 91 };

// Keeps the house filling the screen while panning, or centred when it is smaller than the screen.
function clampXform(t) {
  const vw = vp.clientWidth, vh = vp.clientHeight, pad = 24;
  const x0 = HOUSE_RECT.x / 100 * WW * t.s, w = HOUSE_RECT.w / 100 * WW * t.s;
  const y0 = HOUSE_RECT.y / 100 * WH * t.s, h = HOUSE_RECT.h / 100 * WH * t.s;
  const tx = w <= vw ? (vw - w) / 2 - x0 : Math.min(pad - x0, Math.max(vw - pad - x0 - w, t.tx));
  const ty = h <= vh ? (vh - h) / 2 - y0 : Math.min(pad - y0, Math.max(vh - pad - y0 - h, t.ty));
  return { s: t.s, tx, ty };
}
const toScreen = m => ({ x: m.x / 100 * WW * xf.s + xf.tx, y: m.y / 100 * WH * xf.s + xf.ty });
const toWorld = (sx, sy) => ({ x: (sx - xf.tx) / xf.s / WW * 100, y: (sy - xf.ty) / xf.s / WH * 100 });

function buildHouse() {
  const lit = $("#litRooms"), stickers = $("#spotStickers");
  for (const r of ROOMS) {
    const d = document.createElement("div");
    d.className = "lit-room";
    d.dataset.room = r.key;
    Object.assign(d.style, { left: r.x + "%", top: r.y + "%", width: r.w + "%", height: r.h + "%", backgroundPosition: `${-r.x / 100 * WW}px ${-r.y / 100 * WH}px` });
    lit.append(d);
  }
  for (const m of MONSTERS) {
    const img = new Image();
    img.className = "spot-sticker";
    img.alt = "";
    img.dataset.id = m.id;
    img.loading = "lazy";
    img.src = asset(m.id, "sticker.webp");
    img.style.left = m.x + "%"; img.style.top = m.y + "%";
    stickers.append(img);
    const e = document.createElement("div");
    e.className = "eyes";
    e.dataset.id = m.id;
    e.style.left = m.x + "%"; e.style.top = m.y + "%";
    e.style.animationDelay = -(Math.random() * 4).toFixed(2) + "s";
    worldTop.append(e);
  }
}
function refreshHouse() {
  for (const d of $$(".lit-room")) d.classList.toggle("on", roomDone(d.dataset.room));
  for (const s of $$(".spot-sticker")) {
    s.classList.toggle("found", isFound(+s.dataset.id));
    s.classList.remove("peek");
  }
  for (const e of $$(".eyes")) e.classList.toggle("gone", isFound(+e.dataset.id));
}
function showHouse() {
  roomKey = null;
  $("#houseScreen").classList.remove("in-room");
  $("#roomTitle").hidden = true;
  $("#tidyBtn").hidden = true;
  world.classList.add("night");
  dark.classList.remove("on");
  refreshHouse();
  Sound.setMusic("night");
  const first = !world.style.transform;
  setXform(houseFit(), !first);
  $("#rotateHint").hidden = !(innerHeight > innerWidth * 1.1);
  if (introPending) {
    introPending = false;
    Sound.say("intro").then(() => { if (current === "house") Sound.say("pick"); });
  } else if (S.found.length < MONSTERS.length) {
    setTimeout(() => { if (current === "house" && !Sound.voice) Sound.say("pick"); }, 600);
  }
}
function roomPips() {
  const list = inRoom(roomKey);
  return `<span>${roomOf(roomKey).name}</span><span class="pips">${list.map(m => `<i class="${isFound(m.id) ? "on" : ""}"></i>`).join("")}</span>`;
}
function showRoom(key) {
  roomKey = key;
  const r = roomOf(key);
  $("#houseScreen").classList.add("in-room");
  $("#rotateHint").hidden = true;
  world.classList.remove("night");
  refreshHouse();
  const t = $("#roomTitle");
  t.innerHTML = roomPips();
  t.hidden = false;
  $("#tidyBtn").hidden = key !== "kids";   // the kids' room is where Garbonit's messy-room game is (tidy.html)
  Sound.setMusic("night");
  setXform(fitRect({ x: r.x - 1, y: r.y - 2, w: r.w + 2, h: r.h + 4 }, 8));
  const done = roomDone(key);
  dark.classList.toggle("on", !done);
  beam = { x: vp.clientWidth / 2, y: vp.clientHeight / 2 };
  moveBeam(beam.x, beam.y);
  if (!done) {
    Sound.sfx("click");
    setTimeout(() => { if (roomKey === key) Sound.say("room"); }, 500);
    startHint();
  }
}
function moveBeam(x, y) {
  beam = { x, y };
  const r = Math.max(110, Math.min(vp.clientWidth, vp.clientHeight) * .26);
  dark.style.setProperty("--fx", x + "px");
  dark.style.setProperty("--fy", y + "px");
  dark.style.setProperty("--r", r + "px");
  if (!roomKey) return;
  for (const m of inRoom(roomKey)) {
    if (isFound(m.id)) continue;
    const p = toScreen(m);
    const near = Math.hypot(p.x - x, p.y - y) < r * .7;
    $(`.spot-sticker[data-id="${m.id}"]`).classList.toggle("peek", near);
    $(`.eyes[data-id="${m.id}"]`).classList.toggle("lit", near);
  }
}
function vpPoint(e) {
  const b = vp.getBoundingClientRect();
  return { x: e.clientX - b.left, y: e.clientY - b.top };
}
// Panning: drag the map in the house view, or hold Space and drag anywhere (in a room a plain drag moves the flashlight).
let spaceDown = false, drag = null, suppressClick = false;
const typing = () => ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
addEventListener("keydown", e => {
  if (e.code !== "Space" || typing() || !["house", "room"].includes(current)) return;
  e.preventDefault();
  spaceDown = true;
  vp.classList.add("grab");
});
addEventListener("keyup", e => {
  if (e.code !== "Space") return;
  if (["house", "room"].includes(current)) e.preventDefault();
  spaceDown = false;
  vp.classList.remove("grab");
});
addEventListener("blur", () => { spaceDown = false; vp.classList.remove("grab"); });

vp.addEventListener("pointerdown", e => {
  const p = vpPoint(e);
  drag = { x: p.x, y: p.y, tx: xf.tx, ty: xf.ty, moved: false, pan: spaceDown || !roomKey };
  if (drag.pan) vp.setPointerCapture(e.pointerId);
  if (roomKey && !spaceDown) moveBeam(p.x, p.y);
});
vp.addEventListener("pointermove", e => {
  const p = vpPoint(e);
  if (drag && drag.pan && (drag.moved || Math.hypot(p.x - drag.x, p.y - drag.y) > 8)) {
    drag.moved = true;
    vp.classList.add("grabbing");
    const t = { s: xf.s, tx: drag.tx + p.x - drag.x, ty: drag.ty + p.y - drag.y };
    setXform(roomKey ? t : clampXform(t), false);
    return;
  }
  if (roomKey) moveBeam(p.x, p.y);
});
for (const ev of ["pointerup", "pointercancel"]) vp.addEventListener(ev, () => {
  if (drag?.moved) suppressClick = true;
  drag = null;
  vp.classList.remove("grabbing");
});
vp.addEventListener("wheel", e => {
  if (roomKey) return;
  e.preventDefault();
  const p = vpPoint(e), fit = houseFit().s;
  const s = Math.min(Math.max(xf.s * Math.exp(-e.deltaY * .0015), fit), Math.max(fit * 4, 1));
  setXform(clampXform({ s, tx: p.x - (p.x - xf.tx) * s / xf.s, ty: p.y - (p.y - xf.ty) * s / xf.s }), false);
}, { passive: false });

vp.addEventListener("click", e => {
  if (suppressClick) { suppressClick = false; return; }
  const p = vpPoint(e);
  const w = toWorld(p.x, p.y);
  if (!roomKey) {
    const r = ROOMS.find(r => w.x >= r.x && w.x <= r.x + r.w && w.y >= r.y && w.y <= r.y + r.h);
    if (r) { Sound.sfx("tap"); go("room/" + r.key); }
    return;
  }
  const hitR = Math.max(150 * xf.s, 44);
  const m = inRoom(roomKey).filter(m => !isFound(m.id))
    .map(m => ({ m, d: Math.hypot(toScreen(m).x - p.x, toScreen(m).y - p.y) }))
    .sort((a, b) => a.d - b.d)[0];
  if (m && m.d < hitR) foundMonster(m.m);
  else Sound.sfx("tap", .4);
});

async function foundMonster(m) {
  if (isFound(m.id)) return;
  stopHint();
  S.found.push(m.id);
  save();
  Sound.sfx("pop");
  const st = $(`.spot-sticker[data-id="${m.id}"]`);
  st.classList.remove("peek");
  st.classList.add("found", "boing");
  setTimeout(() => st.classList.remove("boing"), 800);
  $(`.eyes[data-id="${m.id}"]`).classList.add("gone");
  $("#roomTitle").innerHTML = roomPips();
  const p = toScreen(m), b = vp.getBoundingClientRect();
  sparkles(p.x + b.left, p.y + b.top, 14);
  await wait(450);
  openEncounter(m, true);
}

/* hints from Nurik */
let hintTimer = null, hintRing = null;
function startHint() {
  stopHint();
  hintTimer = setTimeout(async () => {
    if (!roomKey || roomDone(roomKey) || !$("#encounter").hidden) return;
    $("#nurik").classList.add("show");
    const left = inRoom(roomKey).filter(m => !isFound(m.id));
    const target = left.map(m => ({ m, d: Math.hypot(toScreen(m).x - beam.x, toScreen(m).y - beam.y) })).sort((a, b) => a.d - b.d)[0].m;
    hintRing = document.createElement("div");
    hintRing.className = "hint-ring";
    hintRing.style.left = target.x + "%"; hintRing.style.top = target.y + "%";
    worldTop.append(hintRing);
    await Sound.say("hint");
    setTimeout(() => $("#nurik").classList.remove("show"), 1500);
    startHint();
  }, 18000);
}
function stopHint() {
  clearTimeout(hintTimer);
  hintTimer = null;
  if (hintRing) { hintRing.remove(); hintRing = null; }
  $("#nurik").classList.remove("show");
}

async function afterSticker(m) {
  if (current !== "room") return;
  if (roomDone(m.room)) {
    dark.classList.remove("on");
    Sound.sfx("lights");
    confetti(50);
    refreshHouse();
    await wait(600);
    await Sound.say("roomdone");
    if (S.found.length === MONSTERS.length) {
      Sound.sfx("fanfare");
      confetti(120);
      await Sound.say("all_done");
      go("party");
    } else if (current === "room") {
      await wait(800);
      if (current === "room") go("house");
    }
  } else {
    startHint();
  }
}

/* ---------------- encounter ---------------- */
let encMonster = null, encFresh = false;
function openEncounter(m, fresh) {
  encMonster = m; encFresh = fresh;
  const ov = $("#encounter");
  const st = $("#encSticker");
  st.src = asset(m.id, "sticker.webp");
  st.alt = m.name;
  st.style.animation = "none"; void st.offsetWidth; st.style.animation = "";
  $("#encName").textContent = m.name;
  const story = MONSTER_STORIES[m.id];
  $("#encStoryText").textContent = story ? story.text : "";
  $(".enc-story").hidden = !story;
  const art = $("#encStoryArt");
  art.hidden = !story?.illustration;
  if (story?.illustration) { art.src = story.illustration; art.alt = story.title; }
  const pol = $("#encDrawing");
  pol.hidden = !m.drawings;
  if (m.drawings) pol.querySelector("img").src = asset(m.id, "drawing0.webp");
  $("#encVideo").hidden = !m.clips.length;
  // A monster with a 3D model can stand on the floor of the real room (from the album, not in the middle of a search).
  const nn = String(m.id).padStart(2, "0"), ar = !fresh && typeof AR_MONSTERS !== "undefined" && AR_MONSTERS[nn];
  $("#encFloor").hidden = !ar;
  if (ar) $("#encFloor").href = `ar.html?m=${nn}&floor=1`;
  $("#encStar").hidden = !fresh;
  $("#encClose").hidden = fresh;
  ov.hidden = false;
  stopHint();
  (async () => {
    if (fresh) await Sound.say(pick(["found", "detective", "praise_n"]));
    if (encMonster === m && !ov.hidden) Sound.play(monsterVoice(m));
  })();
}
// The recorded story replaces the older portrait narration once it exists.
const monsterVoice = m => MONSTER_STORIES[m.id]?.voice ? MONSTER_STORIES[m.id].voice + AUDIO_V : asset(m.id, "voice.mp3");
function closeEncounter() {
  $("#encounter").hidden = true;
  encMonster = null;
}
$("#encVoice").addEventListener("click", () => encMonster && Sound.play(monsterVoice(encMonster)));
$("#encDrawing").addEventListener("click", () => Sound.say("by_nur"));
$("#encVideo").addEventListener("click", () => encMonster && playVideo(pick(encMonster.clips)));
$("#encClose").addEventListener("click", () => { Sound.stopVoice(); closeEncounter(); });
$("#encStar").addEventListener("click", async () => {
  const m = encMonster;
  if (!m) return;
  Sound.stopVoice();
  Sound.sfx("sparkle");
  flyToAlbum($("#encSticker"));
  closeEncounter();
  await Sound.say("sticker");
  afterSticker(m);
});

function playVideo(id) {
  const v = $("#videoEl");
  Sound.stopVoice();
  Sound.music.pause();
  v.src = `media/video/${pad2(id)}.mp4`;
  v.muted = S.muted;
  $("#videoBox").hidden = false;
  document.body.classList.add("video-on");
  v.play().catch(() => {});
}
$("#videoClose").addEventListener("click", () => {
  const v = $("#videoEl");
  v.pause(); v.removeAttribute("src"); v.load();
  $("#videoBox").hidden = true;
  document.body.classList.remove("video-on");
  Sound.setMusic(Sound.musicName);
});
$("#videoEl").addEventListener("ended", () => $("#videoClose").click());

function closeOverlays() {
  if (!$("#videoBox").hidden) $("#videoClose").click();
  $("#encounter").hidden = true;
  $("#viewer").hidden = true;
  $("#printAsk").hidden = true;
  $("#parents").hidden = true;
}

/* ---------------- story room ---------------- */
// Emil and Nur's stories come first, then one story per monster. Keys: "o<index>" and "m<monster id>".
function storyByKey(key) {
  const owner = /^o?(\d+)$/.exec(key || "");
  if (owner && !key.startsWith("m")) {
    const s = OWNER_STORIES[+owner[1]];
    return s && { ...s, alt: s.illustrationAlt };
  }
  const id = +(key || "").slice(1), s = MONSTER_STORIES[id];
  return s && { ...s, alt: s.title };
}
const storyKeys = () => [...OWNER_STORIES.map((_, i) => "o" + i), ...MONSTERS.filter(m => MONSTER_STORIES[m.id]).map(m => "m" + m.id)];
function showStories() {
  Sound.setMusic("night");
  const shelf = $("#storyShelf");
  if (shelf.childElementCount) return;
  for (const key of storyKeys()) {
    const s = storyByKey(key);
    const b = document.createElement("button");
    b.className = "story-card" + (key.startsWith("o") ? " owners" : "");
    b.innerHTML = `<img src="${s.illustration}" alt="" loading="lazy"><span></span>`;
    b.querySelector("span").textContent = s.title;
    b.addEventListener("click", () => { Sound.sfx("tap"); go("story/" + key); });
    shelf.append(b);
  }
}
let storyKey = "o" + (OWNER_STORIES.length - 1);
function showStory(arg) {
  Sound.setMusic("night");
  if (storyByKey(arg)) storyKey = arg;
  const story = storyByKey(storyKey);
  $("#storyArt").src = story.illustration;
  $("#storyArt").alt = story.alt;
  $("#storyTitle").textContent = story.title;
  $("#storyText").textContent = story.text;
  $("#storyPlay").hidden = !story.voice;
  if (story.voice) Sound.play(story.voice + AUDIO_V);
}
$("#storyPlay").addEventListener("click", () => {
  const story = storyByKey(storyKey);
  if (story.voice) Sound.play(story.voice + AUDIO_V);
});

/* ---------------- album ---------------- */
let albumTab = 1;
const GROUP_COLORS = ["#ffd9e8", "#d8f3ee", "#fff0c2", "#e5e0ff", "#ffe2cf"];
function showAlbum() {
  Sound.setMusic("night");
  const n = albumCount();
  $("#albumCount").textContent = `${n} / ${MONSTERS.length}`; // shown left-to-right: "12 / 45"
  requestAnimationFrame(() => { $(".jar-fill").style.width = (n / MONSTERS.length * 100) + "%"; });
  const tabs = $("#albumTabs");
  tabs.innerHTML = "";
  for (let g = 1; g <= 5; g++) {
    const first = MONSTERS.find(m => m.group === g && inAlbum(m.id)) || MONSTERS.find(m => m.group === g);
    const t = document.createElement("button");
    t.className = "tab";
    t.setAttribute("role", "tab");
    t.setAttribute("aria-label", `עמוד ${g}`);
    t.style.setProperty("--tc", GROUP_COLORS[g - 1]);
    t.innerHTML = `<img src="${asset(first.id, "sticker.webp")}" alt="" style="${inAlbum(first.id) ? "" : "filter:brightness(0);opacity:.25"}">`;
    t.addEventListener("click", () => { Sound.sfx("tap"); albumTab = g; renderAlbum(); });
    tabs.append(t);
  }
  const art = document.createElement("button");
  art.className = "tab";
  art.setAttribute("role", "tab");
  art.setAttribute("aria-label", "הציורים שלי");
  art.style.setProperty("--tc", "#fff");
  art.innerHTML = `<svg viewBox="0 0 48 48"><use href="#i-paint"/></svg>`;
  art.addEventListener("click", () => { Sound.sfx("tap"); albumTab = "art"; renderAlbum(); });
  tabs.append(art);
  renderAlbum();
  Sound.say(n ? "album" : "album_empty");
}
function renderAlbum() {
  $$("#albumTabs .tab").forEach((t, i) => t.setAttribute("aria-selected", String(i + 1 === albumTab || (albumTab === "art" && i === 5))));
  const grid = $("#albumGrid");
  grid.innerHTML = "";
  if (albumTab === "art") {
    if (!S.art.length) grid.innerHTML = `<div class="slot art"><svg viewBox="0 0 48 48" style="width:60px;color:#c9ad86"><use href="#i-paint"/></svg></div>`;
    for (const a of [...S.art].reverse()) {
      const s = document.createElement("button");
      s.className = "slot art";
      s.innerHTML = `<img src="${a.data}" alt="ציור">`;
      s.addEventListener("click", () => { viewerArt = a; $("#viewerImg").src = a.data; $("#viewer").hidden = false; });
      grid.append(s);
    }
    return;
  }
  for (const m of MONSTERS.filter(m => m.group === albumTab)) {
    const has = inAlbum(m.id);
    const s = document.createElement("button");
    s.className = "slot" + (has ? " has" : "");
    s.setAttribute("aria-label", has ? m.name : "מדבקה חסרה");
    s.innerHTML = `<img src="${asset(m.id, "sticker.webp")}" alt="" loading="lazy">`;
    s.addEventListener("click", () => {
      if (has) { Sound.sfx("tap"); openEncounter(m, false); }
      else { Sound.sfx("bloop"); s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake"); }
    });
    grid.append(s);
  }
}
$("#viewerClose").addEventListener("click", () => { $("#viewer").hidden = true; });
let viewerArt = null;   // the drawing open in the viewer ("הציורים שלי" in the album)
$("#viewerPrint").addEventListener("click", () => { if (viewerArt) askPrint(viewerArt.data, viewerArt.m); });
$("#viewerTrash").addEventListener("click", () => { if (viewerArt) askDelete(viewerArt); });

/* ---------------- printing a drawing ---------------- */
// First the drawing and the question, on screen and aloud; then it is printed alone on an A4 sheet (kids/printer.js),
// with no name, and with the monster's QR code at the foot when it is a monster the child colored. It is printed in
// its colors: a black-and-white printer turns them into greys by itself.
// The same window asks before a saved drawing is deleted.
let printing = null, deleting = null;
function askFor(data, text, yesLabel, yesIcon) {
  $("#askImg").src = data;
  $("#askText").textContent = text;
  $("#askYes").setAttribute("aria-label", yesLabel);
  $("#askYesIcon").setAttribute("href", yesIcon);
  $("#printAsk").hidden = false;
}
function askPrint(data, monster) {
  printing = { art: data, monster: monster || 0 }; deleting = null;
  askFor(data, "רוצים להדפיס את הציור הזה?", "כן, להדפיס", "#i-print");
  Sound.play(`kids/assets/voice/print_art.mp3${AUDIO_V}`);
}
function askDelete(art) {
  deleting = art; printing = null;
  Sound.stopVoice();
  askFor(art.data, "למחוק את הציור הזה?", "כן, למחוק", "#i-trash");
}
$("#askYes").addEventListener("click", () => {
  Sound.stopVoice();
  Sound.sfx("tap");
  $("#printAsk").hidden = true;
  if (deleting) {
    const i = S.art.indexOf(deleting);
    if (i >= 0) { S.art.splice(i, 1); save(); }
    deleting = viewerArt = null;
    $("#viewer").hidden = true;
    renderAlbum();
  }
  else if (printing) printSheet(printing);
});
$("#askNo").addEventListener("click", () => { Sound.stopVoice(); Sound.sfx("tap"); $("#printAsk").hidden = true; });

/* ---------------- party ---------------- */
function showParty() {
  Sound.setMusic("party");
  const floor = $("#dancefloor");
  floor.innerHTML = "";
  let crew = MONSTERS.filter(m => isFound(m.id));
  if (crew.length < 5) crew = crew.concat(shuffle(MONSTERS.filter(m => !isFound(m.id))).slice(0, 5 - crew.length));
  crew = shuffle(crew).slice(0, 12);
  const rows = crew.length > 6 ? 2 : 1;
  crew.forEach((m, i) => {
    const row = rows === 2 ? (i % 2) : 0;
    const perRow = Math.ceil(crew.length / rows);
    const col = Math.floor(i / rows);
    const d = document.createElement("button");
    d.className = "dancer " + pick(["", "sway", "hop"]);
    d.setAttribute("aria-label", m.name);
    d.style.left = ((col + .5) / perRow * 100) + "%";
    d.style.top = rows === 2 ? (row ? "48%" : "6%") : "22%";
    d.style.height = rows === 2 ? "40%" : "56%";
    d.style.zIndex = row + 1;
    d.style.animationDelay = (-(i % 4) * .254) + "s";
    d.innerHTML = `<img src="${asset(m.id, "sticker.webp")}" alt="">`;
    d.addEventListener("click", () => {
      Sound.sfx("pop", .5);
      const cls = d.className;
      d.className = "dancer spin";
      setTimeout(() => { d.className = cls; }, 900);
    });
    floor.append(d);
  });
  Sound.say("party");
}
function stopParty() { $("#dancefloor").innerHTML = ""; }
$("#tvBtn").addEventListener("click", () => playVideo(pick(GROUP_CLIPS)));

/* ---------------- coloring ---------------- */
const COLORS = ["#ff5a6e", "#ff9a3c", "#ffd23f", "#8ad94b", "#2fbf71", "#3cc8e8", "#3d7bf0", "#8b5cf6", "#ff7eb6", "#a8572c", "#ffffff", "#3b2a1e"];
let colorSel = COLORS[0], colorUndo = [], colorDirty = false;   // dirty: changed since it was last kept
const cc = $("#colorCanvas"), cctx = cc.getContext("2d", { willReadFrequently: true });
function buildPalette(el, onPick, colors) {
  el.innerHTML = "";
  colors.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "swatch";
    b.style.setProperty("--sw", c);
    b.setAttribute("aria-label", "צבע");
    b.setAttribute("aria-pressed", String(i === 0));
    b.addEventListener("click", () => {
      $$(".swatch", el).forEach(x => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      Sound.sfx("tap", .4);
      onPick(c);
    });
    el.append(b);
  });
}
function showColor(arg) {
  Sound.setMusic("night");
  const id = +arg;
  if (byId.has(id)) { openColoring(byId.get(id)); return; }
  $("#colorStudio").hidden = true;
  const grid = $("#colorPick");
  grid.hidden = false;
  grid.innerHTML = "";
  const order = [...MONSTERS.filter(m => isFound(m.id)), ...MONSTERS.filter(m => !isFound(m.id))];
  for (const m of order) {
    const b = document.createElement("button");
    b.setAttribute("aria-label", m.name);
    b.innerHTML = `<img src="${asset(m.id, "coloring.webp")}" alt="" loading="lazy">`;
    b.addEventListener("click", () => { Sound.sfx("tap"); go("color/" + m.id); });
    grid.append(b);
  }
  Sound.say("color");
}
function openColoring(m) {
  $("#colorPick").hidden = true;
  $("#colorStudio").hidden = false;
  buildPalette($("#colorPalette"), c => { colorSel = c; }, COLORS);
  colorSel = COLORS[0];
  colorUndo = [];
  colorDirty = true;
  const img = new Image();
  img.onload = () => {
    cc.width = img.naturalWidth; cc.height = img.naturalHeight;
    cctx.fillStyle = "#fff"; cctx.fillRect(0, 0, cc.width, cc.height);
    cctx.drawImage(img, 0, 0);
    const d = cctx.getImageData(0, 0, cc.width, cc.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const v = (p[i] + p[i + 1] + p[i + 2]) / 3 < 150 ? 30 : 255;
      p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255;
    }
    cctx.putImageData(d, 0, 0);
  };
  img.src = asset(m.id, "coloring.webp");
  cc.dataset.id = m.id;
}
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function floodFill(x, y, rgb) {
  const w = cc.width, h = cc.height;
  const img = cctx.getImageData(0, 0, w, h), p = img.data;
  const at = (x + y * w) * 4;
  const seed = [p[at], p[at + 1], p[at + 2]];
  if (seed[0] < 60 && seed[1] < 60 && seed[2] < 60) return false;
  if (Math.abs(seed[0] - rgb[0]) + Math.abs(seed[1] - rgb[1]) + Math.abs(seed[2] - rgb[2]) < 6) return false;
  const match = i => Math.abs(p[i] - seed[0]) + Math.abs(p[i + 1] - seed[1]) + Math.abs(p[i + 2] - seed[2]) < 40;
  const seen = new Uint8Array(w * h);
  const stack = [[x, y]];
  while (stack.length) {
    let [cx, cy] = stack.pop();
    while (cx > 0 && match(((cx - 1) + cy * w) * 4) && !seen[cx - 1 + cy * w]) cx--;
    let up = false, down = false;
    for (; cx < w; cx++) {
      const k = cx + cy * w, i = k * 4;
      if (seen[k] || !match(i)) break;
      seen[k] = 1;
      p[i] = rgb[0]; p[i + 1] = rgb[1]; p[i + 2] = rgb[2];
      if (cy > 0) { const u = k - w; if (!seen[u] && match(u * 4)) { if (!up) { stack.push([cx, cy - 1]); up = true; } } else up = false; }
      if (cy < h - 1) { const d = k + w; if (!seen[d] && match(d * 4)) { if (!down) { stack.push([cx, cy + 1]); down = true; } } else down = false; }
    }
  }
  cctx.putImageData(img, 0, 0);
  return true;
}
cc.addEventListener("pointerdown", e => {
  const b = cc.getBoundingClientRect();
  const x = Math.floor((e.clientX - b.left) / b.width * cc.width), y = Math.floor((e.clientY - b.top) / b.height * cc.height);
  if (x < 0 || y < 0 || x >= cc.width || y >= cc.height) return;
  const before = cctx.getImageData(0, 0, cc.width, cc.height);
  if (!floodFill(x, y, hexRgb(colorSel))) return;
  colorDirty = true;
  colorUndo.push(before);
  if (colorUndo.length > 12) colorUndo.shift();
  Sound.sfx("splash", .5);
});
$("#colorUndo").addEventListener("click", () => { const d = colorUndo.pop(); if (d) { cctx.putImageData(d, 0, 0); colorDirty = true; Sound.sfx("tap"); } });
$("#colorClose").addEventListener("click", () => { Sound.sfx("tap"); go("living"); });
$("#colorBack").addEventListener("click", () => { Sound.sfx("tap"); go("color"); });
// Printing from the studio keeps the drawing too, once (pressing "done" after it does not keep a second copy),
// and prints the canvas at its full size.
$("#colorPrint").addEventListener("click", () => {
  Sound.sfx("tap");
  if (colorDirty) { saveArt(cc, "color"); colorDirty = false; }
  askPrint(cc.toDataURL("image/jpeg", .92), +cc.dataset.id);
});
$("#colorDone").addEventListener("click", async () => {
  if (colorDirty) saveArt(cc, "color");
  colorDirty = false;
  Sound.sfx("sparkle");
  confetti(40);
  await Sound.say("color_done");
});

function saveArt(canvas, type) {
  // Kept big enough to print on an A4 sheet; twelve of these still fit easily in localStorage.
  const max = 1024, s = Math.min(1, max / Math.max(canvas.width, canvas.height));
  const c = document.createElement("canvas");
  c.width = Math.round(canvas.width * s); c.height = Math.round(canvas.height * s);
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(canvas, 0, 0, c.width, c.height);
  // A colored page remembers its monster, so a print of it carries that monster's QR code.
  S.art.push({ type, ...(type === "color" ? { m: +canvas.dataset.id } : {}), data: c.toDataURL("image/jpeg", .72), at: Date.now() });
  while (S.art.length > 12) S.art.shift();
  save();
}

/* ---------------- who is it? ---------------- */
let who = { score: 0, mode: "shadow", target: null, busy: false };
function showWhois() {
  Sound.setMusic("night");
  who.score = 0;
  $("#whoStars").innerHTML = Array.from({ length: 5 }, () => `<i><svg viewBox="0 0 48 48"><use href="#i-star"/></svg></i>`).join("");
  Sound.say("whois").then(() => { if (current === "whois") whoRound(); });
}
function whoRound() {
  who.busy = false;
  const pool = S.found.length >= 3 ? MONSTERS.filter(m => isFound(m.id)) : MONSTERS;
  who.target = pick(pool);
  who.mode = who.mode === "shadow" ? "voice" : "shadow";
  const others = shuffle(MONSTERS.filter(m => m.id !== who.target.id)).slice(0, 2);
  const stage = $("#whoStage");
  if (who.mode === "shadow") {
    stage.innerHTML = `<img class="who-shadow" src="${asset(who.target.id, "sticker.webp")}" alt="צל של מפלצת">`;
    Sound.say("shadow");
  } else {
    stage.innerHTML = `<button class="who-speaker" aria-label="לשמוע שוב"><svg viewBox="0 0 48 48"><use href="#i-sound"/></svg></button>`;
    const sp = $(".who-speaker", stage);
    const playIt = () => { sp.classList.add("playing"); Sound.play(monsterVoice(who.target)).then(() => sp.classList.remove("playing")); };
    sp.addEventListener("click", playIt);
    playIt();
  }
  const ch = $("#whoChoices");
  ch.innerHTML = "";
  for (const m of shuffle([who.target, ...others])) {
    const b = document.createElement("button");
    b.setAttribute("aria-label", m.name);
    b.innerHTML = `<img src="${asset(m.id, "sticker.webp")}" alt="">`;
    b.addEventListener("click", () => whoAnswer(m, b));
    ch.append(b);
  }
}
async function whoAnswer(m, b) {
  if (who.busy) return;
  if (m.id !== who.target.id) {
    Sound.sfx("bloop");
    b.classList.add("wrong");
    Sound.say("wrong");
    return;
  }
  who.busy = true;
  b.classList.add("right");
  const sh = $(".who-shadow");
  if (sh) sh.classList.add("reveal");
  Sound.sfx("sparkle");
  const r = b.getBoundingClientRect();
  sparkles(r.left + r.width / 2, r.top + r.height / 2, 14);
  who.score++;
  $$("#whoStars i").forEach((s, i) => s.classList.toggle("on", i < who.score));
  await Sound.say("right");
  if (current !== "whois") return;
  if (who.score >= 5) {
    Sound.sfx("fanfare");
    confetti(90);
    await wait(2600);
    if (current === "whois") showWhois();
  } else {
    await wait(500);
    if (current === "whois") whoRound();
  }
}

/* ---------------- draw a new monster ---------------- */
const dc = $("#drawCanvas"), dctx = dc.getContext("2d");
const DRAW_COLORS = ["#3b2a1e", "#ff5a6e", "#ff9a3c", "#ffd23f", "#2fbf71", "#3cc8e8", "#3d7bf0", "#8b5cf6", "#ff7eb6", "#a8572c", "#9aa0a6", "#ffffff"];
let drawSel = DRAW_COLORS[0], drawBig = false, eyeMode = false, drawUndo = [], stroke = null;
function showDraw() {
  Sound.setMusic("night");
  buildPalette($("#drawPalette"), c => { drawSel = c; setEye(false); }, DRAW_COLORS);
  drawSel = DRAW_COLORS[0];
  sizeDrawCanvas();
  Sound.say("draw");
}
function sizeDrawCanvas() {
  const wrap = $("#drawScreen .canvas-wrap");
  let w = Math.max(200, wrap.clientWidth), h = Math.max(200, wrap.clientHeight);
  // A sheet that is already in use never shrinks (leaving full screen, say), so nothing drawn is cut off.
  if (dc.dataset.ready) { w = Math.max(w, dc.width); h = Math.max(h, dc.height); }
  if (dc.width === Math.round(w) && dc.height === Math.round(h)) return;
  const keep = dc.dataset.ready ? dctx.getImageData(0, 0, dc.width, dc.height) : null;
  dc.width = Math.round(w); dc.height = Math.round(h);
  dctx.fillStyle = "#fff"; dctx.fillRect(0, 0, dc.width, dc.height);
  if (keep) dctx.putImageData(keep, 0, 0);
  dc.dataset.ready = "1";
}
function setEye(on) { eyeMode = on; $("#drawEye").setAttribute("aria-pressed", String(on)); }
function drawPoint(e) {
  const b = dc.getBoundingClientRect();
  return { x: (e.clientX - b.left) / b.width * dc.width, y: (e.clientY - b.top) / b.height * dc.height };
}
function stampEye(x, y) {
  const r = Math.min(dc.width, dc.height) * .07;
  dctx.fillStyle = "#fff"; dctx.strokeStyle = "#3b2a1e"; dctx.lineWidth = r * .14;
  dctx.beginPath(); dctx.arc(x, y, r, 0, Math.PI * 2); dctx.fill(); dctx.stroke();
  const ox = (Math.random() - .5) * r * .6, oy = (Math.random() - .5) * r * .6;
  dctx.fillStyle = "#3b2a1e";
  dctx.beginPath(); dctx.arc(x + ox, y + oy, r * .45, 0, Math.PI * 2); dctx.fill();
  dctx.fillStyle = "#fff";
  dctx.beginPath(); dctx.arc(x + ox + r * .15, y + oy - r * .15, r * .13, 0, Math.PI * 2); dctx.fill();
}
dc.addEventListener("pointerdown", e => {
  dc.setPointerCapture(e.pointerId);
  drawUndo.push(dctx.getImageData(0, 0, dc.width, dc.height));
  if (drawUndo.length > 15) drawUndo.shift();
  const p = drawPoint(e);
  if (eyeMode) { stampEye(p.x, p.y); Sound.sfx("pop", .4); return; }
  stroke = p;
  dctx.strokeStyle = drawSel; dctx.fillStyle = drawSel;
  dctx.lineCap = dctx.lineJoin = "round";
  dctx.lineWidth = Math.min(dc.width, dc.height) * (drawBig ? .045 : .016);
  dctx.beginPath(); dctx.arc(p.x, p.y, dctx.lineWidth / 2, 0, Math.PI * 2); dctx.fill();
});
dc.addEventListener("pointermove", e => {
  if (!stroke) return;
  const p = drawPoint(e);
  dctx.beginPath();
  dctx.moveTo(stroke.x, stroke.y);
  dctx.quadraticCurveTo(stroke.x, stroke.y, (stroke.x + p.x) / 2, (stroke.y + p.y) / 2);
  dctx.lineTo(p.x, p.y);
  dctx.stroke();
  stroke = p;
});
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) dc.addEventListener(ev, () => { stroke = null; });
$("#drawSize").addEventListener("click", () => { drawBig = !drawBig; setEye(false); $("#drawSize .dot-size").classList.toggle("big", drawBig); Sound.sfx("tap"); });
$("#drawEye").addEventListener("click", () => { setEye(!eyeMode); Sound.sfx("tap"); });
$("#drawUndo").addEventListener("click", () => { const d = drawUndo.pop(); if (d) { dctx.putImageData(d, 0, 0); Sound.sfx("tap"); } });
$("#drawClear").addEventListener("click", () => {
  drawUndo.push(dctx.getImageData(0, 0, dc.width, dc.height));
  dctx.fillStyle = "#fff"; dctx.fillRect(0, 0, dc.width, dc.height);
  Sound.sfx("bloop");
});
// Leave without saving: the page is wiped so the next visit starts on a clean sheet.
$("#drawClose").addEventListener("click", () => {
  drawUndo = [];
  dctx.fillStyle = "#fff"; dctx.fillRect(0, 0, dc.width, dc.height);
  Sound.sfx("tap");
  go("living");
});
$("#drawDone").addEventListener("click", async () => {
  saveArt(dc, "draw");
  Sound.sfx("sparkle");
  confetti(60);
  await Sound.say("draw_done");
});
addEventListener("resize", () => {
  if (current === "draw") sizeDrawCanvas();
  if (current === "house") setXform(houseFit(), false);
  if (current === "room" && roomKey) { const r = roomOf(roomKey); setXform(fitRect({ x: r.x - 1, y: r.y - 2, w: r.w + 2, h: r.h + 4 }, 8), false); }
});

/* ---------------- bar & parents ---------------- */
for (const b of $$("[data-go]")) b.addEventListener("click", () => { Sound.sfx("tap"); go(b.dataset.go); });
$("#muteBtn").addEventListener("click", () => { S.muted = !S.muted; save(); Sound.applyMute(); });

let lockTimer = null;
const lock = $("#lockBtn");
lock.addEventListener("pointerdown", () => {
  lock.classList.add("holding");
  lockTimer = setTimeout(() => { lock.classList.remove("holding"); openParents(); }, 2400);
});
for (const ev of ["pointerup", "pointerleave", "pointercancel"]) lock.addEventListener(ev, () => { clearTimeout(lockTimer); lock.classList.remove("holding"); });
lock.addEventListener("contextmenu", e => e.preventDefault());

function openParents() {
  Sound.stopVoice();
  for (const c of $$("[data-gender]")) c.setAttribute("aria-pressed", String(c.dataset.gender === S.gender));
  $("#musicToggle").textContent = S.music ? "פועלת" : "כבויה";
  $("#musicToggle").setAttribute("aria-pressed", String(S.music));
  const art = $("#parentsArt");
  art.innerHTML = S.art.length ? "" : `<span class="empty">עוד אין ציורים.</span>`;
  S.art.forEach((a, i) => {
    const l = document.createElement("a");
    l.href = a.data;
    l.download = `nur-monsters-${a.type}-${i + 1}.jpg`;
    l.innerHTML = `<img src="${a.data}" alt="ציור ${i + 1}">`;
    art.append(l);
  });
  $("#parents").hidden = false;
}
for (const c of $$("[data-gender]")) c.addEventListener("click", () => { S.gender = c.dataset.gender; save(); openParents(); });
$("#musicToggle").addEventListener("click", () => { S.music = !S.music; save(); Sound.setMusic(Sound.musicName); openParents(); });
$("#parentsClose").addEventListener("click", () => { $("#parents").hidden = true; });
$("#resetBtn").addEventListener("click", () => {
  if (!confirm("למחוק את כל המדבקות והציורים שנאספו במכשיר הזה?")) return;
  S.found = []; S.art = []; save();
  $("#parents").hidden = true;
  updateBadge();
  go("house");
  route();
});

// A fresh hunt: the monsters hide again, while the child's drawings stay.
$("#restartBtn").addEventListener("click", () => {
  Sound.sfx("tap");
  if (!S.found.length || !confirm("להתחיל חיפוש חדש? כל המפלצות יתחבאו שוב, והציורים נשמרים.")) return;
  S.found = []; save();
  updateBadge();
  go("house");
  route();
});

/* ---------------- start ---------------- */
// Browsers start audio only after a touch, so a reload straight into the house picks the music up on the first tap.
addEventListener("pointerdown", () => {
  if (Sound.musicName && Sound.music.paused && !S.muted && S.music && $("#videoBox").hidden) Sound.setMusic(Sound.musicName);
}, true);
Sound.init();
buildHouse();
updateBadge();
Sound.applyMute();
addEventListener("hashchange", route);
// Every visit starts in the yard, in front of the door, even when the address names a room (a reload, a saved link).
// Only the way back from the game or the monster book (their home buttons, the book's colouring links) keeps its room.
if (location.hash && !/(visit|book)\.html/.test(document.referrer)) history.replaceState(null, "", location.pathname + location.search);
route();
