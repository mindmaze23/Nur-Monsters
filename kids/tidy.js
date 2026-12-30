"use strict";
/* "Garbonit's room": ten garments are hidden around the messy kids' room, each half behind something (the bean bag, the
   toy box, the curtain, a drawer). The child finds one with a tap, and a folding table opens: Garbonit says what to do,
   an arrow shows which way, and the child folds it by dragging, two or three folds a garment. A folded garment lands on
   the shelf; when all ten are there, Garbonit dances. Nothing is ever lost and there is no clock. */
const $ = s => document.querySelector(s);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const PARAMS = new URLSearchParams(location.search);
const QUIET = PARAMS.has("mute"), DEBUG = PARAMS.has("debug");
const COUNT = 10;

/* ---------------- the room ---------------- */
// Hiding places, in pixels of the 1280x720 room picture: x, y the middle of the garment, w its width, r its tilt, and
// the thing it hides behind (a polygon, or an ellipse e: [cx, cy, rx, ry]), cut out of the room and laid over it.
const SPOTS = [
  { k: "beanbag", x: 92, y: 497, w: 112, r: -15, p: [[10, 560], [30, 500], [90, 478], [170, 480], [230, 520], [242, 580], [220, 615], [120, 622], [20, 612]] },
  { k: "teddy", x: 250, y: 384, w: 100, r: 12, p: [[212, 425], [222, 388], [255, 372], [292, 386], [302, 420], [316, 470], [302, 502], [240, 503], [203, 482]] },
  { k: "toybox", x: 1052, y: 472, w: 112, r: -20, p: [[1035, 468], [1250, 456], [1270, 470], [1266, 602], [1040, 602]] },
  { k: "topbunk", x: 975, y: 208, w: 112, r: -4, p: [[900, 222], [1110, 222], [1110, 250], [900, 250]] },
  { k: "basket", x: 412, y: 370, w: 72, r: 0, p: [[384, 378], [442, 374], [442, 425], [386, 427]] },
  { k: "door", x: 282, y: 330, w: 92, r: 80, p: [[290, 118], [386, 122], [386, 452], [292, 447]] },
  { k: "drawer", x: 592, y: 392, w: 120, r: 5, p: [[512, 395], [674, 390], [674, 430], [514, 432]] },
  { k: "chair", x: 832, y: 322, w: 86, r: -8, p: [[793, 330], [872, 330], [870, 392], [795, 392]] },
  { k: "curtain", x: 846, y: 236, w: 80, r: 15, p: [[752, 74], [834, 74], [832, 300], [795, 302], [762, 250]] },
  { k: "rug", x: 312, y: 585, w: 110, r: 28, p: [[292, 560], [302, 530], [332, 505], [382, 488], [402, 522], [362, 602], [332, 642], [300, 612]] },
  { k: "ball", x: 300, y: 606, w: 90, r: -10, e: [292, 640, 44, 42] },
  { k: "book", x: 462, y: 630, w: 115, r: 8, p: [[372, 668], [470, 636], [552, 660], [547, 702], [470, 708], [378, 692]] },
  { k: "train", x: 1010, y: 622, w: 120, r: -3, p: [[912, 628], [1112, 630], [1112, 676], [912, 674]] },
  { k: "plant", x: 232, y: 140, w: 76, r: 10, e: [228, 132, 36, 30] },
  { k: "pot", x: 396, y: 92, w: 76, r: -12, p: [[358, 80], [402, 80], [400, 108], [360, 108]] },
  { k: "dog", x: 1098, y: 350, w: 86, r: -15, e: [1090, 330, 46, 46] },
  { k: "lamp", x: 548, y: 300, w: 80, r: 10, p: [[507, 240], [565, 240], [560, 280], [548, 283], [552, 318], [524, 318], [528, 283], [512, 280]] },
  { k: "dino", x: 232, y: 498, w: 76, r: -25, e: [232, 478, 36, 32] },
  { k: "car", x: 775, y: 645, w: 80, r: 12, e: [775, 678, 38, 22] },
  { k: "blanket", x: 1128, y: 318, w: 86, r: 20, p: [[1110, 150], [1200, 146], [1242, 200], [1238, 330], [1205, 345], [1175, 300], [1130, 250]] },
  { k: "tent", x: 128, y: 466, w: 90, r: -8, p: [[150, 300], [215, 470], [200, 500], [170, 495], [150, 420]] },
  { k: "blocks", x: 628, y: 545, w: 80, r: -5, p: [[556, 505], [612, 505], [612, 568], [556, 568]] },
];
const PX = x => `${x / 12.8}%`, PY = y => `${y / 7.2}%`;
// Two hiding places go in the same round only if neither one's cover would fall over the other's garment.
const coverBox = s => s.e ? [s.e[0] - s.e[2], s.e[1] - s.e[3], s.e[0] + s.e[2], s.e[1] + s.e[3]]
  : [Math.min(...s.p.map(q => q[0])), Math.min(...s.p.map(q => q[1])), Math.max(...s.p.map(q => q[0])), Math.max(...s.p.map(q => q[1]))];
