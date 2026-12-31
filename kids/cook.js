"use strict";
/* Rivoni's kitchen: pick a recipe from the cookbook, then Rivoni (monster 18, the golden pastry with the pink cream
   swirl) leads it step by step in his own voice. Ingredients are dragged from the shelves into the bowl, the bowl is
   stirred in circles, the batter poured into the pan, the pancake flicked over. A wrong ingredient bounces back and
   Rivoni corrects it kindly; nothing is ever lost. At the end the dish is decorated, Rivoni tastes it and dances, and a
   recipe card is printed (cook-card.html) to cook it for real with a grown-up. Recipes: kids/cook-data.js.
   The other recipes add a knife on the board, a rolling pin, balls of dough tapped onto the tray, the oven (drawn in
   the kitchen picture) and the blender, which runs while it is held down. */
const $ = s => document.querySelector(s);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PARAMS = new URLSearchParams(location.search);
const QUIET = PARAMS.has("mute");
const img = k => `kids/assets/cook/${k}.webp?v=1`;
const KEY = "nur-kids.cook", APP_KEY = "nur-kids.v1";
const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const S = read(KEY); S.made ||= {}; S.deco ||= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };

/* ---------------- sound and Rivoni's voice ---------------- */
let muted = QUIET || !!read(APP_KEY).muted;
const sfx = (name, vol = .6) => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = vol; a.play().catch(() => {}); };
let voice = null, voiceDone = null;
// Rivoni says one of his lines (media/cook/NAME.mp3); resolves when he has finished (or at once when muted).
function say(name) {
  stopVoice();
  if (!name) return Promise.resolve();
  if (muted) return wait(500);
  const a = voice = new Audio(`media/cook/${name}.mp3?v=1`);
  $("#rivoni").classList.add("talk");
  return new Promise(res => {
    voiceDone = res;
    const end = () => { if (voice === a) { voice = null; $("#rivoni").classList.remove("talk"); } res(); };
    a.onended = end; a.onerror = end;
    a.play().catch(end);
  });
}
function stopVoice() {
  if (voice) { voice.pause(); voice = null; }
  $("#rivoni").classList.remove("talk");
  if (voiceDone) { voiceDone(); voiceDone = null; }
}
let actx = null, sizzle = null;
// The pan sizzles while something cooks: soft filtered noise, made here.
function setSizzle(on, freq = 3200, vol = .05) {
  if (muted && on) return;
  if (on && !sizzle) {
    try {
      actx ||= new AudioContext();
      const buf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .02 ? 1 : .35);
      const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = actx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = .7;
      const g = actx.createGain(); g.gain.value = vol;
      src.connect(f).connect(g).connect(actx.destination); src.start();
      sizzle = { src, g };
    } catch { /* no audio */ }
  } else if (!on && sizzle) { sizzle.src.stop(); sizzle = null; }
}
function setMuted(on) {
  muted = on;
  if (on) { stopVoice(); setSizzle(false); }
  $("#muteBtn").setAttribute("aria-pressed", on);
  $("#muteBtn").setAttribute("aria-label", on ? "להפעיל צליל" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...read(APP_KEY), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => setMuted(!muted));
setMuted(muted);

/* ---------------- the kitchen ---------------- */
const scene = $("#scene"), items = $("#items");
const sceneRect = () => scene.getBoundingClientRect();
const toPct = (cx, cy) => { const r = sceneRect(); return { x: (cx - r.left) / r.width * 100, y: (cy - r.top) / r.height * 100 }; };
function put(el, x, y) { el.style.left = x + "%"; el.style.top = y + "%"; el.dataset.x = x; el.dataset.y = y; }
function makeThing(k, { x, y, h }) {
  const el = document.createElement("div");
  el.className = "thing"; el.dataset.k = k; el.dataset.h = h;
  el.innerHTML = `<img class="pic" src="${img(k)}" alt="" draggable="false">`;
  fit(el);
  put(el, x, y); el.dataset.hx = x; el.dataset.hy = y;
  items.append(el);
  return el;
}
// A thing is exactly as wide as its picture (its height is a share of the kitchen's), so toppings and hit tests
// measured on the box land on the picture.
// The kitchen is always 16:9, so a width in % follows from the height in % and the picture's shape.
function size(el, h) {
  el.dataset.h = h; el.style.height = h + "%";
  const pic = el.querySelector(".pic");
  if (pic.naturalWidth) el.style.width = h * 9 / 16 * pic.naturalWidth / pic.naturalHeight + "%";
}
function fit(el) {
  const pic = el.querySelector(".pic");
  pic.addEventListener("load", () => size(el, +el.dataset.h));
  size(el, +el.dataset.h);
}
const tools = {};
function goHome(el) {
  el.classList.add("home");
  put(el, +el.dataset.hx, +el.dataset.hy);
  setTimeout(() => el.classList.remove("home"), 380);
}
// Is the point (client px) over this element, with a little room around it for small fingers?
function over(el, cx, cy, room = .18) {
  const r = el.querySelector(".pic").getBoundingClientRect();
  const mx = r.width * room, my = r.height * room;
  return cx > r.left - mx && cx < r.right + mx && cy > r.top - my && cy < r.bottom + my;
}
// Drag an element with the finger; onDrop(clientX, clientY) returns true when it was taken, else it flies home.
function draggable(el, onDrop, onStart) {
  el.classList.add("drag");
  el.onpointerdown = e => {
    if (busy) return;
    e.preventDefault();
    const p = toPct(e.clientX, e.clientY), dx = +el.dataset.x - p.x, dy = +el.dataset.y - p.y;
    el.setPointerCapture(e.pointerId); el.classList.add("held");
    onStart?.();
    const move = ev => { const q = toPct(ev.clientX, ev.clientY); put(el, q.x + dx, q.y + dy); };
    const up = ev => {
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      el.classList.remove("held");
      if (!onDrop(ev.clientX, ev.clientY)) goHome(el);
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
}
function undrag(el) { el.classList.remove("drag", "twinkle", "target"); el.onpointerdown = null; }
function sparkles(cx, cy, n = 14) {
  const r = sceneRect();
  for (let i = 0; i < n; i++) {
    const s = document.createElement("i");
    s.className = "sparkle";
    const a = i / n * Math.PI * 2, d = 40 + Math.random() * 60;
    s.style.cssText = `left:${cx - r.left}px;top:${cy - r.top}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
    $("#fx").append(s);
    setTimeout(() => s.remove(), 1000);
  }
}
const centre = el => { const r = el.querySelector(".pic").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/* ---------------- the bowl, the pan, the plate ---------------- */
const BLOBS = [[34, 46], [64, 42], [50, 64], [72, 62], [28, 64], [50, 34]];
function fillBowl(colour, bowl = tools.bowl) {
  const inside = bowl.querySelector(".inside");
  inside.classList.add("on");
  const n = inside.querySelectorAll(".blob").length, [x, y] = BLOBS[n % BLOBS.length];
  const b = document.createElement("i");
  b.className = "blob"; b.style.cssText = `left:${x}%;top:${y}%;background:${colour}`;
  inside.querySelector(".swirl").append(b);
}
function emptyBowl() {
  const inside = tools.bowl.querySelector(".inside");
  inside.classList.remove("on"); inside.querySelector(".swirl").replaceChildren(); inside.querySelector(".batter").style.opacity = 0;
  inside.querySelectorAll(".speck").forEach(d => d.remove());
}
// Little dots on top of what is in the bowl: chocolate chips, a drizzle of honey.
function speckle(colour, t = tools.bowl) {
  const inside = t.querySelector(".inside");
  inside.classList.add("on");
  for (let i = 0; i < 9; i++) {
    const d = document.createElement("i");
    d.className = "speck"; d.style.cssText = `left:${16 + Math.random() * 68}%;top:${22 + Math.random() * 56}%;background:${colour}`;
    inside.append(d);
  }
}
// Cut fruit lands in the bowl as a picture of its pieces.
function addPiece(k) {
  const inside = tools.bowl.querySelector(".inside");
  inside.classList.add("on");
  const n = inside.querySelectorAll(".piece").length, [x, y] = BLOBS[n % BLOBS.length];
  const p = document.createElement("img");
  p.className = "piece"; p.src = img(k); p.alt = ""; p.style.cssText = `left:${x}%;top:${y}%`;
  inside.querySelector(".swirl").append(p);
}
// The blender fills in layers, one for each thing put in.
function addBand(colour) {
  const jar = tools.blender.querySelector(".inside");
  jar.classList.add("on");
  const b = document.createElement("i");
  b.style.background = colour;
  jar.querySelector(".bands").prepend(b);
}
function emptyJar() { const jar = tools.blender.querySelector(".inside"); jar.classList.remove("on"); jar.querySelector(".bands").replaceChildren(); jar.querySelector(".batter").style.opacity = 0; }
// What lies on the tray: the dough (small until it is rolled), and what is spread on it.
function trayFood(k, grow = 1, t = tools.tray) {
  const food = t.querySelector(".food");
  food.hidden = false; food.querySelector("img").src = img(k); food.style.setProperty("--grow", grow);
}
const OLIVES = [[34, 30], [62, 26], [48, 50], [28, 58], [70, 56], [44, 74], [64, 76], [50, 22]];
function addLayer(name) {
  const layers = tools.tray.querySelector(".layers");
  if (name === "olives") for (const [x, y] of OLIVES) layers.insertAdjacentHTML("beforeend", `<i class="olive" style="left:${x}%;top:${y}%"></i>`);
  else layers.insertAdjacentHTML("beforeend", `<i class="l-${name}"></i>`);
}
// The place a thing ends up when it is the finished dish: the plate, or the glass.
function becomeDish(to) {
  const pic = to.querySelector(".pic");
  pic.src = img(recipe.dish); size(to, recipe.dishH || 16); to.dataset.dish = "1";
  pic.animate([{ scale: .4 }, { scale: 1.15, offset: .6 }, { scale: 1 }], { duration: 500, easing: "ease-out" });
  sfx("pop", .6);
}
const dishTool = () => Object.values(tools).find(t => t.dataset.dish) || tools.plate;
let oven = null;
function setupTools(r) {
  for (const k of r.tools) {
    const el = tools[k] = makeThing(k, { ...TOOLS[k], ...r.at?.[k] });
    if (k === "bowl") el.insertAdjacentHTML("beforeend", `<div class="inside"><div class="swirl"></div><div class="batter"></div></div>`);
    if (k === "pan") el.insertAdjacentHTML("beforeend", `<div class="food" hidden><img alt=""></div><div class="bubbles layer"></div>`);
    if (k === "cup") el.insertAdjacentHTML("beforeend", `<div class="inside"><div class="swirl"></div><div class="batter"></div></div>`);
    if (k === "machine") el.insertAdjacentHTML("beforeend", `<div class="stream"></div>`);
    if (k === "juicer") el.insertAdjacentHTML("beforeend", `<div class="juice batter"></div><img class="half swirl" alt="" hidden>`);
    if (k === "glass") el.insertAdjacentHTML("beforeend", `<div class="inside jar"><div class="batter"></div></div>`);
    if (k === "tray" || k === "tin") el.insertAdjacentHTML("beforeend", `<div class="food tray-food" hidden><img alt=""><div class="layers"></div></div><div class="balls layer"></div>`);
    if (k === "blender") el.insertAdjacentHTML("beforeend", `<div class="inside jar"><div class="bands"></div><div class="batter"></div></div>`);
  }
  oven = null;
  if (r.steps.some(s => s.do === "oven")) {
    oven = document.createElement("div");
    oven.className = "oven-spot";
    oven.style.cssText = `left:${OVEN.x}%;top:${OVEN.y}%;width:${OVEN.w}%;height:${OVEN.h}%`;
    oven.innerHTML = `<div class="pic"></div><div class="fire"></div>
      <svg class="timer" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#fff6e3" stroke="#6b4a2e" stroke-width="3"/>
      <circle class="arc" cx="20" cy="20" r="12" fill="none" stroke="#ff7eb6" stroke-width="8" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" transform="rotate(-90 20 20)"/></svg>`;
    items.append(oven);
  }
}

/* ---------------- a recipe ---------------- */
let recipe = null, stepNo = 0, busy = false, current = null, idleTimer = 0;
function startRecipe(r) {
  recipe = r; stepNo = 0;
  items.replaceChildren(); $("#fx").replaceChildren();
  for (const k in tools) delete tools[k];
  for (const s of r.shelf) makeThing(s.k, s);
  setupTools(r);
  $("#menu").hidden = true; $("#done").hidden = true; $("#decor").hidden = true;
  $("#bookBtn").hidden = false; $("#dots").hidden = false;
  $("#dots").innerHTML = r.steps.map(() => "<li></li>").join("") + "<li></li>";
  $("#rivoni").classList.remove("dance");
  sfx("tap");
  say(r.intro).then(() => runStep());
}
function showDots() { [...$("#dots").children].forEach((li, i) => { li.className = i < stepNo ? "done" : i === stepNo ? "now" : ""; }); }
function bubble(k) {
  $("#bubble").hidden = !k;
  if (k) { $("#bubbleImg").src = img(k); $("#bubble").style.animation = "none"; void $("#bubble").offsetWidth; $("#bubble").style.animation = ""; }
}
$("#bubble").addEventListener("click", () => { if (current) say(current.step.say); });
// No progress for a while: the thing needed twinkles and Rivoni says the step again.
function idle(fn) { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (current) { fn?.(); say(current.step.say); idle(fn); } }, 9000); }

async function runStep() {
  showDots();
  if (stepNo >= recipe.steps.length) return decorate();
  const step = recipe.steps[stepNo];
  current = { step };
  const k = step.icon || step.item || step.from || step.at;
  bubble(k);
  ({ add: stepAdd, stir: stepStir, pour: stepMove, move: stepMove, wait: stepWait, flip: stepFlip, cut: stepCut, roll: stepRoll,
    drop: stepDrop, oven: stepOven, bake: stepBake, blend: stepBlend, place: stepPlace })[step.do](step);
  say(step.say);
}
async function stepDone(cx, cy) {
  clearTimeout(idleTimer);
  current = null; busy = true;
  for (const el of items.querySelectorAll(".thing")) undrag(el);
  if (cx) sparkles(cx, cy, 16);
  sfx("sparkle", .45);
  await wait(350);
  await say(pick(COMMON.good));
  busy = false; stepNo++;
  runStep();
}
async function oops(right) {
  busy = true;
  sfx("bloop", .4);
  await say(COMMON.oops);
  busy = false;
  right?.classList.add("twinkle");
  if (current) say(current.step.say);
}

// Drag the right ingredient (count times) into the bowl. Anything else that lands there bounces back.
function stepAdd(step) {
  const target = tools[step.to];
  let left = step.count || 1, n = 0;
  const shelf = [...items.querySelectorAll(".thing")].filter(el => !Object.values(tools).includes(el) && !el.classList.contains("gone") && !el.classList.contains("onboard") && !el.classList.contains("above"));
  const right = () => shelf.find(el => el.dataset.k === step.item && !el.classList.contains("gone"));
  for (const el of shelf) {
    draggable(el, (cx, cy) => {
      if (!over(target, cx, cy)) return false;
      if (el.dataset.k !== step.item) { el.classList.add("bounce"); setTimeout(() => el.classList.remove("bounce"), 500); oops(right()); return false; }
      undrag(el); land(step, target, el);
      left--; n++;
      if (left > 0) { say(COMMON.count[n - 1]); sparkles(...centre(target), 8); idle(() => right()?.classList.add("twinkle")); }
      else { if (step.count) say(COMMON.count[n - 1]).then(() => stepDone(...centre(target))); else stepDone(...centre(target)); }
      return true;
    });
  }
  current.cheat = () => { const el = right(); if (el) { const [cx, cy] = centre(target); undrag(el); land(step, target, el); left--; n++; if (left <= 0) stepDone(cx, cy); } };
  idle(() => { right()?.classList.add("twinkle"); target.classList.add("target"); });
}

// What happens to an ingredient where it lands: on the board it waits to be cut; elsewhere it goes in.
function land(step, target, el) {
  if (step.to === "board") {
    put(el, +target.dataset.x, +target.dataset.y - +target.dataset.h * .2);
    el.classList.add("onboard"); target.holding = el;
  } else {
    el.classList.add("gone"); put(el, +target.dataset.x, +target.dataset.y - 8);
    if (step.to === "bowl") step.specks ? speckle(step.specks) : fillBowl(step.blob);
    else if (step.to === "cup") { if (step.specks) speckle(step.specks, target); if (step.foam) target.querySelector(".batter").style.background = step.foam; }
    else if (step.to === "blender") addBand(step.blob);
    else if (step.to === "juicer") { const h = target.querySelector(".half"); h.hidden = false; h.src = img(step.food); h.style.opacity = 1; }
    else if (step.to === "pan") { const food = target.querySelector(".food"); food.hidden = false; food.className = "food raw"; food.querySelector("img").src = img(step.food); }
    else if (step.to === "tray" || step.to === "tin") { if (step.food) trayFood(step.food, .55, target); if (step.layer) addLayer(step.layer); }
  }
  sfx(step.sfx || "pop", .55);
}

// A tool that is worked back and forth across a place: counts how far the finger has travelled, in widths (or heights)
// of the place, and calls onMove(travel, at%) as it goes. The knife saws sideways along its blade (axis "x"); the rolling
// pin lies across the tray and rolls up and down over the dough, never along its own length (axis "y").
function backAndForth(place, els, onMove, axis = "x") {
  let dir = 0;
  const down = e => {
    if (busy) return;
    e.preventDefault();
    const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    place.querySelector(".hint")?.remove();
    const r = place.querySelector(".pic").getBoundingClientRect();
    const Y = axis === "y", at = ev => Y ? ev.clientY : ev.clientX, span = Y ? r.height : r.width, start = Y ? r.top : r.left;
    let last = at(e);
    const move = ev => {
      const dx = at(ev) - last; last = at(ev);
      if (!dx) return;
      const d = Math.sign(dx);
      if (d !== dir) { if (dir) sfx("click", .3); dir = d; }
      onMove(Math.abs(dx) / span, Y ? clamp((at(ev) - start) / span * 100, 24, 72) : clamp((at(ev) - start) / span * 100, 12, 88));
      idle();
    };
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
  for (const el of els) el.onpointerdown = down;
}
const SIDE_HINT = `<svg viewBox="0 0 100 40" width="100%" height="100%"><path d="M14 20h72M28 8 12 20l16 12M72 8l16 12-16 12" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const UPDOWN_HINT = `<svg viewBox="0 0 40 100" width="100%" height="100%"><path d="M20 14v72M8 28l12-16 12 16M8 72l12 16 12-16" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function addHint(el, cls, css, html = "") {
  const h = document.createElement("div");
  h.className = "hint " + cls; h.style.cssText = css; h.innerHTML = html;
  el.append(h);
  return h;
}

// Cut: the knife goes back and forth over the fruit on the board; it falls into pieces, and the pieces hop into the bowl.
function stepCut(step) {
  const board = tools[step.at], fruit = board.holding, into = tools[step.into];
  // The knife floats above the fruit, in a see-through copy of the board's box.
  const above = document.createElement("div");
  above.className = "thing above"; above.style.cssText = board.style.cssText;
  const knife = document.createElement("img");
  knife.className = "knife"; knife.src = img("knife"); knife.alt = ""; knife.style.left = "50%";
  // The finger can grab the knife itself, the arrow above it, or the board below: one see-through zone covers all three.
  const grab = document.createElement("div");
  grab.className = "grab";
  above.append(grab, knife); items.append(above);
  addHint(board, "side", "left:15%;top:-55%;width:70%;height:40%", SIDE_HINT);
  board.classList.add("target");
  let travel = 0, half = false, finished = false;
  const need = 2.5;
  const slice = () => { half = true; fruit.querySelector(".pic").src = img(step.slices); size(fruit, +fruit.dataset.h * 1.1); sfx("pop", .4); };
  const finish = () => {
    if (finished) return;
    finished = true; clearTimeout(idleTimer);
    above.remove(); board.querySelector(".hint")?.remove(); board.classList.remove("target");
    board.onpointerdown = null; fruit.onpointerdown = null; grab.onpointerdown = null; board.holding = null;
    if (!half) slice();
    busy = true;
    fruit.classList.add("home"); put(fruit, +into.dataset.x, +into.dataset.y - +into.dataset.h * .75);
    setTimeout(() => { fruit.classList.add("gone"); addPiece(step.slices); sfx("pop", .5); busy = false; stepDone(...centre(into)); }, 420);
  };
  backAndForth(board, [board, fruit, grab], (d, x) => {
    if (finished) return;
    travel += d; knife.style.left = x + "%";
    if (!half && travel > need / 2) slice();
    if (travel >= need) finish();
  });
  current.cheat = finish;
  idle(() => board.classList.add("target"));
}

// Roll: the rolling pin goes back and forth over the dough until it is a big flat round.
function stepRoll(step) {
  const tray = tools[step.at], food = tray.querySelector(".food");
  const pin = document.createElement("img");
  pin.className = "pin"; pin.src = img("pin"); pin.alt = ""; pin.style.left = "50%"; pin.style.top = "46%";
  tray.append(pin);
  addHint(tray, "side", "left:101%;top:5%;width:22%;height:90%", UPDOWN_HINT);
  tray.classList.add("target");
  let travel = 0, finished = false;
  const need = 3;
  const progress = () => {
    const p = Math.min(1, travel / need);
    food.style.setProperty("--grow", .55 + .45 * p);
    if (p >= .5 && !food.dataset.base) { food.dataset.base = "1"; food.querySelector("img").src = img(step.base); }
    if (p >= 1 && !finished) {
      finished = true; pin.remove(); tray.querySelector(".hint")?.remove(); tray.classList.remove("target"); tray.onpointerdown = null;
      stepDone(...centre(tray));
    }
  };
  backAndForth(tray, [tray], (d, y) => { travel += d * 1.6; pin.style.top = y + "%"; progress(); }, "y");
  current.cheat = () => { travel = need; progress(); };
  idle(() => tray.classList.add("target"));
}

// Drop: each tap on the tray puts a ball of dough there, from the bowl.
const SLOTS = [[28, 50], [50, 44], [72, 52], [40, 66], [62, 66]];
function stepDrop(step) {
  const tray = tools[step.at], from = tools[step.from], balls = tray.querySelector(".balls");
  tray.classList.add("target");
  addHint(tray, "tap", "left:38%;top:20%;width:24%;aspect-ratio:1");
  let n = 0;
  const add = (x, y) => {
    // Not on top of a ball already there: then the nearest free place.
    const near = ([a, b]) => [...balls.children].some(o => Math.hypot(+o.dataset.x - a, (+o.dataset.y - b) * .55) < 14);
    if (near([x, y])) [x, y] = SLOTS.find(s => !near(s)) || [x, y];
    const b = document.createElement("img");
    b.className = "ball"; b.src = img(step.ball); b.alt = ""; b.dataset.x = x; b.dataset.y = y;
    b.style.cssText = `left:${x}%;top:${y}%` + (step.ballW ? `;width:${step.ballW}%` : "");
    balls.append(b);
    b.animate([{ scale: .3 }, { scale: 1.2, offset: .6 }, { scale: 1 }], { duration: 300 });
    sfx("pop", .5); n++;
    const batter = from.querySelector(".batter"); if (batter) batter.style.opacity = 1 - n / step.count * .6;
    if (n < step.count) { say(COMMON.count[n - 1]); idle(); }
    else {
      tray.onpointerdown = null; tray.querySelector(".hint")?.remove(); tray.classList.remove("target"); clearTimeout(idleTimer);
      busy = true;
      say(COMMON.count[n - 1]).then(() => { busy = false; stepDone(...centre(tray)); });
    }
  };
  tray.onpointerdown = e => {
    if (busy || n >= step.count) return;
    e.preventDefault(); tray.querySelector(".hint")?.remove();
    const r = tray.querySelector(".pic").getBoundingClientRect();
    add(clamp((e.clientX - r.left) / r.width * 100, 20, 80), clamp((e.clientY - r.top) / r.height * 100, 34, 68));
  };
  current.cheat = () => { if (n < step.count && !busy) { const [x, y] = SLOTS.find((s, i) => i >= n) || SLOTS[0]; add(x, y); } };
  idle(() => tray.classList.add("target"));
}

// Into the oven: carry the tray to the oven drawn under the worktop.
function stepOven(step) {
  const tray = tools[step.from];
  tray.classList.add("twinkle"); oven.classList.add("target");
  const done = () => {
    if (busy) return;
    busy = true; clearTimeout(idleTimer); undrag(tray); tray.classList.remove("twinkle"); oven.classList.remove("target");
    tray.classList.add("home"); put(tray, OVEN.x, OVEN.y - 6);
    sfx("door", .5);
    setTimeout(() => { tray.classList.remove("home"); tray.classList.add("gone"); busy = false; stepDone(...centre(oven)); }, 380);
  };
  draggable(tray, (cx, cy) => { if (over(oven, cx, cy, .25)) { done(); return true; } return false; });
  current.cheat = done;
  idle(() => { tray.classList.add("twinkle"); oven.classList.add("target"); });
}

// Bake: the oven glows and hums, the clock on it fills up, and the tray comes out baked.
async function stepBake(step) {
  const tray = tools[step.at];
  busy = true;
  oven.classList.add("on"); setSizzle(true, 420, .06);
  oven.querySelector(".arc").animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: step.ms, fill: "forwards" });
  await wait(step.ms);
  oven.classList.remove("on"); setSizzle(false);
  sfx("door", .5);
  tray.querySelectorAll(".ball").forEach(b => { if (step.ballSwap) b.src = img(step.ballSwap); else b.classList.add("baked"); });
  if (step.swap) {
    const food = tray.querySelector(".food");
    food.classList.remove("raw");
    food.querySelector(".layers").replaceChildren(); food.querySelector("img").src = img(step.swap); food.style.setProperty("--grow", 1);
  }
  tray.classList.remove("gone"); goHome(tray);
  busy = false;
  stepDone(...centre(tray));
}

