"use strict";

// The complete monster book (book.html): a leather book with a spread for every monster, made only from what the app
// already has — the sticker, the story and its picture, Nur's drawings, the voices, the videos, the colouring page and,
// for a monster with a 3D model, "on the floor" (ar.html). Every page is open from the start.
// Pages are drawn at 600 x 840 and scaled to fit; on a wide screen two pages face each other (right, then left, as in
// a Hebrew book), on a phone held upright one page at a time. book.html#NN opens straight at monster NN.

const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const ASSET_V = "?v=3", AUDIO_V = "?v=7";
const asset = (id, file) => `kids/assets/m/${pad2(id)}/${file}${ASSET_V}`;
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const roomName = key => (ROOMS.find(r => r.key === key) || {}).name || "";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const app = read("nur-kids.v1") || {};
const met = {
  found: app.found || [],                              // the flashlight search in the house
  game: (read("nur-kids.visit") || {}).visited || [],  // the giant-house game
  sticker: read("nur-kids.real") || [],                // a QR sticker in the real house
};

/* ---------------- sound ---------------- */
let muted = !!app.muted;
const voice = new Audio();
let playingBtn = null;
function stopVoice() { voice.pause(); playingBtn?.classList.remove("playing"); playingBtn = null; }
function play(src, btn) {
  if (playingBtn === btn && !voice.paused) return stopVoice();
  stopVoice();
  if (muted) return;
  voice.src = src; voice.currentTime = 0;
  voice.play().catch(() => {});
  playingBtn = btn; btn?.classList.add("playing");
}
voice.addEventListener("ended", stopVoice);
// A page turning: a short brush of paper, made on the spot.
let ctx = null;
function rustle() {
  if (muted) return;
  try {
    ctx ||= new AudioContext();
    const len = ctx.sampleRate * .35, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len) ** 2 * .5;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = .7; g.gain.value = .35;
    src.buffer = buf; src.connect(f).connect(g).connect(ctx.destination); src.start();
  } catch { /* no Web Audio: a silent page */ }
}
function setMuted(on) {
  muted = on;
  if (on) stopVoice();
  $("#muteBtn").setAttribute("aria-pressed", String(on));
  try { localStorage.setItem("nur-kids.v1", JSON.stringify({ ...(read("nur-kids.v1") || {}), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => setMuted(!muted));
setMuted(muted);

/* ---------------- the pages ---------------- */
const ORN = `<div class="orn"><svg viewBox="0 0 300 22"><path d="M10 11h110M180 11h110" stroke="currentColor" stroke-width="2"/><path d="M150 3c-10 0-14 8-24 8 10 0 14 8 24 8s14-8 24-8c-10 0-14-8-24-8Z" fill="currentColor"/><circle cx="120" cy="11" r="3" fill="currentColor"/><circle cx="180" cy="11" r="3" fill="currentColor"/></svg></div>`;
const ICON = {
  sound: `<svg viewBox="0 0 48 48"><path d="M8 19h8l10-8v26l-10-8H8z" fill="currentColor"/><path d="M32 17c3 4 3 10 0 14M37 12c6 7 6 17 0 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`,
  talk: `<svg viewBox="0 0 48 48"><path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-9 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4Z" fill="currentColor"/></svg>`,
  play: `<svg viewBox="0 0 48 48"><path d="M16 10v28l23-14Z" fill="currentColor"/></svg>`,
  film: `<svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="4"/><path d="M6 17h36M6 31h36M14 10v7M24 10v7M34 10v7M14 31v7M24 31v7M34 31v7" stroke="currentColor" stroke-width="3"/></svg>`,
  brush: `<svg viewBox="0 0 48 48"><path d="M40 7 22 27l-3-3L37 6c1-1 3 0 3 1Z" fill="currentColor"/><path d="M18 26c-6 0-9 4-9 8 0 3-2 5-4 6 7 1 17 0 17-9Z" fill="currentColor"/></svg>`,
  pencil: `<svg viewBox="0 0 48 48"><path d="M10 38l2-9L32 9l7 7-20 20Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="m27 14 7 7" stroke="currentColor" stroke-width="4"/></svg>`,
  print: `<svg viewBox="0 0 48 48"><path d="M14 18V6h20v12M14 34H8V18h32v16h-6" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M14 28h20v14H14z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>`,
  floor: `<svg viewBox="0 0 48 48"><path d="M6 38 24 30l18 8-18 6Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><circle cx="24" cy="16" r="8" fill="currentColor"/></svg>`,
  search: `<svg viewBox="0 0 48 48"><circle cx="20" cy="20" r="11" fill="none" stroke="currentColor" stroke-width="5"/><path d="m29 29 11 11" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg>`,
  house: `<svg viewBox="0 0 48 48"><path d="M7 23 24 8l17 15M12 20v19h24V20" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>`,
  sock: `<svg viewBox="0 0 48 48"><path d="M17 5h14v20l8 7c4 4 1 11-5 10l-11-3c-5-1-7-5-6-9Z" fill="currentColor"/><path d="M17 11h14" stroke="#fff6e3" stroke-width="3"/></svg>`,
  flag: `<svg viewBox="0 0 48 48"><path d="M11 42V6" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M13 8h24l-5 8 5 8H13Z" fill="currentColor"/></svg>`,
  qr: `<svg viewBox="0 0 48 48"><path d="M8 8h12v12H8zM28 8h12v12H28zM8 28h12v12H8z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M28 28h5v5h-5zM35 35h5v5h-5zM28 37h4M37 28h3" stroke="currentColor" stroke-width="4"/></svg>`,
};
const stamp = (on, icon, text) => `<div class="stamp${on ? "" : " no"}">${ICON[icon]}${text}</div>`;
// Which recording to Emil or to Nur, for a monster that calls him by name (remembered with the AR page's choice).
let who = localStorage.getItem("nur-kids.ar-who") === "emil" ? "emil" : "nur";

function titlePage() {
  return `<div class="pg title-pg">${ORN}<h1>ספר<br>המפלצות<br>השלם</h1>
    <p>כל 46 המפלצות שגרות בבית של נור ואמיל,<br>כל אחת בדף שלה.</p>
    <figure class="frame"><img src="media/people/emil-and-nur.webp" alt="נור ואמיל"></figure>${ORN}</div>`;
}
// The whole family in one picture, in the house's own drawn style (media/book/family.webp). The monsters' rail does
// the contents' job.
function familyPage() {
  return `<div class="pg family-pg">${ORN}<h2>כל המשפחה</h2>
    <figure class="frame family-frame"><img src="media/book/family.webp?v=1" alt="כל 45 המפלצות עם נור ואמיל על מדרגות העץ בסלון"></figure>
    <p>נור, אמיל ו־45 המפלצות שגרות איתם בבית</p></div>`;
}
function monsterFront(m, n) {
  const ar = AR_MONSTERS[pad2(m.id)];
  const whoChips = ar?.emil ? `<div class="who">${["nur", "emil"].map(w => `<button data-who="${w}" aria-pressed="${who === w}" aria-label="${w === "nur" ? "לנור" : "לאמיל"}"><img src="kids/assets/avatars/${w}_stand.webp" alt=""></button>`).join("")}</div>` : "";
  return `<div class="pg">${ORN}
    <h2 class="mname">${esc(m.name)}</h2>
    <p class="where">${esc(m.where)}</p>
    <figure class="frame sticker-frame"><img src="${asset(m.id, "sticker.webp")}" alt="${esc(m.name)}"></figure>
    <ul class="traits">${m.traits.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
    <div class="stamps">${stamp(met.found.includes(m.id), "search", "נמצא<br>בחיפוש")}${stamp(met.game.includes(m.id), "house", "נפגש<br>במשחק")}${stamp(met.sticker.includes(m.id), "qr", "יצא<br>מהמדבקה")}</div>
    <div class="acts">
      <button class="btn" data-story="${m.id}">${ICON.sound}הסיפור</button>
      <button class="btn" data-write="${m.id}">${ICON.pencil}איך כותבים את השם שלי</button>
      ${ar ? `<button class="btn" data-talk="${m.id}">${ICON.talk}המפלצת מדברת</button>${whoChips}` : ""}
    </div>
    <div class="pnum">${n}</div></div>`;
}
function monsterBack(m, n) {
  const story = MONSTER_STORIES[m.id] || {};
  const ar = AR_MONSTERS[pad2(m.id)];
  const drawings = Array.from({ length: m.drawings }, (_, i) => `<button class="polaroid" data-img="${asset(m.id, `drawing${i}.webp`)}"><img src="${asset(m.id, `drawing${i}.webp`)}" alt="" loading="lazy"><span>נור צייר</span></button>`).join("");
  const clips = m.clips.length ? `<div class="films" aria-label="סרטונים">${ICON.film}${m.clips.map((c, i) => `<button data-video="${pad2(c)}" aria-label="סרטון ${i + 1}">${m.clips.length > 1 ? i + 1 : ICON.play}</button>`).join("")}</div>` : "";
  return `<div class="pg${m.id === RACE_HOST || m.id === TIDY_HOST ? " race-pg" : ""}">
    <h3 class="stitle">${esc(story.title || m.name)}</h3>
    ${story.illustration ? `<figure class="frame ill-frame"><img src="${story.illustration}" alt="" loading="lazy"></figure>` : ""}
    <p class="stext">${esc(story.text || "")}</p>
    <div class="extras">${drawings}${clips}
      <a class="btn" href="index.html#/color/${m.id}">${ICON.brush}לצבוע</a>
      <button class="btn" data-print="${m.id}">${ICON.print}להדפסה</button>
      ${ar ? `<a class="btn" href="ar.html?m=${pad2(m.id)}&floor=1">${ICON.floor}על הרצפה</a>` : ""}
    </div>
    ${m.id === RACE_HOST ? raceMedals() : ""}
    ${m.id === TIDY_HOST ? tidyBox() : ""}
    <div class="pnum">${n}</div></div>`;
}
// Gizron's page keeps the medals from his race (race.html, saved in nur-kids.race): a row of three per track,
// one for each level, and the way into the race.
const RACE_HOST = 15;
const RACE_TRACKS = [["carrot", "ערוגת הגזר", "🥕"], ["fig", "שורשי התאנה", "🌳"], ["ant", "מנהרות הנמלים", "🐜"], ["pipe", "צינור ההשקיה", "💧"]];
function raceMedals() {
  const medals = read("nur-kids.race")?.medals || {};
  const cell = (t, l, name) => { const p = medals[`${t}-${l}`]; return `<i class="${p ? "got" : ""}" aria-label="${name}">${["🥇", "🥈", "🥉"][p - 1] || ""}</i>`; };
  return `<div class="race-box">
    <a class="btn" href="race.html">${ICON.flag}המרוץ של גזרון</a>
    <div class="race-medals" aria-label="המדליות שלי במרוץ">${RACE_TRACKS.map(([t, name, ic]) => `<span class="rm" title="${name}"><b aria-hidden="true">${ic}</b>${cell(t, "easy", "קל")}${cell(t, "medium", "בינוני")}${cell(t, "hard", "קשה")}</span>`).join("")}</div>
  </div>`;
}
// Garbonit's page leads to her messy-room game (tidy.html), with how many rooms have been tidied (nur-kids.tidy).
const TIDY_HOST = 46;
function tidyBox() {
  const rounds = read("nur-kids.tidy")?.rounds || 0;
  return `<div class="race-box">
    <a class="btn" href="tidy.html">${ICON.sock}לסדר את החדר עם גרבונית</a>
    ${rounds ? `<p class="tidy-count">החדר סודר ${rounds === 1 ? "פעם אחת" : `${rounds} פעמים`}</p>` : ""}
  </div>`;
}
let myArt = [...(app.art || [])].reverse().slice(0, 9);   // newest first, as the page shows them
function artPage() {
  const art = myArt;
  return `<div class="pg toc"><h2>הציורים שלי</h2>${art.length
    ? `<div class="art-grid">${art.map((a, i) => `<button data-art="${i}"><img src="${a.data}" alt="ציור"></button>`).join("")}</div>`
    : `<p class="empty-note">עוד אין כאן ציורים.<br>ציור שמציירים בפינת הציור נשמר בדף הזה.</p>`}</div>`;
}
// The last page: a new drawing of Nur's goes to a private upload page on claude.ai (tools/new-monster/upload.html);
// docs/new-monster.md says what happens to it from there.
const NEW_MONSTER_URL = "https://claude.ai/artifact/8SKbuWG2Zynfg8emvXUGi9";
function endPage() {
  return `<div class="pg title-pg">${ORN}<h1 style="font-size:60px">סוף…<br>בינתיים</h1><p>אולי עוד מפלצת<br>מתחבאת איפשהו בבית?</p>
    <a class="btn new-monster" href="${NEW_MONSTER_URL}" target="_blank" rel="noopener">${ICON.pencil}יש לנו מפלצת חדשה!</a>${ORN}</div>`;
}

// The page list: the title and the contents, two pages for each monster, the drawings and the end.
const pages = [titlePage, familyPage];
MONSTERS.forEach(m => { pages.push(n => monsterFront(m, n), n => monsterBack(m, n)); });
pages.push(artPage, endPage);
const pageOf = id => 2 + MONSTERS.findIndex(m => m.id === id) * 2;

/* ---------------- layout ---------------- */
const book = $("#book"), R = $("#pageR"), L = $("#pageL");
let spread = true, tall = false, k = 1, at = 0, busy = false;
const RAIL = 104;   // the width of the monsters' rail beside the book
function layout() {
  const w = innerWidth, h = innerHeight;
  // A phone held sideways: two whole pages would be too small to read, so one wide page scrolls up and down.
  tall = w > h && h <= 500;
  spread = !tall && w > h * 1.05 && w >= 640;
  book.classList.toggle("tall", tall);
  book.classList.toggle("single", !spread);
  const room = { w: w - (spread ? 170 + RAIL : tall ? 150 + RAIL : 24), h: h - (spread ? 110 : 190) };
  book.style.marginRight = spread || tall ? `${RAIL}px` : "";
  rail.classList.toggle("drawer", !spread && !tall);
  const pageW = tall ? Math.min(room.w, 640) : Math.min(spread ? room.w / 2 : room.w, room.h * 600 / 840);
  const coverW = tall ? (h - 24) * 600 / 840 : pageW;
  k = pageW / 600;
  document.documentElement.style.setProperty("--bw", `${pageW * (spread ? 2 : 1)}px`);
  document.documentElement.style.setProperty("--bh", `${tall ? h - 24 : pageW * 840 / 600}px`);
  document.documentElement.style.setProperty("--ph", `${pageW * 840 / 600}px`);
  document.documentElement.style.setProperty("--cw", `${coverW}px`);
  document.documentElement.style.setProperty("--ch", `${coverW * 840 / 600}px`);
  if (spread && at % 2) at -= 1;
  show();
}
const sheet = i => (i >= 0 && i < pages.length ? `<div class="paper"></div><div class="sheet" style="transform:scale(${k})">${pages[i](i + 1)}</div>` : `<div class="paper"></div>`);
function fill(slot, i) { slot.innerHTML = sheet(i); slot.scrollTop = 0; }
function show() {
  fill(R, at);
  if (spread) fill(L, at + 1);
  $("#prev").disabled = at <= 0;
  $("#next").disabled = at + (spread ? 2 : 1) >= pages.length;
  markRail();
}

/* ---------------- the monsters' rail ---------------- */
const rail = $("#rail");
rail.innerHTML = MONSTERS.map(m => `<button data-goto="${m.id}"><img src="${asset(m.id, "sticker.webp")}" alt="">${esc(m.name)}</button>`).join("");
// The monster (or monsters) on the open pages lights up, and the rail scrolls to keep it in sight.
function markRail() {
  const shown = new Set([at, at + (spread ? 1 : 0)].map(i => MONSTERS[Math.floor((i - 2) / 2)]?.id).filter(id => id && at >= 2));
  let first = null;
  for (const b of rail.children) {
    const on = shown.has(+b.dataset.goto);
    b.classList.toggle("here", on);
    if (on && !first) first = b;
  }
  if (first && !rail.hidden) rail.scrollTo({ top: first.offsetTop - rail.clientHeight / 2 + first.offsetHeight / 2, behavior: "smooth" });
}
rail.addEventListener("click", e => {
  const b = e.target.closest("[data-goto]");
  if (!b) return;
  rustle(); openBook(); goTo(pageOf(+b.dataset.goto));
  rail.classList.remove("out");
});

/* ---------------- turning pages ---------------- */
function turn(dir) {
  const step = spread ? 2 : 1, to = at + dir * step;
  if (busy || to < 0 || to >= pages.length) return;
  busy = true; stopVoice(); rustle();
  const leaf = document.createElement("div");
  if (spread) {
    // Forward, the left page turns over onto the right; back, the right page turns over onto the left.
    leaf.className = `leaf ${dir > 0 ? "from-left" : "from-right"}`;
    leaf.innerHTML = `<div class="face front right-face">${sheet(dir > 0 ? at + 1 : at)}</div><div class="face back">${sheet(dir > 0 ? to : to + 1)}</div>`;
    book.append(leaf);
    if (dir > 0) fill(L, to + 1); else fill(R, to);
  } else {
    // One page at a time: it lifts away (forward) or comes back down (back).
    leaf.className = `leaf ${dir > 0 ? "from-left" : "from-right"}`;
    leaf.innerHTML = `<div class="face front">${sheet(dir > 0 ? at : to)}</div>`;
    book.append(leaf);
    if (dir > 0) { leaf.firstElementChild.scrollTop = R.scrollTop; fill(R, to); }
  }
  const done = () => {
    if (!leaf.isConnected) return;
    at = to; leaf.remove(); show(); busy = false;
  };
  requestAnimationFrame(() => requestAnimationFrame(() => leaf.classList.add("go")));
  leaf.addEventListener("transitionend", e => { if (e.target === leaf && e.propertyName === "transform") done(); });
  setTimeout(done, 1100);   // in case no transition runs (reduced motion, a hidden tab)
}
function goTo(i) {
  stopVoice();
  at = spread ? i - (i % 2) : i;
  show();
}
$("#next").addEventListener("click", () => turn(1));
$("#prev").addEventListener("click", () => turn(-1));
// The contents knob: on an upright phone it slides the monsters' rail out; otherwise it opens the first pages.
$("#contents").addEventListener("click", () => {
  if (!spread && !tall) { rail.classList.toggle("out"); return; }
  openBook(); goTo(1);
});
addEventListener("keydown", e => {
  if (e.key === "ArrowLeft") turn(1);
  if (e.key === "ArrowRight") turn(-1);
  if (e.key === "Escape") closeViewer();
});
// A swipe: pulling the page from left to right turns forward (as the left page goes over to the right).
let down = null;
book.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY }; });
book.addEventListener("pointerup", e => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  down = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx > 0 ? 1 : -1);
});