const itemBox = s => { const r = s.w * .45; return [s.x - r, s.y - r, s.x + r, s.y + r]; };
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const apart = (s, o) => !hit(itemBox(s), coverBox(o)) && !hit(itemBox(o), coverBox(s));
function chooseSpots(n) {
  let best = [];
  for (let tries = 0; tries < 60 && best.length < n; tries++) {
    const out = [];
    for (const s of shuffle(SPOTS)) if (out.length < n && out.every(o => apart(s, o))) out.push(s);
    if (out.length > best.length) best = out;
  }
  return best;
}

/* ---------------- the clothes and how each one folds ---------------- */
// A fold: d is the side that flips over (left, right, bottom, top), a where the fold line is, as a fraction of the
// garment laid flat, and say the line Garbonit says for it.
const SLEEVES = a => [{ d: "left", a, say: "sleeve" }, { d: "right", a: 1 - a, say: "sleeve2" }, { d: "bottom", a: .5, say: "halfup" }];
const CLOTHES = {
  tshirt:   { name: "חולצה", folds: SLEEVES(.32) },
  sweater:  { name: "סוודר", folds: SLEEVES(.3) },
  pajama:   { name: "חולצת פיג׳מה", folds: SLEEVES(.32) },
  trousers: { name: "מכנסיים", folds: [{ d: "left", a: .5, say: "halfside" }, { d: "bottom", a: .5, say: "halfup" }, { d: "bottom", a: .25, say: "again" }] },
  dress:    { name: "שמלה", folds: [{ d: "left", a: .5, say: "halfside" }, { d: "bottom", a: .5, say: "halfup" }, { d: "bottom", a: .25, say: "again" }] },
  shorts:   { name: "מכנסיים קצרים", folds: [{ d: "left", a: .5, say: "halfside" }, { d: "bottom", a: .5, say: "halfup" }] },
  skirt:    { name: "חצאית", folds: [{ d: "left", a: .5, say: "halfside" }, { d: "bottom", a: .5, say: "halfup" }] },
  socks:    { name: "גרביים", folds: [{ d: "left", a: .5, say: "sock" }, { d: "bottom", a: .5, say: "halfup" }] },
  scarf:    { name: "צעיף", folds: [{ d: "left", a: .5, say: "halfside" }, { d: "right", a: .75, say: "again" }] },
};
const LINES = {
  drag: "גוררים לפי החץ, ומקפלים!", sleeve: "קודם מקפלים את השרוול לאמצע", sleeve2: "עכשיו את השרוול השני",
  halfup: "עכשיו מקפלים לחצי, מלמטה למעלה", halfside: "מקפלים לחצי, מצד לצד", sock: "שמים גרב על גרב", again: "ועוד פעם לחצי!",
};
const src = k => `kids/assets/tidy/${k}.webp?v=2`;