// Blend: hold the blender down and it whirrs; the layers turn into one smooth shake.
// The coffee machine works the same way, filling the cup under its spout (`fill`).
function stepBlend(step) {
  const bl = tools[step.at], jar = (step.fill ? tools[step.fill] : bl).querySelector(".inside"), batter = jar.querySelector(".batter");
  batter.style.background = step.color;
  if (step.fill) jar.classList.add("on");
  addHint(bl, "tap", step.hint || "left:30%;top:58%;width:40%;aspect-ratio:1");
  bl.classList.add("target");
  let held = 0, t0 = 0, timer = 0, finished = false;
  const stop = () => { clearInterval(timer); bl.classList.remove("whirl", "pouring"); setSizzle(false); };
  const finish = () => {
    if (finished) return;
    finished = true; stop(); batter.style.opacity = 1; jar.querySelector(".bands")?.replaceChildren();
    bl.querySelector(".hint")?.remove(); bl.classList.remove("target"); bl.onpointerdown = null;
    stepDone(...centre(bl));
  };
  bl.onpointerdown = e => {
    if (busy || finished) return;
    e.preventDefault(); bl.querySelector(".hint")?.remove(); bl.setPointerCapture(e.pointerId);
    bl.classList.add(step.fill ? "pouring" : "whirl"); setSizzle(true, step.fill ? 900 : 520, step.fill ? .05 : .08);
    t0 = performance.now();
    timer = setInterval(() => {
      const now = performance.now(); held += now - t0; t0 = now;
      batter.style.opacity = Math.min(1, held / step.ms);
      if (held >= step.ms) finish();
    }, 50);
    const up = () => {
      bl.removeEventListener("pointerup", up); bl.removeEventListener("pointercancel", up);
      if (finished) return;
      stop();
      if (held > step.ms * .25) say(COMMON.almost);
      idle();
    };
    bl.addEventListener("pointerup", up); bl.addEventListener("pointercancel", up);
  };
  current.cheat = finish;
  idle(() => bl.classList.add("target"));
}