/* ---------------- what the buttons on the pages do ---------------- */
book.addEventListener("click", e => {
  const b = e.target.closest("button, a");
  if (!b || b.closest(".leaf")) return;
  const d = b.dataset;
  if (d.goto) { rustle(); goTo(pageOf(+d.goto)); }
  else if (d.story) play(MONSTER_STORIES[+d.story]?.voice + AUDIO_V, b);
  else if (d.talk) {
    const nn = pad2(+d.talk), emil = who === "emil" && AR_MONSTERS[nn]?.emil;
    play(emil ? `media/ar/emil/${nn}.mp3` : `media/ar/${nn}.mp3`, b);
  }
  else if (d.who) {
    who = d.who;
    try { localStorage.setItem("nur-kids.ar-who", who); } catch { /* private mode */ }
    for (const c of book.querySelectorAll("[data-who]")) c.setAttribute("aria-pressed", String(c.dataset.who === who));
  }
  else if (d.write) { stopVoice(); Notebook.open(MONSTERS.find(m => m.id === +d.write), asset(+d.write, "sticker.webp"), muted); }
  else if (d.print) printColoring(+d.print);
  else if (d.img) openViewer(d.img);
  else if (d.art) openViewer(myArt[+d.art].data, null, myArt[+d.art]);
  else if (d.video) openViewer(null, `media/video/${d.video}.mp4`);
});
// Printing: first the sheet is shown and the question asked, on screen and aloud; then it is printed alone on an A4
// sheet (kids/printer.js), with the monster's QR code at the foot (scanning it brings the monster up in AR).
// A coloring page, or a drawing the child colored or drew ("הציורים שלי"), printed in its colors: a black-and-white
// printer turns them into greys by itself.
// The same window asks before a saved drawing is deleted.
let printWhat = null, deleting = null;
function askFor(img, text, yes) {
  $("#askImg").src = img;
  $("#askText").textContent = text;
  $("#askYes").textContent = yes;
  $("#printAsk").hidden = false;
}
function askPrint(what, img, text, voice) {
  printWhat = what; deleting = null;
  askFor(img, text, "כן, להדפיס");
  play(voice, null);
}
function askDelete(art) {
  deleting = art; printWhat = null;
  stopVoice();
  askFor(art.data, "למחוק את הציור הזה?", "כן, למחוק");
}
// The drawings live in the kids' app's store (nur-kids.v1); the book takes the one deleted out of it and redraws.
function deleteArt(a) {
  const s = read("nur-kids.v1") || {};
  s.art = (s.art || []).filter(x => x.at !== a.at || x.data !== a.data);
  try { localStorage.setItem("nur-kids.v1", JSON.stringify(s)); } catch { /* private mode */ }
  myArt = [...s.art].reverse().slice(0, 9);
  closeViewer();
  show();
}
function printColoring(id) {
  askPrint({ monster: id }, asset(id, "coloring.webp"), "רוצים להדפיס את דף הצביעה הזה?", "kids/assets/voice/print_ask.mp3?v=2");
}
$("#askYes").addEventListener("click", () => {
  stopVoice();
  $("#printAsk").hidden = true;
  if (deleting) { deleteArt(deleting); deleting = null; }
  else printSheet(printWhat);
});
$("#askNo").addEventListener("click", () => { stopVoice(); $("#printAsk").hidden = true; });
// A drawing of the child's own opens with a print button and a delete button beside it.
let viewerArt = null;
$("#viewerTrash").addEventListener("click", () => { if (viewerArt) askDelete(viewerArt); });
$("#viewerPrint").addEventListener("click", () => {
  if (viewerArt) askPrint({ monster: viewerArt.m || 0, art: viewerArt.data }, viewerArt.data, "רוצים להדפיס את הציור הזה?", "kids/assets/voice/print_art.mp3?v=1");
});
function openViewer(img, video, art = null) {
  stopVoice();
  viewerArt = art;
  $("#viewerPrint").hidden = !art;
  $("#viewerTrash").hidden = !art;
  $("#viewerImg").hidden = !img; $("#viewerVideo").hidden = !video;
  if (img) $("#viewerImg").src = img;
  if (video) { const v = $("#viewerVideo"); v.src = video; v.muted = muted; v.play().catch(() => {}); }
  $("#viewer").hidden = false;
}
function closeViewer() { $("#viewerVideo").pause(); $("#viewer").hidden = true; }
$("#viewerClose").addEventListener("click", closeViewer);

/* ---------------- opening the book ---------------- */
function openBook() {
  const cover = $("#cover");
  if (cover.classList.contains("open")) return;
  cover.classList.add("open");
  book.hidden = false; rail.hidden = false; $("#next").hidden = false; $("#prev").hidden = false;
  requestAnimationFrame(markRail);
  setTimeout(() => { cover.hidden = true; }, 1000);
}
$("#cover").addEventListener("click", () => { rustle(); openBook(); });
addEventListener("resize", layout);
layout();
// book.html#NN: straight to that monster, the cover already open.
const start = /^#(\d{1,2})$/.exec(location.hash);
if (start && MONSTERS.some(m => m.id === +start[1])) { $("#cover").hidden = true; openBook(); goTo(pageOf(+start[1])); }
