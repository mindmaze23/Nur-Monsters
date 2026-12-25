"use strict";

// The writing notebook: a monster teaches how to write its name (opened from its page in book.html).
// A lined page with the monster's sticker; a little pencil writes the name in print letters (kids/letters.js) while
// the monster's voice spells it out, from one recording cut at its pauses (media/write/NN.mp3, WRITE_CUES from
// tools/write/cues.py: the introduction, then one piece per letter, then the closing line). Three rounds, each ending
// in a stop: (1) "my name is... and this is how you write it", every letter named as it is drawn; (2) only the
// letter names, slowly; (3) one letter, then a stop until the child has written it on paper and taps on. Then a
// fanfare, stars, and "I hope I helped you learn to write". Without a recording it runs silently, each letter's
// name written under it.

const Notebook = (() => {
  const SVGNS = "http://www.w3.org/2000/svg";
  const GAP = 14, SPEED = 260;       // space between letters; pencil speed, in letter units a second
  let el = null, run = 0, audio = null, muted = false, current = null;

  const wait = ms => new Promise(r => setTimeout(r, ms));
  function build() {
    el = document.createElement("div");
    el.id = "notebook";
    el.className = "notebook";
    el.hidden = true;
    el.innerHTML = `
      <div class="nb-page">
        <div class="nb-margin" aria-hidden="true"></div>
        <img class="nb-sticker" alt="">
        <h2 class="nb-title"></h2>
        <div class="nb-steps" aria-hidden="true"><i></i><i></i><i></i></div>
        <svg class="nb-write" aria-hidden="true"></svg>
        <p class="nb-say" aria-live="polite"></p>
        <div class="nb-bar"><button class="btn nb-go"></button></div>
        <div class="nb-stars" aria-hidden="true"></div>
      </div>
      <button class="knob nb-close" aria-label="סגירה"><svg viewBox="0 0 48 48"><path d="m13 13 22 22m0-22L13 35" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg></button>`;
    document.body.append(el);
    el.querySelector(".nb-close").addEventListener("click", close);
    audio = new Audio();
  }

  /* ---------- the name on the line ---------- */
  let shapes = [];   // per character: { ch, x, paths: [SVGPathElement], len: [..] }
  function lay(name) {
    const svg = el.querySelector(".nb-write");
    svg.innerHTML = "";
    const chars = [...name].filter(c => LETTER_STROKES[c]);
    const total = chars.reduce((s, c) => s + LETTER_STROKES[c].w, 0) + GAP * (chars.length - 1);
    svg.setAttribute("viewBox", `-10 -50 ${total + 20} 230`);
    // The notebook's guide lines: the top line and the baseline, and a fainter one for the tails.
    for (const [y, cls] of [[0, "top"], [100, "base"], [160, "tail"]]) {
      const l = document.createElementNS(SVGNS, "line");
      Object.entries({ x1: -10, x2: total + 10, y1: y, y2: y, class: `nb-line ${cls}` }).forEach(([k, v]) => l.setAttribute(k, v));
      svg.append(l);
    }
    shapes = [];
    let right = total;
    for (const ch of chars) {
      const L = LETTER_STROKES[ch], x = right - L.w;
      const g = document.createElementNS(SVGNS, "g");
      g.setAttribute("transform", `translate(${x} 0)`);
      const paths = L.d.map(d => {
        const p = document.createElementNS(SVGNS, "path");
        p.setAttribute("d", d); p.setAttribute("class", "nb-ink");
        g.append(p);
        return p;
      });
      svg.append(g);
      shapes.push({ ch, x, paths, len: paths.map(p => p.getTotalLength()), quiet: !!L.quiet });
      right = x - GAP;
    }
    const pencil = document.createElementNS(SVGNS, "g");
    pencil.setAttribute("class", "nb-pencil");
    pencil.innerHTML = `<g transform="rotate(-35)"><path d="M0 0 L8 -14 H-8 Z" fill="#f2c79a"/><path d="M0 0 L2.6 -4.5 H-2.6 Z" fill="#3a2414"/><rect x="-8" y="-74" width="16" height="60" fill="#f6c443" stroke="#8a5a1c" stroke-width="2"/><rect x="-8" y="-82" width="16" height="9" fill="#c9c9c9"/><rect x="-8" y="-94" width="16" height="12" rx="4" fill="#f08aa0"/></g>`;
    svg.append(pencil);
    clear();
    return shapes;
  }
  function clear() {
    for (const s of shapes) s.paths.forEach((p, i) => { p.style.strokeDasharray = s.len[i]; p.style.strokeDashoffset = s.len[i]; });
    movePencil(shapes.length ? shapes[0].x + LETTER_STROKES[shapes[0].ch].w + 6 : 0, -10);
  }
  function movePencil(x, y) { el.querySelector(".nb-pencil").setAttribute("transform", `translate(${x} ${y})`); }
  // The pencil draws one letter, stroke by stroke; at least `ms` long so it lasts as long as its name is said.
  async function draw(i, ms, token) {
    const s = shapes[i], sum = s.len.reduce((a, b) => a + b, 0);
    const per = Math.max(ms || 0, sum / SPEED * 1000);
    for (let k = 0; k < s.paths.length; k++) {
      const p = s.paths[k], len = s.len[k], dur = per * len / sum, t0 = performance.now();
      await new Promise(done => {
        const step = now => {
          if (token !== run) return done();
          const u = Math.min(1, (now - t0) / dur);
          p.style.strokeDashoffset = len * (1 - u);
          const pt = p.getPointAtLength(len * u);
          movePencil(s.x + pt.x, pt.y);
          u < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      });
    }
  }

  /* ---------- the voice ---------- */
  // Plays one piece of the recording (seconds from, to) and resolves when it ends; silent pieces take `fallback` ms.
  function say(piece, fallback, token) {
    if (!piece || muted || !audio.src) return wait(fallback);
    const [from, to] = piece;
    return new Promise(done => {
      audio.currentTime = from;
      audio.play().catch(() => {});
      const watch = () => {
        if (token !== run) { audio.pause(); return done(); }
        if (audio.currentTime >= to || audio.ended) { audio.pause(); return done(); }
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
      setTimeout(() => { if (token === run && !audio.paused) { audio.pause(); } done(); }, (to - from) * 1000 + 1500);
    });
  }
  const caption = t => { el.querySelector(".nb-say").textContent = t; };
  function button(label) {
    const b = el.querySelector(".nb-go");
    b.textContent = label; b.hidden = false;
    return new Promise(r => { b.onclick = () => { b.hidden = true; r(); }; });
  }
  function steps(n) { el.querySelectorAll(".nb-steps i").forEach((d, i) => d.classList.toggle("on", i < n)); }

  /* ---------- the three rounds ---------- */
  async function lesson(m, cue, token) {
    const pieces = cue?.pieces || [], lettersAt = [];
    let j = 0;
    shapes.forEach((s, i) => { if (!s.quiet) lettersAt[i] = pieces[1 + j++]; });
    const named = i => LETTER_NAMES[shapes[i].ch] || "";
    const alive = () => token === run;

    // Round 1: the whole explanation, every letter named as it is drawn.
    steps(1); clear();
    caption(`השם שלי הוא ${m.name}, וככה כותבים את השם שלי:`);
    await say(pieces[0], 2200, token);
    for (let i = 0; i < shapes.length && alive(); i++) {
      if (!shapes[i].quiet) caption(named(i));
      const piece = lettersAt[i];
      await Promise.all([draw(i, piece ? (piece[1] - piece[0]) * 1000 : 700, token), shapes[i].quiet ? 0 : say(piece, 700, token)]);
      await wait(250);
    }
    if (!alive()) return;
    caption(""); await button("עוד פעם, רק האותיות");

    // Round 2: only the letter names, slowly.
    steps(2); clear();
    for (let i = 0; i < shapes.length && alive(); i++) {
      if (!shapes[i].quiet) caption(named(i));
      const piece = lettersAt[i];
      await Promise.all([draw(i, 1400, token), shapes[i].quiet ? 0 : say(piece, 900, token)]);
      await wait(900);
    }
    if (!alive()) return;
    caption(""); await button("ועכשיו אות אחרי אות");

    // Round 3: one letter, then a stop while the child writes it in the notebook beside them.
    steps(3); clear();
    for (let i = 0; i < shapes.length && alive(); i++) {
      if (shapes[i].quiet) { await draw(i, 500, token); continue; }
      caption(named(i));
      await Promise.all([draw(i, 1400, token), say(lettersAt[i], 900, token)]);
      if (!alive()) return;
      await button(i === shapes.length - 1 ? "סיימתי!" : "כתבתי, הלאה");
    }
    if (!alive()) return;

    // The end: a fanfare, stars, and a thank-you.
    caption("אני מקווה שעזרתי לך ללמוד לכתוב!");
    if (!muted) { const f = new Audio("kids/assets/sfx/fanfare.mp3"); f.volume = .7; f.play().catch(() => {}); }
    stars();
    await wait(1200);
    await say(pieces[pieces.length - 1], 1500, token);
    if (alive()) await button("עוד פעם מההתחלה");
    if (alive()) lesson(m, cue, token);
  }
  function stars() {
    const box = el.querySelector(".nb-stars");
    for (let i = 0; i < 26; i++) {
      const s = document.createElement("i");
      s.textContent = "★";
      s.style.cssText = `left:${50 + (Math.random() - .5) * 20}%;top:55%;--dx:${(Math.random() - .5) * 900}px;--dy:${-200 - Math.random() * 420}px;--r:${Math.random() * 720 - 360}deg;color:hsl(${40 + Math.random() * 30} 95% 60%);font-size:${24 + Math.random() * 30}px`;
      box.append(s);
      setTimeout(() => s.remove(), 1800);
    }
  }

  /* ---------- opening and closing ---------- */
  function open(m, sticker, isMuted) {
    if (!el) build();
    muted = isMuted; current = m;
    const nn = String(m.id).padStart(2, "0"), cue = (typeof WRITE_CUES !== "undefined" ? WRITE_CUES : {})[nn];
    audio.src = cue ? `media/write/${nn}.mp3` : "";
    el.querySelector(".nb-sticker").src = sticker;
    el.querySelector(".nb-title").textContent = `${m.name}: איך כותבים את השם שלי`;
    el.querySelector(".nb-go").hidden = true;
    lay(m.name);
    el.hidden = false;
    const token = ++run;
    lesson(m, cue, token);
  }
  function close() { run++; audio?.pause(); if (el) el.hidden = true; }
  addEventListener("keydown", e => { if (e.key === "Escape" && el && !el.hidden) close(); });
  return { open, close, get isOpen() { return !!el && !el.hidden; } };
})();