// Stir: round and round on the bowl. The blobs turn with the finger and melt into batter.
// At the juicer the same circles turn the orange half on the cone, and the juice rises in the bowl under it.
function stepStir(step) {
  const bowl = tools[step.at], swirl = bowl.querySelector(".swirl"), batter = bowl.querySelector(".batter");
  batter.style.background = step.batter || "transparent";
  const whisk = document.createElement("img");
  whisk.className = "whisk"; whisk.src = img("whisk"); whisk.alt = "";
  whisk.style.cssText = "left:50%;top:24%";
  if (step.whisk !== false) bowl.append(whisk);
  const hint = document.createElement("div");
  hint.className = "hint round"; hint.style.cssText = "left:14%;top:-6%;width:72%;height:44%";
  hint.innerHTML = `<svg viewBox="0 0 100 60" width="100%" height="100%"><path d="M50 6a44 24 0 1 1-38 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-dasharray="10 8"/><path d="m4 10 8 9 10-6" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  bowl.append(hint);
  bowl.classList.add("target");
  // total counts every turn of the finger towards the goal; turn is the signed angle, so the swirl (and the orange on the
  // juicer) turns the same way the finger goes.
  let total = 0, turn = 0, last = null, finished = false;
  const need = (step.turns || 3) * Math.PI * 2;
  const progress = () => {
    const p = Math.min(1, total / need);
    swirl.style.rotate = turn * 57.3 + "deg";
    batter.style.opacity = p;
    if (step.whisk === false) swirl.style.opacity = 1 - p * .55;
    if (p >= 1 && !finished) { finished = true; whisk.remove(); hint.remove(); bowl.classList.remove("target"); bowl.onpointerdown = null; stepDone(...centre(bowl)); }
  };
  bowl.onpointerdown = e => {
    if (busy) return;
    e.preventDefault(); hint.remove(); bowl.setPointerCapture(e.pointerId);
    const r = bowl.querySelector(".pic").getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .25;
    last = Math.atan2(e.clientY - cy, e.clientX - cx);
    const move = ev => {
      const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let d = a - last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      last = a; total += Math.abs(d); turn += d;
      const wx = (ev.clientX - r.left) / r.width * 100, wy = (ev.clientY - r.top) / r.height * 100;
      whisk.style.left = Math.max(18, Math.min(82, wx)) + "%"; whisk.style.top = Math.max(8, Math.min(40, wy)) + "%";
      progress();
      idle();
    };
    const up = () => {
      bowl.removeEventListener("pointermove", move); bowl.removeEventListener("pointerup", up);
      if (!finished && total > need * .25) say(COMMON.almost);
    };
    bowl.addEventListener("pointermove", move); bowl.addEventListener("pointerup", up);
  };
  current.cheat = () => { total = need; turn = need; progress(); };
  idle(() => bowl.classList.add("target"));
}

// Pour the bowl into the pan, or carry the pan to the plate.
function stepMove(step) {
  const from = tools[step.from], to = tools[step.to];
  from.classList.add("twinkle"); to.classList.add("target");
  const done = () => {
    if (busy) return;
    busy = true; undrag(from); from.classList.remove("twinkle"); to.classList.remove("target");
    if (step.do === "pour") {
      const pic = from.querySelector(".pic"), jar = from === tools.blender, juicer = from === tools.juicer;
      // The blender tips its spout over the glass from the right, the juicer from the right with its spout to the left;
      // the bowl tips over the pan.
      put(from, +to.dataset.x + (jar ? 9 : juicer ? 6 : -4), +to.dataset.y - (jar ? 12 : juicer ? 11 : 9));
      pic.animate([{ rotate: "0deg" }, { rotate: "-55deg", offset: .4 }, { rotate: "-55deg", offset: .75 }, { rotate: "0deg" }], { duration: 1300, easing: "ease-in-out" });
      sfx("splash", .5);
      setTimeout(() => {
        if (jar) emptyJar();
        else if (juicer) { from.querySelector(".juice").style.opacity = 0; from.querySelector(".half").hidden = true; }
        else emptyBowl();
        goHome(from);
        if (step.serve) becomeDish(to);
        else if (step.color) {
          // Juice into the glass.
          const inside = to.querySelector(".inside"), b = inside.querySelector(".batter");
          inside.classList.add("on"); b.style.background = step.color; b.style.opacity = 1;
        } else {
          const food = to.querySelector(".food");
          food.hidden = false; food.classList.remove("flip"); food.classList.add("raw"); food.style.setProperty("--grow", 1);
          food.querySelector("img").src = img(step.food);
        }
        stepDone(...centre(to));
      }, 1300);
    } else {
      // Everything on (or in) the thing carried goes onto the plate, which becomes the dish.
      const food = from.querySelector(".food"); if (food) food.hidden = true;
      from.querySelector(".balls")?.replaceChildren();
      if (from === tools.bowl) emptyBowl();
      // The cup itself is the dish: it is carried to the plate and becomes the coffee on its saucer.
      if (from === tools.cup) from.classList.add("gone"); else goHome(from);
      becomeDish(to);
      stepDone(...centre(to));
    }
  };
  draggable(from, (cx, cy) => {
    if (over(to, cx, cy, .3)) { done(); return true; }
    const other = Object.values(tools).find(t => t !== from && t !== to && over(t, cx, cy, .05));
    if (other) oops(from);
    return false;
  });
  current.cheat = done;
  idle(() => from.classList.add("twinkle"));
}

// Carry one thing to its spot on another (the cup under the coffee machine's spout); it stays there.
function stepPlace(step) {
  const from = tools[step.from], to = tools[step.to];
  from.classList.add("twinkle"); to.classList.add("target");
  const done = () => {
    if (busy) return;
    busy = true; undrag(from); from.classList.remove("twinkle"); to.classList.remove("target");
    from.dataset.hx = step.spot.x; from.dataset.hy = step.spot.y; from.classList.add("placed");
    goHome(from); sfx("click", .5);
    setTimeout(() => { busy = false; stepDone(...centre(from)); }, 380);
  };
  draggable(from, (cx, cy) => { if (over(to, cx, cy, .1)) { done(); return true; } return false; });
  current.cheat = done;
  idle(() => { from.classList.add("twinkle"); to.classList.add("target"); });
}

// Watch it cook: it sizzles, steams, bubbles, and turns golden.
async function stepWait(step) {
  const pan = tools[step.at], food = pan.querySelector(".food"), bub = pan.querySelector(".bubbles");
  busy = true;
  food.classList.remove("raw");
  const steam = document.createElement("div");
  steam.className = "steam"; steam.innerHTML = "<i style='left:10%'></i><i style='left:40%;animation-delay:.6s'></i><i style='left:70%;animation-delay:1.2s'></i>";
  pan.append(steam);
  setSizzle(true);
  const end = performance.now() + step.ms;
  while (performance.now() < end) {
    const b = document.createElement("i");
    b.style.cssText = `left:${18 + Math.random() * 40}%;top:${22 + Math.random() * 44}%`;
    bub.append(b); setTimeout(() => b.remove(), 1400);
    await wait(260);
  }
  setSizzle(false); steam.remove();
  busy = false;
  stepDone(...centre(pan));
}

// Flick the pan upwards (a quick tap does it too) and the pancake turns over in the air.
function stepFlip(step) {
  const pan = tools[step.at], food = pan.querySelector(".food");
  const hint = document.createElement("div");
  hint.className = "hint up"; hint.style.cssText = "left:24%;top:-70%;width:30%;height:70%";
  hint.innerHTML = `<svg viewBox="0 0 40 60" width="100%" height="100%"><path d="M20 56V8M6 22 20 6l14 16" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  pan.append(hint); pan.classList.add("target");
  const flip = () => {
    if (busy) return;
    busy = true; pan.onpointerdown = null; hint.remove(); pan.classList.remove("target");
    food.classList.add("flip"); sfx("pop", .6);
    setTimeout(() => { food.classList.remove("flip"); stepDone(...centre(pan)); }, 900);
  };
  pan.onpointerdown = e => {
    if (busy) return;
    e.preventDefault(); pan.setPointerCapture(e.pointerId);
    const y0 = e.clientY, t0 = performance.now();
    const up = ev => { pan.removeEventListener("pointerup", up); if (y0 - ev.clientY > 25 || performance.now() - t0 < 350) flip(); };
    pan.addEventListener("pointerup", up);
  };
  current.cheat = flip;
  idle(() => pan.classList.add("target"));
}

