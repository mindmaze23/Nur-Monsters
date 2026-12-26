"use strict";
/* Rivoni's kitchen: pick a recipe from the cookbook, then Rivoni (monster 18, the golden pastry with the pink cream
   swirl) leads it step by step in his own voice. Ingredients are dragged from the shelves into the bowl, the bowl is
   stirred in circles, the batter poured into the pan, the pancake flicked over. A wrong ingredient bounces back and
   Rivoni corrects it kindly; nothing is ever lost. At the end the dish is decorated, Rivoni tastes it and dances, and a
   recipe card is printed (cook-card.html) to cook it for real with a grown-up. Recipes: kids/cook-data.js. */
const $ = s => document.querySelector(s);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wait = ms => new Promise(r => setTimeout(r, ms));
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
function setSizzle(on) {
  if (muted && on) return;
  if (on && !sizzle) {
    try {
      actx ||= new AudioContext();
      const buf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .02 ? 1 : .35);
      const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = actx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 3200; f.Q.value = .7;
      const g = actx.createGain(); g.gain.value = .05;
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
function fillBowl(colour) {
  const bowl = tools.bowl, inside = bowl.querySelector(".inside");
  inside.classList.add("on");
  const n = inside.querySelectorAll(".blob").length, [x, y] = BLOBS[n % BLOBS.length];
  const b = document.createElement("i");
  b.className = "blob"; b.style.cssText = `left:${x}%;top:${y}%;background:${colour}`;
  inside.querySelector(".swirl").append(b);
}
function emptyBowl() { const inside = tools.bowl.querySelector(".inside"); inside.classList.remove("on"); inside.querySelector(".swirl").replaceChildren(); inside.querySelector(".batter").style.opacity = 0; }
function setupTools(r) {
  for (const k of r.tools) {
    const el = tools[k] = makeThing(k, TOOLS[k]);
    if (k === "bowl") el.insertAdjacentHTML("beforeend", `<div class="inside"><div class="swirl"></div><div class="batter"></div></div>`);
    if (k === "pan") el.insertAdjacentHTML("beforeend", `<div class="food" hidden><img alt=""></div><div class="bubbles layer"></div>`);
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
  const k = step.item || step.from || step.at;
  bubble(k);
  ({ add: stepAdd, stir: stepStir, pour: stepMove, move: stepMove, wait: stepWait, flip: stepFlip })[step.do](step);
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
  const shelf = [...items.querySelectorAll(".thing")].filter(el => !tools[el.dataset.k] && !el.classList.contains("gone"));
  const right = () => shelf.find(el => el.dataset.k === step.item && !el.classList.contains("gone"));
  for (const el of shelf) {
    draggable(el, (cx, cy) => {
      if (!over(target, cx, cy)) return false;
      if (el.dataset.k !== step.item) { el.classList.add("bounce"); setTimeout(() => el.classList.remove("bounce"), 500); oops(right()); return false; }
      el.classList.remove("twinkle"); el.classList.add("gone"); undrag(el);
      put(el, +target.dataset.x, +target.dataset.y - 8);
      fillBowl(step.blob); sfx(step.sfx || "pop", .55);
      left--; n++;
      if (left > 0) { say(COMMON.count[n - 1]); sparkles(...centre(target), 8); idle(() => right()?.classList.add("twinkle")); }
      else { if (step.count) say(COMMON.count[n - 1]).then(() => stepDone(...centre(target))); else stepDone(...centre(target)); }
      return true;
    });
  }
  current.cheat = () => { const el = right(); if (el) { const [cx, cy] = centre(target); el.onpointerdown = null; el.classList.add("gone"); fillBowl(step.blob); left--; n++; if (left <= 0) stepDone(cx, cy); } };
  idle(() => { right()?.classList.add("twinkle"); target.classList.add("target"); });
}

// Stir: round and round on the bowl. The blobs turn with the finger and melt into batter.
function stepStir(step) {
  const bowl = tools.bowl, swirl = bowl.querySelector(".swirl"), batter = bowl.querySelector(".batter");
  batter.style.background = step.batter;
  const whisk = document.createElement("img");
  whisk.className = "whisk"; whisk.src = img("whisk"); whisk.alt = "";
  whisk.style.cssText = "left:50%;top:24%";
  bowl.append(whisk);
  const hint = document.createElement("div");
  hint.className = "hint round"; hint.style.cssText = "left:14%;top:-6%;width:72%;height:44%";
  hint.innerHTML = `<svg viewBox="0 0 100 60" width="100%" height="100%"><path d="M50 6a44 24 0 1 1-38 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-dasharray="10 8"/><path d="m4 10 8 9 10-6" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  bowl.append(hint);
  bowl.classList.add("target");
  let total = 0, last = null, finished = false;
  const need = (step.turns || 3) * Math.PI * 2;
  const progress = () => {
    const p = Math.min(1, total / need);
    swirl.style.rotate = total * 57.3 + "deg";
    batter.style.opacity = p;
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
      last = a; total += Math.abs(d);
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
  current.cheat = () => { total = need; progress(); };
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
      const pic = from.querySelector(".pic");
      put(from, +to.dataset.x - 4, +to.dataset.y - 9);
      pic.animate([{ rotate: "0deg" }, { rotate: "-55deg", offset: .4 }, { rotate: "-55deg", offset: .75 }, { rotate: "0deg" }], { duration: 1300, easing: "ease-in-out" });
      sfx("splash", .5);
      setTimeout(() => {
        emptyBowl(); goHome(from);
        const food = to.querySelector(".food");
        food.hidden = false; food.className = "food raw"; food.querySelector("img").src = img(step.food);
        stepDone(...centre(to));
      }, 1300);
    } else {
      const food = from.querySelector(".food"); food.hidden = true;
      goHome(from);
      const pic = to.querySelector(".pic");
      pic.src = img(recipe.dish); size(to, 16); to.dataset.dish = "1";
      pic.animate([{ scale: .4 }, { scale: 1.15, offset: .6 }, { scale: 1 }], { duration: 500, easing: "ease-out" });
      sfx("pop", .6);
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
  const dish = tools.plate;
  deco = [];
  // The dish comes forward, big, to the middle of the worktop; the bowl and the pan step aside.
  for (const k in tools) if (tools[k] !== dish) tools[k].classList.add("gone");
  dish.classList.add("home"); dish.style.transition = "left .5s, top .5s, height .5s, width .5s";
  put(dish, 50, 82); size(dish, 40);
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
  const dish = tools.plate; dish.classList.remove("target");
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
  clearTimeout(idleTimer); current = null; recipe = null; busy = false;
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