/* ---------------- sound ---------------- */
const APP_KEY = "nur-kids.v1", KEY = "nur-kids.tidy";
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const S = read(KEY);
const save = () => { if (!QUIET) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
let muted = QUIET || !!read(APP_KEY).muted;
const sfx = (name, vol = .6) => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = vol; a.play().catch(() => {}); };
const music = new Audio("kids/assets/music/party.mp3");
music.loop = true; music.volume = .08; music.muted = muted;
let voice = null, voiceDone = null;
const talkers = () => [$("#garb"), $("#foldGarb")];
function stopVoice() {
  if (voice) { voice.pause(); voice = null; }
  talkers().forEach(t => t.classList.remove("talk"));
  if (voiceDone) { const d = voiceDone; voiceDone = null; d(); }
}
// Garbonit says one of her lines (media/tidy/NAME.mp3); resolves when she has finished, or soon when muted.
function say(name) {
  stopVoice();
  if (muted) return new Promise(r => setTimeout(r, 350));
  const a = voice = new Audio(`media/tidy/${name}.mp3?v=1`);
  talkers().forEach(t => t.classList.add("talk"));
  return new Promise(res => {
    voiceDone = res;
    const end = () => { if (voice === a) { voice = null; talkers().forEach(t => t.classList.remove("talk")); } if (voiceDone === res) voiceDone = null; res(); };
    a.onended = end; a.onerror = end;
    a.play().catch(end);
  });
}
function setMuted(on) {
  muted = on; music.muted = on; $("#dance").muted = on;
  if (on) stopVoice();
  $("#muteBtn").setAttribute("aria-pressed", on);
  $("#muteBtn").setAttribute("aria-label", on ? "להפעיל צליל" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...read(APP_KEY), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => setMuted(!muted));
setMuted(muted);
if (DEBUG) document.body.classList.add("debug");

/* ---------------- a round ---------------- */
let items = [], folded = 0, firstFold = true, lastFind = 0, lastHint = 0, playing = false;
const mk = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

function buildRound() {
  $("#items").innerHTML = ""; $("#covers").innerHTML = ""; $("#fx").innerHTML = "";
  const kinds = Object.keys(CLOTHES);
  const ALL = PARAMS.has("all");   // ?all lays a garment in every hiding place, to check them
  const types = ALL ? SPOTS.map((_, i) => kinds[i % kinds.length]) : [...shuffle(kinds), pick(kinds)].slice(0, COUNT);
  items = (ALL ? SPOTS : chooseSpots(COUNT)).map((s, i) => {
    const type = types[i];
    const hue = types.indexOf(type) < i ? 130 + Math.floor(Math.random() * 100) : 0;   // a second one of a kind, in another colour
    const el = mk("button", "item");
    el.style.cssText = `left:${PX(s.x)};top:${PY(s.y)};width:${PX(s.w)};rotate:${s.r}deg;--hue:${hue}deg`;
    el.setAttribute("aria-label", CLOTHES[type].name);
    el.innerHTML = `<img src="${src(type)}" alt="" draggable="false">`;
    el.addEventListener("click", () => find(i));
    $("#items").append(el);
    const cover = mk("img", "cover");
    cover.src = "kids/assets/tidy/room.webp?v=1"; cover.alt = ""; cover.draggable = false;
    cover.style.clipPath = s.e ? `ellipse(${PX(s.e[2])} ${PY(s.e[3])} at ${PX(s.e[0])} ${PY(s.e[1])})`
      : `polygon(${s.p.map(([x, y]) => `${PX(x)} ${PY(y)}`).join(",")})`;
    $("#covers").append(cover);
    return { i, spot: s, type, hue, el, found: false };
  });
  folded = 0; firstFold = true;
  $("#shelf").innerHTML = Array.from({ length: COUNT }, () => `<span class="slot"></span>`).join("");
  $("#shelf").hidden = false;
  lastFind = lastHint = performance.now();
}
function sparkles(x, y, n = 12) {
  for (let k = 0; k < n; k++) {
    const s = mk("i", "sparkle");
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 60;
    s.style.cssText = `left:${x};top:${y};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
    $("#fx").append(s);
    setTimeout(() => s.remove(), 950);
  }
}
function find(i) {
  const it = items[i];
  if (!it || it.found || !playing || current) return;
  it.found = true;
  lastFind = performance.now();
  it.el.classList.add("found");
  sfx("sparkle", .5);
  sparkles(PX(it.spot.x), PY(it.spot.y));
  setTimeout(() => openFold(it), 450);
}

/* ---------------- the folding table ---------------- */
let current = null;   // { it, step, paper, region, pw, ph, s, flap, arrow }
const stage = $("#foldStage");

function openFold(it) {
  $("#fold").hidden = false;
  stage.innerHTML = "";
  const img = new Image();
  img.src = src(it.type); img.alt = CLOTHES[it.type].name; img.draggable = false;
  const paper = mk("div", "paper");
  const base = mk("div", "fl"); base.append(img); paper.append(base);
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg"); arrow.classList.add("arrow"); paper.append(arrow);
  paper.style.filter = `hue-rotate(${it.hue}deg) drop-shadow(0 6px 4px #0003)`;
  stage.append(paper);
  current = { it, step: -1, paper, arrow, region: { x0: 0, x1: 1, y0: 0, y1: 1 }, pw: 0, ph: 0, s: 1, flap: null, t: 0 };
  $("#foldDots").innerHTML = CLOTHES[it.type].folds.map(() => "<i></i>").join("");
  const go = () => { size(); nextStep(); };
  img.complete ? go() : img.addEventListener("load", go, { once: true });
  (async () => {
    await say(it.type);
    if (current?.it !== it) return;
    if (firstFold) { firstFold = false; $("#foldSay").textContent = LINES.drag; await say("drag"); }
    if (current?.it === it && current.step === 0) sayStep();
  })();
}
function size() {
  const c = current, b = { width: stage.clientWidth, height: stage.clientHeight };   // not the rect: the card may still be zooming in
  const ar = c.paper.querySelector("img").naturalWidth / c.paper.querySelector("img").naturalHeight || 1.3;
  c.pw = Math.min(b.width * .72, b.height * .72 * ar); c.ph = c.pw / ar;
  Object.assign(c.paper.style, { width: c.pw + "px", height: c.ph + "px" });
  c.arrow.setAttribute("viewBox", `0 0 ${c.pw} ${c.ph}`);
  place();
}
// Keep what is left of the garment in the middle of the table, a little bigger as it gets smaller.
function place() {
  const c = current, r = c.region, b = { width: stage.clientWidth, height: stage.clientHeight };
  c.s = Math.max(1, Math.min(1.5, b.width * .7 / ((r.x1 - r.x0) * c.pw), b.height * .7 / ((r.y1 - r.y0) * c.ph)));
  const tx = -((r.x0 + r.x1) / 2 - .5) * c.pw * c.s, ty = -((r.y0 + r.y1) / 2 - .5) * c.ph * c.s;
  c.paper.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(${c.s})`;
}
const pc = v => `${(v * 100).toFixed(2)}%`;
function nextStep() {
  const c = current, folds = CLOTHES[c.it.type].folds;
  c.step++;
  [...$("#foldDots").children].forEach((d, k) => d.classList.toggle("on", k < c.step));
  if (c.step >= folds.length) return doneFolding();
  const f = folds[c.step];
  // Wrap what the garment looks like now in two copies: the part that stays, and the flap that turns over the line.
  const cur = c.paper.querySelector(":scope > .fl");
  const keep = mk("div", "fl"), flap = mk("div", "fl flap"), wrap = mk("div", "fl");
  flap.append(cur.cloneNode(true)); keep.append(cur); wrap.append(keep, flap);
  wrap.style.perspective = `${Math.round(c.pw * 3)}px`;
  c.paper.insertBefore(wrap, c.arrow);
  const a = f.a;
  if (f.d === "left") { keep.style.clipPath = `inset(0 0 0 ${pc(a)})`; flap.style.clipPath = `inset(0 ${pc(1 - a)} 0 0)`; flap.style.transformOrigin = `${pc(a)} 50%`; }
  if (f.d === "right") { keep.style.clipPath = `inset(0 ${pc(1 - a)} 0 0)`; flap.style.clipPath = `inset(0 0 0 ${pc(a)})`; flap.style.transformOrigin = `${pc(a)} 50%`; }
  if (f.d === "bottom") { keep.style.clipPath = `inset(0 0 ${pc(1 - a)} 0)`; flap.style.clipPath = `inset(${pc(a)} 0 0 0)`; flap.style.transformOrigin = `50% ${pc(a)}`; }
  if (f.d === "top") { keep.style.clipPath = `inset(${pc(a)} 0 0 0)`; flap.style.clipPath = `inset(0 0 ${pc(1 - a)} 0)`; flap.style.transformOrigin = `50% ${pc(a)}`; }
  c.flap = flap; c.t = 0; c.fold = f;
  drawArrow();
  if (c.step > 0) sayStep();
}
function sayStep() {
  const c = current; if (!c || !c.fold) return;
  $("#foldSay").textContent = LINES[c.fold.say];
  say(c.fold.say);
}
function turn(t) {
  const c = current, f = c.fold;
  c.t = t;
  const deg = 180 * t;
  c.flap.style.transform = f.d === "left" ? `rotateY(${deg}deg)` : f.d === "right" ? `rotateY(${-deg}deg)` : f.d === "bottom" ? `rotateX(${deg}deg)` : `rotateX(${-deg}deg)`;
  c.flap.classList.toggle("back", t > .5);
}
// The arrow arcs from the middle of the flap to where it will land.
function drawArrow() {
  const c = current, f = c.fold, r = c.region, W = c.pw, H = c.ph;
  let x1, y1, x2, y2, qx, qy, nx = 0, ny = 0;
  if (f.d === "left" || f.d === "right") {
    const from = f.d === "left" ? (r.x0 + f.a) / 2 : (f.a + r.x1) / 2, to = 2 * f.a - from, y = (r.y0 + r.y1) / 2;
    [x1, y1, x2, y2] = [from * W, y * H, to * W, y * H];
    qx = (x1 + x2) / 2; qy = y1 - Math.abs(x2 - x1) * .55; nx = f.d === "left" ? 10 : -10;
  } else {
    const from = f.d === "bottom" ? (f.a + r.y1) / 2 : (r.y0 + f.a) / 2, to = 2 * f.a - from, x = (r.x0 + r.x1) / 2;
    [x1, y1, x2, y2] = [x * W, from * H, x * W, to * H];
    qy = (y1 + y2) / 2; qx = x1 + Math.abs(y2 - y1) * .55; ny = f.d === "bottom" ? -10 : 10;
  }
  // The arrowhead points along the curve's last stretch.
  const ang = Math.atan2(y2 - qy, x2 - qx), L = 34 / c.s;
  const hp = (da) => `${x2 + Math.cos(ang + Math.PI + da) * L},${y2 + Math.sin(ang + Math.PI + da) * L}`;
  c.arrow.style.setProperty("--nx", nx + "px"); c.arrow.style.setProperty("--ny", ny + "px");
  c.arrow.innerHTML = `<g><path class="under" d="M${x1},${y1} Q${qx},${qy} ${x2},${y2}" style="stroke-width:${20 / c.s}"/><path d="M${x1},${y1} Q${qx},${qy} ${x2},${y2}" style="stroke-width:${11 / c.s}"/><polygon class="head" points="${x2},${y2} ${hp(.55)} ${hp(-.55)}" style="stroke-width:${7 / c.s}"/></g>`;
}
// Dragging: only the push along the arrow counts, up to twice the flap's width for a whole fold.
let drag = null;
stage.addEventListener("pointerdown", e => {
  if (!current?.fold || current.busy) return;
  drag = { x: e.clientX, y: e.clientY };
  stage.setPointerCapture(e.pointerId);
  stage.classList.add("dragging");
  current.flap.classList.remove("anim");
});
stage.addEventListener("pointermove", e => {
  if (!drag || !current?.fold) return;
  const c = current, f = c.fold, r = c.region;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  const push = f.d === "left" ? dx : f.d === "right" ? -dx : f.d === "bottom" ? -dy : dy;
  const flapW = (f.d === "left" ? f.a - r.x0 : f.d === "right" ? r.x1 - f.a : f.d === "bottom" ? r.y1 - f.a : f.a - r.y0) * (f.d === "left" || f.d === "right" ? c.pw : c.ph) * c.s;
  turn(Math.max(0, Math.min(1, push / Math.max(40, flapW * 1.6))));
});
const letGo = () => {
  if (!drag) return;
  drag = null; stage.classList.remove("dragging");
  if (!current?.fold) return;
  current.t > .4 ? finishTurn() : (current.flap.classList.add("anim"), turn(0));
};
stage.addEventListener("pointerup", letGo);
stage.addEventListener("pointercancel", letGo);
function finishTurn() {
  const c = current, f = c.fold, r = c.region;
  c.busy = true;
  c.flap.classList.add("anim"); turn(1);
  c.arrow.innerHTML = "";
  sfx("tap", .5);
  // What is left after the fold: the part that stayed, joined by the flap's mirror image.
  if (f.d === "left") { r.x1 = Math.max(r.x1, 2 * f.a - r.x0); r.x0 = f.a; }
  if (f.d === "right") { r.x0 = Math.min(r.x0, 2 * f.a - r.x1); r.x1 = f.a; }
  if (f.d === "bottom") { r.y0 = Math.min(r.y0, 2 * f.a - r.y1); r.y1 = f.a; }
  if (f.d === "top") { r.y1 = Math.max(r.y1, 2 * f.a - r.y0); r.y0 = f.a; }
  c.fold = null;
  setTimeout(() => { if (current !== c) return; c.busy = false; place(); nextStep(); }, 420);
}
async function doneFolding() {
  const c = current;
  $("#foldSay").textContent = "איזה יופי!";
  sfx("pop", .6);
  folded++;
  const slot = $("#shelf").children[folded - 1];
  slot.innerHTML = `<img src="${src(c.it.type)}" alt="${CLOTHES[c.it.type].name}" style="--hue:${c.it.hue}deg">`;
  slot.classList.add("full");
  await say(pick(["praise1", "praise2", "praise3"]));
  if (current !== c) return;
  c.paper.classList.add("folded-pop");
  setTimeout(() => {
    if (current !== c) return;
    current = null;
    $("#fold").hidden = true;
    $("#foldSay").textContent = "";
    lastFind = performance.now();
    if (folded >= COUNT) finish();
  }, 480);
}

/* ---------------- start, hints and the end ---------------- */
function confetti() {
  const colours = ["#ff7eb6", "#ffd36b", "#7ad7c6", "#8fb8ff", "#ff9a5a"];
  for (let k = 0; k < 70; k++) {
    const c = mk("i", "confetti");
    c.style.cssText = `left:${Math.random() * 100}%;background:${pick(colours)};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .8}s`;
    $("#stage").append(c);
    setTimeout(() => c.remove(), 5000);
  }
}
async function finish() {
  playing = false;
  S.rounds = (S.rounds || 0) + 1; save();
  sfx("fanfare", .5);
  confetti();
  await say("end");
  $("#done").hidden = false;
  const v = $("#dance"); v.muted = muted; v.currentTime = 0; v.play().catch(() => {});
}
function start() {
  $("#start").hidden = true; $("#done").hidden = true;
  $("#dance").pause();
  buildRound();
  playing = true;
  if (!muted) music.play().catch(() => {});
  say("intro");
}
$("#goBtn").addEventListener("click", start);
$("#againBtn").addEventListener("click", start);
$("#garb").addEventListener("click", () => { if (playing && !current) hint(true); });
function hint(asked) {
  lastHint = performance.now();
  const left = items.filter(it => !it.found);
  if (!left.length) return;
  say("hint");
  const it = pick(left);
  it.el.classList.remove("twinkle"); void it.el.offsetWidth; it.el.classList.add("twinkle");
  if (asked) sparkles(PX(it.spot.x), PY(it.spot.y), 6);
}
// If nothing has been found for a while, Garbonit nudges, and one garment twinkles.
setInterval(() => {
  const now = performance.now();
  if (playing && !current && now - lastFind > 22000 && now - lastHint > 22000) hint(false);
}, 1000);
addEventListener("resize", () => { if (current) { size(); if (current.fold) drawArrow(); } });

// For checks: ?debug outlines the hiding places; __tidy finds and folds without a mouse.
window.__tidy = {
  get items() { return items; }, get current() { return current; }, get folded() { return folded; },
  start, find, fold: () => { if (current?.fold && !current.busy) { turn(1); finishTurn(); } },
};
if (PARAMS.has("go")) start();