/* ---------------- decorating, tasting, the card ---------------- */
let deco = [];
function decorate() {
  current = null; bubble(null);
  const dish = dishTool();
  deco = [];
  // The dish comes forward, big, to the middle of the worktop; the bowl and the pan step aside.
  for (const k in tools) if (tools[k] !== dish) tools[k].classList.add("gone");
  dish.classList.add("home"); dish.style.transition = "left .5s, top .5s, height .5s, width .5s";
  put(dish, 50, 82); size(dish, recipe.decoH || 40);
  setTimeout(() => { dish.classList.remove("home"); dish.style.transition = ""; }, 600);
  const pal = $("#palette");
  pal.innerHTML = DECORATIONS.map(k => `<button data-k="${k}" aria-label="קישוט"><img src="${img(k)}" alt=""></button>`).join("");
  $("#decor").hidden = false;
  dish.classList.add("target");
  say(COMMON.decorate);
  for (const b of pal.children) {
    b.onpointerdown = e => {
      e.preventDefault();
      const t = document.createElement("img");
      t.className = "topping held"; t.src = img(b.dataset.k); t.alt = "";
      const w = dish.querySelector(".pic").getBoundingClientRect().width * .2, r = sceneRect();
      t.style.width = w + "px";
      const at = ev => { t.style.left = ev.clientX - r.left + "px"; t.style.top = ev.clientY - r.top + "px"; };
      at(e); $("#fx").append(t);
      b.setPointerCapture(e.pointerId);
      const up = ev => {
        b.removeEventListener("pointermove", at); b.removeEventListener("pointerup", up); b.removeEventListener("pointercancel", up);
        const pr = dish.querySelector(".pic").getBoundingClientRect();
        if (ev.clientX > pr.left && ev.clientX < pr.right && ev.clientY > pr.top && ev.clientY < pr.bottom && deco.length < 30) {
          // Kept on the dish, in % of the dish, so the printed card shows it in the same place.
          const d = { k: b.dataset.k, x: (ev.clientX - pr.left) / pr.width * 100, y: (ev.clientY - pr.top) / pr.height * 100, r: Math.round(Math.random() * 40 - 20) };
          deco.push(d);
          const on = document.createElement("img");
          on.className = "topping"; on.src = t.src; on.alt = "";
          on.style.cssText = `left:${d.x}%;top:${d.y}%;width:20%;rotate:${d.r}deg`;
          dish.append(on);
          on.animate([{ scale: .3 }, { scale: 1.2, offset: .6 }, { scale: 1 }], { duration: 300 });
          sfx("pop", .4);
        }
        t.remove();
      };
      b.addEventListener("pointermove", at); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    };
  }
}
$("#decorDone").addEventListener("click", taste);
async function taste() {
  if ($("#decor").hidden) return;
  $("#decor").hidden = true;
  const dish = dishTool(); dish.classList.remove("target");
  S.made[recipe.id] = true; S.deco[recipe.id] = deco; save();
  stepNo = recipe.steps.length + 1; showDots();
  $("#rivoni").classList.add("dance");
  sfx("fanfare", .55);
  const [cx, cy] = centre(dish), r = sceneRect();
  for (let i = 0; i < 10; i++) {
    const h = document.createElement("i");
    h.className = "heart"; h.textContent = "♥";
    h.style.cssText = `left:${cx - r.left + (Math.random() - .5) * 120}px;top:${cy - r.top}px;--dx:${(Math.random() - .5) * 140}px;animation-delay:${i * .12}s`;
    $("#fx").append(h); setTimeout(() => h.remove(), 3000);
  }
  sparkles(cx, cy, 24);
  await say(COMMON.yum);
  await wait(400);
  showDone();
}
function showDone() {
  $("#doneTitle").textContent = `${recipe.name}! כל הכבוד!`;
  const f = $("#cardPreview");
  f.src = `cook-card.html?r=${recipe.id}&preview=1`;
  $("#done").hidden = false;
  requestAnimationFrame(() => { f.style.transform = `scale(${f.parentElement.clientWidth / 794})`; });
  say(COMMON.card).then(() => { if (!$("#done").hidden) say(COMMON.printAsk); });
}
// The card is printed from its own small page in a hidden frame (as the book prints its coloring pages): the printer
// drops jobs sent from a busy page.
$("#printBtn").addEventListener("click", () => {
  stopVoice(); sfx("tap");
  document.getElementById("printFrame")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "printFrame"; frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  frame.src = `cook-card.html?r=${recipe.id}`;
  frame.onload = () => frame.contentWindow.printReady.then(() => { frame.contentWindow.focus(); frame.contentWindow.print(); });
  document.body.append(frame);
});
$("#againBtn").addEventListener("click", () => { stopVoice(); sfx("tap"); openMenu(); });
$("#bookBtn").addEventListener("click", () => { stopVoice(); setSizzle(false); sfx("tap"); openMenu(); });

/* ---------------- the cookbook ---------------- */
function openMenu() {
  clearTimeout(idleTimer); current = null; recipe = null; busy = false; setSizzle(false);
  items.replaceChildren(); bubble(null);
  $("#done").hidden = true; $("#decor").hidden = true; $("#bookBtn").hidden = true; $("#dots").hidden = true;
  $("#rivoni").classList.remove("dance");
  $("#recipes").innerHTML = RECIPES.map(r => `
    <button class="recipe${r.ready ? "" : " soon"}" data-id="${r.id}" ${r.ready ? "" : 'aria-disabled="true"'}>
      ${S.made[r.id] ? '<span class="made" aria-label="הכנו">★</span>' : ""}
      ${r.ready ? "" : '<span class="tag">בקרוב</span>'}
      <img src="${img(r.dish)}" alt=""><span>${r.name}</span>
    </button>`).join("");
  for (const b of $("#recipes").children) b.addEventListener("click", () => {
    const r = RECIPES.find(x => x.id === b.dataset.id);
    if (r.ready) startRecipe(r);
    else b.animate([{ rotate: "0deg" }, { rotate: "-5deg" }, { rotate: "5deg" }, { rotate: "0deg" }], { duration: 400 });
  });
  $("#menu").hidden = false;
}
openMenu();
say(COMMON.hello);
// Browsers keep quiet until the first touch: if the hello was held back, Rivoni says it then (unless a recipe was picked).
document.addEventListener("pointerdown", e => { if (!recipe && !voice && !e.target.closest(".recipe")) say(COMMON.hello); }, { once: true });

// For checks: start a recipe and do the current step without the finger.
window.__cook = { start: id => startRecipe(RECIPES.find(r => r.id === id)), get step() { return stepNo; },
  get busy() { return busy; }, cheat: () => current?.cheat?.(), finishDecor: () => taste() };
