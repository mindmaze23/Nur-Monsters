/* "Gizron's race": a kart race in the tunnels under the garden beds (from Gizron's story, monster 15). Nur or Emil
   drives against Gizron and two monsters that suit the track. Everything in the tunnel is built here in code.
   The racing works along the track: each racer has a distance along the loop (s), a side offset (d) and a speed (v).
   Bends push a kart outwards with its speed, so steering matters even on easy; the walls clamp it and slow it down.
   Four tracks x three levels = 12 layouts, all open from the start. The menu picks the driver, the level and the
   track, and the world is rebuilt in place (no page load, so the sound that the first tap opened keeps working).
   See docs/superpowers/specs/2026-12-26-gizron-race-design.md. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const PARAMS = new URLSearchParams(location.search);
const QUIET = PARAMS.has("mute");
const AUTO = PARAMS.has("auto");         // checks: the player's kart drives itself like a monster
const LAPS = 3;
const STEP = 1;                          // metres between the track's samples
const STEER = 6.5;                       // sideways metres a second at full steering
const KEY = "nur-kids.race";
const S = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
S.medals ||= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };

/* ---------------- tracks and levels ---------------- */
// A loop is drawn from points round an oval that wobbles in and out (lobes) and up and down (hills).
function loop({ rx, rz, lobes, wobble, hills, hill, n = 28, turn = 0 }) {
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, r = 1 + wobble * Math.sin(lobes * a + turn);
    return [rx * r * Math.cos(a), hill * Math.sin(hills * a), rz * r * Math.sin(a)];
  });
}
const TRACKS = {
  carrot: { name: "ערוגת הגזר", rivals: [15, 45, 27], h: 4.8,
    shape: { rx: 92, rz: 62, lobes: 3, wobble: .17, hills: 2, hill: 3.2 },
    soil: ["#9a6236", "#7d4b28", "#b9814f"], floor: ["#c08a55", "#a87443", "#d8a873"],
    fog: 0x2b1a10, sky: 0xffe9c8, ground: 0x6a4428, lamp: 0xffd59a },
  fig: { name: "שורשי התאנה", rivals: [15, 22, 16], h: 5,
    shape: { rx: 104, rz: 70, lobes: 2, wobble: .2, hills: 3, hill: 4, turn: .8 },
    soil: ["#6e4a2c", "#4f321c", "#8d6440"], floor: ["#8a6440", "#6e4c2c", "#a98058"],
    fog: 0x1d130b, sky: 0xffe2c0, ground: 0x4a3020, lamp: 0xffc98a },
  ant: { name: "מנהרות הנמלים", rivals: [15, 21, 12], h: 4.2,
    shape: { rx: 82, rz: 66, lobes: 5, wobble: .11, hills: 2, hill: 2.4, n: 40, turn: .4 },
    soil: ["#c0703c", "#9a5228", "#dc9460"], floor: ["#d08a52", "#b06c38", "#e8aa74"],
    fog: 0x2e160c, sky: 0xffe0c4, ground: 0x7a3e20, lamp: 0xffcf96 },
  pipe: { name: "צינור ההשקיה", rivals: [15, 40, 31], h: 4.8, pipe: true,
    shape: { rx: 90, rz: 68, lobes: 4, wobble: .13, hills: 2, hill: 2.8, n: 32, turn: 1.3 },
    soil: ["#4f9a52", "#3a7a3e", "#86cc80"], floor: ["#6aa8a0", "#4f8a84", "#9cd4c8"],
    fog: 0x0f2418, sky: 0xe6fff0, ground: 0x2e5a40, lamp: 0xd8fff0 },
};
const LEVELS = {
  // auto: the kart drives itself; top: the player's top speed; pace: each rival's share of it; drift: how hard bends
  // push; sharp: how much more the loop wobbles; roots: roots across the floor; forks: places where the tunnel splits;
  // wait / catchUp: how much a monster far ahead of the child eases off, and how much one far behind pushes.
  easy: { name: "קל", auto: true, top: 15, pace: [.95, .88, .84], drift: .3, width: 8, wait: .3, catchUp: .06, sharp: 1, roots: 0, forks: 0 },
  medium: { name: "בינוני", auto: false, top: 17, pace: [.97, .92, .88], drift: .36, width: 7, wait: .22, catchUp: .08, sharp: 1.28, roots: 6, forks: 0 },
  hard: { name: "קשה", auto: false, top: 19, pace: [1, .95, .91], drift: .42, width: 5.6, wait: .14, catchUp: .1, sharp: 1.5, roots: 8, forks: 2 },
};
let trackKey = TRACKS[PARAMS.get("t")] ? PARAMS.get("t") : (TRACKS[S.track] ? S.track : "carrot");
let levelKey = LEVELS[PARAMS.get("l")] ? PARAMS.get("l") : (LEVELS[S.level] ? S.level : "easy");
let kidPick = ["nur", "emil"].includes(PARAMS.get("k")) ? PARAMS.get("k") : (S.kid || "nur");
let track = TRACKS[trackKey], level = LEVELS[levelKey];
let W = 8, HW = 4.3, H = 4.8;

/* ---------------- sound ---------------- */
const APP_KEY = "nur-kids.v1";
const appState = () => { try { return JSON.parse(localStorage.getItem(APP_KEY)) || {}; } catch { return {}; } };
let muted = QUIET || !!appState().muted;
const sfx = (name, vol = .6) => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = vol; a.play().catch(() => {}); };
const music = new Audio("kids/assets/music/party.mp3");
music.loop = true; music.volume = .16; music.muted = muted;
let actx = null, engine = null;
// The first tap opens the sound (browsers keep it shut until then).
function unlockAudio() {
  if (QUIET) return;
  try { actx ||= new AudioContext(); actx.resume?.(); } catch { /* no web audio */ }
}
// Short sounds made here in code: a beep, a sweep of noise, a thud.
function tone(freq, { to = freq, dur = .15, type = "sine", vol = .25, at = 0 } = {}) {
  if (muted || !actx) return;
  const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + .05);
}
let noiseBuf = null;
function whoosh({ from = 400, to = 2600, dur = .55, vol = .3 } = {}) {
  if (muted || !actx) return;
  if (!noiseBuf) {
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; f.type = "bandpass"; f.Q.value = 2.5;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  src.connect(f).connect(g).connect(actx.destination); src.start(t); src.stop(t + dur + .05);
}
const SOUND = {
  beep: () => tone(520, { dur: .22, type: "triangle", vol: .3 }),
  go: () => { tone(880, { dur: .5, type: "triangle", vol: .32 }); tone(1320, { dur: .5, type: "sine", vol: .14 }); },
  carrot: () => { tone(880, { to: 1100, dur: .08, vol: .2 }); tone(1320, { to: 1760, dur: .14, vol: .18, at: .07 }); },
  boost: () => { whoosh(); tone(300, { to: 900, dur: .45, type: "sawtooth", vol: .06 }); },
  sun: () => { tone(660, { to: 990, dur: .3, vol: .12 }); tone(990, { to: 1320, dur: .35, vol: .1, at: .1 }); },
  bump: () => { tone(110, { to: 55, dur: .2, type: "sine", vol: .4 }); whoosh({ from: 300, to: 120, dur: .16, vol: .2 }); },
  root: () => { tone(160, { to: 70, dur: .25, type: "triangle", vol: .4 }); tone(240, { to: 120, dur: .12, type: "square", vol: .05, at: .05 }); },
};
// The engine is two low buzzing notes through a soft filter; its pitch follows the player's speed.
function startEngine() {
  if (engine || QUIET || !actx) return;
  const gain = actx.createGain(), filter = actx.createBiquadFilter(), a = actx.createOscillator(), b = actx.createOscillator();
  a.type = "sawtooth"; b.type = "square"; filter.type = "lowpass"; filter.frequency.value = 520;
  gain.gain.value = 0;
  a.connect(filter); b.connect(filter); filter.connect(gain).connect(actx.destination);
  a.start(); b.start();
  engine = { gain, a, b };
}
function setEngine(speed, on) {
  if (!engine) return;
  const t = actx.currentTime, f = 55 + speed * 6;
  engine.a.frequency.setTargetAtTime(f, t, .08);
  engine.b.frequency.setTargetAtTime(f * 1.5, t, .08);
  engine.gain.gain.setTargetAtTime(on && !muted ? .045 : 0, t, .1);
}
// Spoken lines, for when they are recorded: media/race/NAME.mp3. Add a line's name here once its file is in place;
// until then it is skipped without a sound. The list of lines is in the design doc ("Voice lines to record").
const VOICES = new Set(["g-ready", "g-lap", "g-last", "g-drop", "g-sun", "g-win", "g-kidwin", "g-thirsty", "s-menu", "s-easy", "s-gas", "s-carrot", "s-fig", "s-ant", "s-pipe", "s-medal"]);
let speaking = null;
function voice(name) {
  if (muted || !VOICES.has(name)) return;
  speaking?.pause();
  speaking = new Audio(`media/race/${name}.mp3`); speaking.volume = .9;
  speaking.play().catch(() => {});
}
function setMuted(on) {
  muted = on;
  music.muted = on;
  if (on) speaking?.pause();
  const btn = $("#muteBtn");
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "להחזיר את הצלילים" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...appState(), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => {
  unlockAudio(); setMuted(!muted);
  if (!muted && (state === "race" || state === "count")) music.play().catch(() => {});
});
setMuted(muted);

/* ---------------- the scene ---------------- */
const canvas = $("#view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2b1a10, 22, 80);
scene.background = new THREE.Color(0x2b1a10);
const camera = new THREE.PerspectiveCamera(68, 1, .1, 200);
const hemi = new THREE.HemisphereLight(0xffe9c8, 0x6a4428, 1.9);
scene.add(hemi);
const lantern = new THREE.PointLight(0xffd59a, 22, 30, 1.2);   // a warm glow that travels with the player
scene.add(lantern);
let world = new THREE.Group();
scene.add(world);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

/* ---------------- the track along the loop ---------------- */
const UP = new THREE.Vector3(0, 1, 0);
// The current layout: its samples, and per sample the tunnel's half width, the island of a fork and its sunny side.
let L = 1, N = 1, DS = 1, pts = [], TAN = [], RIGHT = [], KAPPA = new Float32Array(1), HWS = new Float32Array(1),
  ISL = new Float32Array(1), FORKF = new Float32Array(1), SUNS = new Int8Array(1);
let forks = [], roots = [], suns = [], drops = [], carrots = [];
const wrap = s => ((s % L) + L) % L;
const sample = (arr, s) => { const x = wrap(s) / DS, i = Math.floor(x) % N, f = x - Math.floor(x); return arr[i] * (1 - f) + arr[(i + 1) % N] * f; };
const hwAt = s => sample(HWS, s);
const islAt = s => sample(ISL, s);
const forkAt = s => sample(FORKF, s);
const limAt = s => hwAt(s) - 1.05;            // how far from the middle a kart can go before it meets the wall
const newAt = () => ({ pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3(), kappa: 0 });
// The track at distance s: its centre on the floor, its direction, its right-hand side and how much it bends.
function at(s, out = newAt()) {
  const x = wrap(s) / DS, i = Math.floor(x) % N, j = (i + 1) % N, f = x - Math.floor(x);
  out.pos.lerpVectors(pts[i], pts[j], f);
  out.tan.lerpVectors(TAN[i], TAN[j], f).normalize();
  out.right.lerpVectors(RIGHT[i], RIGHT[j], f).normalize();
  out.kappa = KAPPA[i] * (1 - f) + KAPPA[j] * f;
  return out;
}
const look = newAt(), ahead = newAt(), behind = newAt(), spot = newAt();
function makeLoop(shape) {
  const curve = new THREE.CatmullRomCurve3(loop(shape).map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, "centripetal");
  const len = curve.getLength(), n = Math.round(len / STEP);
  const p = curve.getSpacedPoints(n); p.pop();
  return { len, n, p };
}
function layTrack() {
  // Sharper levels wobble more; if a bend would be tighter than the tunnel can take, the wobble is eased back.
  let wob = track.shape.wobble * level.sharp, minR = 0;
  for (let tries = 0; tries < 8; tries++) {
    const made = makeLoop({ ...track.shape, wobble: wob, hill: track.shape.hill * (1 + (level.sharp - 1) * .6) });
    L = made.len; N = made.n; DS = L / N; pts = made.p;
    TAN = []; RIGHT = [];
    for (let i = 0; i < N; i++) {
      const t = pts[(i + 1) % N].clone().sub(pts[(i + N - 1) % N]).normalize();
      TAN.push(t); RIGHT.push(new THREE.Vector3(-t.z, 0, t.x).normalize());
    }
    const raw = new Float32Array(N);
    for (let i = 0; i < N; i++) raw[i] = TAN[(i + 2) % N].clone().sub(TAN[(i + N - 2) % N]).dot(RIGHT[i]) / (4 * DS);
    KAPPA = new Float32Array(N);
    for (let i = 0; i < N; i++) { let a = 0; for (let k = -4; k <= 4; k++) a += raw[(i + k + N) % N]; KAPPA[i] = a / 9; }
    let kmax = 0; for (const k of KAPPA) kmax = Math.max(kmax, Math.abs(k));
    minR = 1 / kmax;
    if (minR > HW * 2.6) break;
    wob *= .85;
  }
  HWS = new Float32Array(N).fill(HW); ISL = new Float32Array(N); FORKF = new Float32Array(N); SUNS = new Int8Array(N);
  // Forks (hard): the tunnel splits round an island of earth on straight-ish stretches; one side is in the sun and
  // quicker (Gizron always knows which).
  forks = [];
  const FL = 64, RAMP = 13, ISLW = 1.3, HWF = ISLW + W * .8 + .3;
  const R = rng(trackKey.length * 31 + 7);
  for (let f = 0; f < level.forks; f++) {
    let best = null;
    for (let s = 50; s < L - FL - 40; s += 4) {
      if (forks.some(o => Math.abs(s - o.s) < FL + 60)) continue;
      let cost = 0;
      for (let k = 0; k < FL; k += 2) cost = Math.max(cost, Math.abs(KAPPA[Math.floor((s + k) / DS) % N]));
      if (!best || cost < best.cost) best = { s, cost };
    }
    if (!best) break;
    forks.push({ s: best.s, e: best.s + FL, sun: R() < .5 ? -1 : 1 });
  }
  for (const fk of forks) {
    for (let i = 0; i < N; i++) {
      const s = i * DS;
      if (s < fk.s || s > fk.e) continue;
      const u = Math.min(s - fk.s, fk.e - s) / RAMP, f = u >= 1 ? 1 : u * u * (3 - 2 * u);
      HWS[i] = HW + (HWF - HW) * f; ISL[i] = ISLW * f; FORKF[i] = f; SUNS[i] = fk.sun;
    }
  }
  return minR;
}
const inFork = (s, pad = 0) => forks.some(f => { const w = wrap(s); return w > f.s - pad && w < f.e + pad; });

/* ---------------- textures, drawn here in the Nuri style ---------------- */
function rng(seed) { seed = Math.max(1, Math.floor(seed) % 2147483646); return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function earthTexture([base, dark, light], { pebbles = 60, roots = 10, lanes = false, seed = 7 } = {}) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  // Soft blotches of darker and lighter earth (drawn nine times over so the texture repeats without a seam).
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() * 512, rad = 20 + r() * 60;
    g.fillStyle = (r() < .5 ? dark : light) + "33";
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + ox, y + oy, rad, rad * .7, r() * 3, 0, 7); g.fill(); }
  }
  if (lanes) {
    g.fillStyle = light + "55";
    g.fillRect(118, 0, 40, 512); g.fillRect(354, 0, 40, 512);
  }
  // Pebbles: round, light, with a dark outline, like the house drawings.
  for (let i = 0; i < pebbles; i++) {
    const x = r() * 512, y = r() * 512, w = 3 + r() * 6;
    g.fillStyle = r() < .5 ? light : "#d9bf98"; g.strokeStyle = dark; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(x, y, w, w * .7, r() * 3, 0, 7); g.fill(); g.stroke();
  }
  // Thin root squiggles.
  g.strokeStyle = "#5a3a22"; g.lineCap = "round";
  for (let i = 0; i < roots; i++) {
    let x = r() * 512, y = r() * 512;
    g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - .5) * 60; y += 20 + r() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  return canvasTex(c);
}
// The watering pipe from inside: green plastic with long shiny stripes and a row of round bolts at every joint.
function pipeTexture([base, dark, light]) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (const [x, w, col] of [[60, 70, light + "66"], [300, 40, light + "44"], [420, 24, dark + "55"], [180, 30, dark + "33"]]) { g.fillStyle = col; g.fillRect(x, 0, w, 512); }
  g.fillStyle = dark; g.fillRect(0, 0, 512, 22);
  for (let x = 16; x < 512; x += 48) { g.fillStyle = light; g.strokeStyle = dark; g.lineWidth = 2; g.beginPath(); g.arc(x, 40, 7, 0, 7); g.fill(); g.stroke(); }
  return canvasTex(c);
}

/* ---------------- building one layout ---------------- */
// One ring of the tunnel every sample (rows i0..i1); profile(k) gives the ring's points as [x, y, u].
function ribbon(profile, uScale, vScale, mat, i0 = 0, i1 = N) {
  const rows = i1 - i0 + 1, cols = profile(i0 % N).length;
  const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), idx = [];
  const p = new THREE.Vector3();
  for (let r = 0; r < rows; r++) {
    const i = i0 + r, k = i % N, v = i * DS * vScale, prof = profile(k);
    for (let j = 0; j < cols; j++) {
      const [x, y, u] = prof[j];
      p.copy(pts[k]).addScaledVector(RIGHT[k], x).addScaledVector(UP, y);
      pos.set([p.x, p.y, p.z], (r * cols + j) * 3);
      uv.set([u * uScale, v], (r * cols + j) * 2);
    }
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b = a + cols;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  world.add(mesh);
  return mesh;
}
const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), basis = new THREE.Matrix4();
// A place on the track (s, side x, height y), with a turn, a tilt and a size, as a matrix.
function placeMatrix(m, { s, x = 0, y = 0, rot = 0, tilt = 0, roll = 0, size = 1, sx, sy, sz }) {
  at(s, spot);
  basis.makeBasis(spot.right, UP, spot.tan);
  q.setFromRotationMatrix(basis).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, rot, roll)));
  const p = spot.pos.clone().addScaledVector(spot.right, x).addScaledVector(UP, y);
  return m.compose(p, q, sc.set(sx ?? size, sy ?? size, sz ?? size));
}
// Puts copies of one shape along the track.
function scatter(geo, mat, list) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  list.forEach((o, n) => mesh.setMatrixAt(n, placeMatrix(tmp, o)));
  if (!list.length) mesh.count = 0;
  world.add(mesh);
  return mesh;
}
const lam = color => new THREE.MeshLambertMaterial({ color });
const archY = (x, s) => { const hw = hwAt(s); return H * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)); };
// Places that decorations keep away from: the start and the forks.
const busy = (s, pad = 6) => inFork(s, pad) || wrap(s) < 14 || wrap(s) > L - 10;

function buildTunnel() {
  const vRep = Math.round(L / 7) / L;
  const arch = k => Array.from({ length: 21 }, (_, j) => { const a = j / 20 * Math.PI; return [Math.cos(a) * HWS[k], Math.sin(a) * H, j / 20]; });
  const wallMap = track.pipe ? pipeTexture(track.soil) : earthTexture(track.soil, { seed: 11, roots: trackKey === "fig" ? 22 : 10 });
  ribbon(arch, track.pipe ? 2 : 4, track.pipe ? Math.round(L / 8) / L : vRep, new THREE.MeshLambertMaterial({ map: wallMap, side: THREE.DoubleSide }));
  const floor = k => [-1, -.5, 0, .5, 1].map(f => [f * HWS[k], 0, (f + 1) / 2]);
  ribbon(floor, 1, vRep * 1.5, new THREE.MeshLambertMaterial({ map: earthTexture(track.floor, { seed: 5, pebbles: track.pipe ? 14 : 40, roots: 0, lanes: true }), side: THREE.DoubleSide }));
  // Each fork's island: a long hump of earth (or a pipe wall) from the floor to the ceiling, round at both ends.
  const islandMap = earthTexture(track.pipe ? ["#3a7a3e", "#2f6a34", "#5aa05a"] : track.soil, { seed: 17, roots: 16 });
  for (const fk of forks) {
    const i0 = Math.floor(fk.s / DS), i1 = Math.ceil(fk.e / DS);
    const prof = k => { const w = Math.max(.02, ISL[k]); return [[-w, 0, 0], [-w * .98, H * .55, .25], [-w * .55, H * .92, .4], [0, H + .3, .5], [w * .55, H * .92, .6], [w * .98, H * .55, .75], [w, 0, 1]]; };
    ribbon(prof, 1, vRep, new THREE.MeshLambertMaterial({ map: islandMap, side: THREE.DoubleSide }), i0, i1);
  }
}

function buildStart() {
  // The start and finish: a chequered band across the floor and over the arch, and the pool of water just after it.
  const c = document.createElement("canvas"); c.width = 128; c.height = 32;
  const g = c.getContext("2d");
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#3b2a1e" : "#fff6e3"; g.fillRect(i * 8, j * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const band = new THREE.PlaneGeometry(W + .6, 1.2); band.rotateX(-Math.PI / 2); band.translate(0, .04, 0);
  scatter(band, new THREE.MeshBasicMaterial({ map: tex }), [{ s: 0 }]);
  const arch = new THREE.TorusGeometry(HW - .15, .32, 8, 40, Math.PI); arch.scale(1, H / HW, 1);
  scatter(arch, new THREE.MeshBasicMaterial({ map: tex }), [{ s: 0 }]);
  const pool = new THREE.CircleGeometry(1, 40); pool.rotateX(-Math.PI / 2); pool.scale(HW * .85, 1, 3); pool.translate(0, .05, 0);
  scatter(pool, new THREE.MeshLambertMaterial({ color: 0x5fc4ee, transparent: true, opacity: .8 }), [{ s: 9 }]);
}

function buildMushrooms(R, colors, gap = 6) {
  // Glowing mushrooms along the foot of the walls, like little night lights.
  const stem = new THREE.CylinderGeometry(.07, .1, .4, 8); stem.translate(0, .2, 0);
  const cap = new THREE.SphereGeometry(.26, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, .7, 1); cap.translate(0, .38, 0);
  const spots = [];
  let side = 1;
  for (let s = 4; s < L; s += gap + R() * 5) { if (inFork(s, 2)) continue; side = -side; spots.push({ s, x: side * (hwAt(s) - .45), rot: R() * 6, size: .8 + R() * .7 }); }
  scatter(stem, lam(0xfff3dc), spots);
  const caps = scatter(cap, new THREE.MeshBasicMaterial({ color: 0xffffff }), spots);
  spots.forEach((_, n) => caps.setColorAt(n, new THREE.Color(colors[n % colors.length])));
}
function wallRoots(R, every, thick, color) {
  // Roots that come down from the ceiling and run down a wall.
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.4, H + .2, 0), new THREE.Vector3(1.2, H - .4, .3), new THREE.Vector3(2.9, H - 1.6, -.2), new THREE.Vector3(HW - .1, 1.6, .4), new THREE.Vector3(HW + .1, -.1, 0)]);
  const geo = new THREE.TubeGeometry(path, 30, thick, 7);
  const list = [];
  for (let s = 3; s < L; s += every + R() * every * .8) if (!inFork(s, 4)) list.push({ s, rot: R() < .5 ? 0 : Math.PI, size: .85 + R() * .3 });
  scatter(geo, lam(color), list);
}
function hangers(R, geo, mat, every, low = 3.1, len = 1.65) {
  // Things hanging from the ceiling; their bottoms stay above 3.1 metres, well over the karts and the camera.
  const list = [];
  for (let s = 6; s < L; s += every + R() * every * .9) {
    if (inFork(s, 3)) continue;
    const x = (R() - .5) * HW * 1.3, size = .8 + R() * .5;
    list.push({ s, x, y: Math.max(archY(x, s) + .3, low + len * size), rot: R() * 6, size });
  }
  scatter(geo, mat, list);
  return list;
}

// What makes each track look like itself.
let animated = [];   // things that move every frame: { update(t) }
const DECOR = {
  carrot(R) {
    // Carrots hanging from the ceiling: we are under the carrot bed, so their tips poke into the tunnel.
    const geo = new THREE.ConeGeometry(.32, 2.1, 12); geo.rotateX(Math.PI); geo.translate(0, -.6, 0);
    const list = hangers(R, geo, lam(0xff8a2a), 7);
    const ring = new THREE.TorusGeometry(.2, .035, 6, 16); ring.rotateX(Math.PI / 2); ring.translate(0, -.95, 0);
    scatter(ring, lam(0xb85c12), list.map(c => ({ ...c })));
    wallRoots(R, 10, .16, 0x5e3a20);
    buildMushrooms(R, [0x7ad7c6, 0xff7eb6, 0xffd36b]);
  },
  fig(R) {
    // Thick fig roots arch over the tunnel from wall to wall, and ripe figs hang between them.
    const over = new THREE.CatmullRomCurve3([new THREE.Vector3(-HW - .1, -.1, 0), new THREE.Vector3(-HW + .3, 2.2, .5), new THREE.Vector3(-1.8, H - .25, -.3), new THREE.Vector3(.4, H + .05, .4), new THREE.Vector3(2.4, H - .5, -.2), new THREE.Vector3(HW - .1, 1.4, .3), new THREE.Vector3(HW + .1, -.1, 0)]);
    const geo = new THREE.TubeGeometry(over, 44, .34, 8);
    const list = [];
    for (let s = 5; s < L; s += 9 + R() * 7) if (!busy(s, 4)) list.push({ s, rot: R() < .5 ? 0 : Math.PI, size: .9 + R() * .15 });
    scatter(geo, lam(0x4a2c18), list);
    wallRoots(R, 7, .22, 0x5a3820);
    const fig = new THREE.SphereGeometry(.42, 14, 10); fig.scale(1, 1.25, 1); fig.translate(0, -.55, 0);
    const figs = hangers(R, fig, lam(0x8a4a96), 9, 3.2, 1);
    const stem = new THREE.CylinderGeometry(.04, .06, .5, 6); stem.translate(0, .02, 0);
    scatter(stem, lam(0x6b8a3a), figs.map(c => ({ ...c })));
    buildMushrooms(R, [0x8fc8ff, 0xb38cff, 0x7ad7c6], 8);
    // Fireflies drifting near the walls.
    const fly = new THREE.SphereGeometry(.07, 8, 6);
    const flies = [];
    for (let s = 8; s < L; s += 5 + R() * 6) if (!inFork(s, 2)) flies.push({ s, x: (R() < .5 ? -1 : 1) * (HW - .6 - R()), y: 1.2 + R() * 2, ph: R() * 6 });
    const mesh = scatter(fly, new THREE.MeshBasicMaterial({ color: 0xfff08a, fog: false }), flies);
    animated.push({ update(t) {
      flies.forEach((f, n) => mesh.setMatrixAt(n, placeMatrix(tmp, { s: f.s + Math.sin(t * .5 + f.ph) * 1.2, x: f.x + Math.sin(t * .8 + f.ph) * .3, y: f.y + Math.sin(t * 1.3 + f.ph) * .3, size: .7 + .4 * Math.sin(t * 4 + f.ph) })));
      mesh.instanceMatrix.needsUpdate = true;
    } });
  },
  ant(R) {
    // Ants busy on the walls, going back and forth; seeds they carry; their eggs, softly glowing, at the foot of the walls.
    const ant = mergeGeometries([new THREE.SphereGeometry(.11, 8, 6).translate(0, 0, .2), new THREE.SphereGeometry(.08, 8, 6), new THREE.SphereGeometry(.14, 8, 6).scale(1, .9, 1.3).translate(0, 0, -.24)]).scale(1.7, 1.7, 1.7);
    const ants = [];
    for (let s = 6; s < L; s += 2.2 + R() * 3) {
      if (busy(s, 8)) continue;
      ants.push({ s, th: (.12 + R() * .76) * Math.PI, sp: .6 + R() * .8, ph: R() * 6 });
    }
    const mesh = new THREE.InstancedMesh(ant, lam(0x2a1a12), Math.max(1, ants.length));
    world.add(mesh);
    const m4 = new THREE.Matrix4(), xs = new THREE.Vector3(), ys = new THREE.Vector3(), zs = new THREE.Vector3(), p = new THREE.Vector3(), a = newAt();
    animated.push({ update(t) {
      ants.forEach((o, n) => {
        const ph = t * o.sp * .4 + o.ph, s = o.s + Math.sin(ph) * 4, hw = hwAt(s);
        at(s, a);
        const cx = Math.cos(o.th), sy = Math.sin(o.th);
        p.copy(a.pos).addScaledVector(a.right, cx * (hw - .02)).addScaledVector(UP, sy * (H - .02));
        ys.copy(a.right).multiplyScalar(-cx / hw).addScaledVector(UP, -sy / H).normalize();
        zs.copy(a.tan).multiplyScalar(Math.cos(ph) >= 0 ? 1 : -1);
        xs.crossVectors(ys, zs).normalize(); zs.crossVectors(xs, ys);
        m4.makeBasis(xs, ys, zs).setPosition(p);
        mesh.setMatrixAt(n, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    } });
    const seed = new THREE.SphereGeometry(.16, 10, 8); seed.scale(1.4, .7, 1);
    const seeds = [];
    for (let s = 10; s < L; s += 8 + R() * 8) if (!busy(s, 2)) seeds.push({ s, x: (R() < .5 ? -1 : 1) * (hwAt(s) - .5 - R() * .4), y: .1, rot: R() * 6 });
    scatter(seed, lam(0xf2c64a), seeds);
    const egg = new THREE.SphereGeometry(.22, 12, 10); egg.scale(1, 1.4, 1); egg.translate(0, .3, 0);
    const eggs = [];
    for (let s = 20; s < L; s += 24 + R() * 18) {
      if (busy(s, 3)) continue;
      const side = R() < .5 ? -1 : 1;
      for (let k = 0; k < 5; k++) eggs.push({ s: s + (R() - .5) * 2, x: side * (hwAt(s) - .5 - R() * .5), rot: R() * 6, tilt: (R() - .5) * .6, size: .8 + R() * .4 });
    }
    scatter(egg, new THREE.MeshBasicMaterial({ color: 0xfff4dc }), eggs);
  },
  pipe(R) {
    // A joint ring every eight metres, puddles on the floor and drops falling from the top of the pipe.
    const ring = new THREE.TorusGeometry(HW + .04, .13, 8, 40, Math.PI); ring.scale(1, (H + .04) / (HW + .04), 1);   // half sunk in the wall: a ridge
    const rings = [];
    for (let s = 4; s < L; s += 8) if (!inFork(s, 1)) rings.push({ s });
    scatter(ring, lam(0x2f6a34), rings);
    const pud = new THREE.CircleGeometry(1, 24); pud.rotateX(-Math.PI / 2); pud.translate(0, .045, 0);
    const puds = [];
    for (let s = 18; s < L; s += 16 + R() * 18) if (!busy(s, 2)) puds.push({ s, x: (R() - .5) * HW * 1.2, sx: .8 + R() * 1.2, sy: 1, sz: 1.2 + R() * 1.6 });
    scatter(pud, new THREE.MeshLambertMaterial({ color: 0x7fd6f0, transparent: true, opacity: .75 }), puds);
    const drop = new THREE.SphereGeometry(.09, 8, 6); drop.scale(1, 1.6, 1);
    const fall = [];
    for (let s = 10; s < L; s += 6 + R() * 7) if (!inFork(s, 2)) { const x = (R() - .5) * HW * 1.1; fall.push({ s, x, top: archY(x, s) - .1, ph: R() }); }
    const mesh = scatter(drop, new THREE.MeshBasicMaterial({ color: 0xb8ecff }), fall);
    animated.push({ update(t) {
      fall.forEach((f, n) => { const p = (t * .8 + f.ph) % 1; mesh.setMatrixAt(n, placeMatrix(tmp, { s: f.s, x: f.x, y: f.top * (1 - p * p), size: p > .97 ? .01 : 1 })); });
      mesh.instanceMatrix.needsUpdate = true;
    } });
    buildMushrooms(R, [0xffd36b, 0xff9ad0], 11);
  },
};

// Sun beams through holes in the ceiling: Gizron's leaves always know where the sun is. Driving through the light
// gives a gentle push; in a fork the sunny side is the quick one.
function buildSun(R) {
  suns = [];
  for (let s = 70; s < L - 30; s += 120 + R() * 30) {
    if (busy(s, 8)) continue;
    const k = Math.floor(s / DS) % N, side = Math.sign(KAPPA[k]) || (R() < .5 ? -1 : 1);
    suns.push({ s, x: side * limAt(s) * .45, r: 1.8 });
  }
  const list = suns.map(o => ({ s: o.s, x: o.x }));
  for (const fk of forks) for (let k = 0; k < 3; k++) {
    const s = fk.s + 20 + k * 12;
    list.push({ s, x: fk.sun * (islAt(s) + (limAt(s) - islAt(s)) / 2 + .5) });
  }
  const beam = new THREE.CylinderGeometry(1.1, 2.1, H, 20, 1, true); beam.translate(0, H / 2, 0);
  const hole = new THREE.CircleGeometry(1.15, 24); hole.rotateX(Math.PI / 2); hole.translate(0, -.05, 0);
  scatter(beam, new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), list);
  scatter(hole, new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }), list.map(o => ({ ...o, y: archY(o.x, o.s) })));
  const glow = new THREE.CircleGeometry(2, 24); glow.rotateX(-Math.PI / 2); glow.translate(0, .03, 0);
  scatter(glow, new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .38, depthWrite: false }), list);
  // The sunny side of a fork is lit all along the floor.
  const strip = [];
  for (const fk of forks) for (let s = fk.s + 14; s < fk.e - 14; s += 3) strip.push({ s, x: fk.sun * (islAt(s) + (limAt(s) - islAt(s)) / 2 + .5), sx: 1.1, sy: 1, sz: .9 });
  if (strip.length) scatter(glow, new THREE.MeshBasicMaterial({ color: 0xffeaa0, transparent: true, opacity: .25, depthWrite: false }), strip);
}

// Roots across the floor (medium and hard): from one wall towards the middle, always leaving a way past.
function buildRoots(R) {
  roots = [];
  const n = level.roots;
  if (!n) return;
  let side = R() < .5 ? -1 : 1;
  for (let k = 0; k < n; k++) {
    const s = 60 + (L - 110) * (k + .5) / n + (R() - .5) * 20;
    if (inFork(s, 14)) continue;
    const lim = limAt(s) + .45, span = lim * 2 * (.52 + R() * .1);
    const a = side * lim, b = side * (lim - span);
    roots.push({ s, lo: Math.min(a, b), hi: Math.max(a, b), left: side < 0 });
    side = -side;
  }
  // In the pipe the bump across the floor is a fold of the hose, not a root.
  const mat = lam(track.pipe ? 0x2f6a34 : 0x5e3a20);
  for (const r of roots) {
    const hw = hwAt(r.s), x0 = r.left ? -hw - .2 : r.lo, x1 = r.left ? r.hi : hw + .2;
    const line = Array.from({ length: 7 }, (_, i) => { const x = x0 + (x1 - x0) * i / 6; return new THREE.Vector3(x, .14 + Math.sin(i * 1.7) * .05, Math.sin(i * 2.3) * .25); });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, .3, 8), mat);
    placeMatrix(mesh.matrix, { s: r.s }); mesh.matrixAutoUpdate = false;
    // A knob at the root's open end, so the way past is easy to see.
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), mat);
    placeMatrix(knob.matrix, { s: r.s, x: r.left ? r.hi : r.lo, y: .12 }); knob.matrixAutoUpdate = false;
    world.add(mesh, knob);
  }
}
const nearRoot = (s, pad) => roots.some(r => Math.abs(wrap(s - r.s + L / 2) - L / 2) < pad);

// Bonuses: water drops (a big push forward) and rows of carrots to collect. Taken ones come back on the next lap.
let dropMesh = null, carrotMesh = null, leafMesh = null;
function buildBonuses(R) {
  drops = []; carrots = [];
  for (let s = 40; s < L - 20; s += 80 + R() * 25) {
    if (busy(s, 6) || nearRoot(s, 8)) continue;
    drops.push({ s, x: (R() < .5 ? -1 : 1) * limAt(s) * (.35 + R() * .3), lap: -1 });
  }
  for (let s = 24; s < L - 20; s += 50 + R() * 20) {
    if (busy(s, 4) || nearRoot(s, 14) || drops.some(d => Math.abs(d.s - s) < 16)) continue;
    const lim = limAt(s), x0 = (R() - .5) * lim * 1.2, x1 = THREE.MathUtils.clamp(x0 + (R() - .5) * 3, -lim * .7, lim * .7);
    for (let k = 0; k < 5; k++) carrots.push({ s: s + k * 2.2, x: x0 + (x1 - x0) * k / 4, lap: -1 });
  }
  // In a fork the shady side has a row of carrots, so it is not empty-handed.
  for (const fk of forks) for (let k = 0; k < 5; k++) {
    const s = fk.s + 26 + k * 2.2;
    carrots.push({ s, x: -fk.sun * (islAt(s) + (limAt(s) - islAt(s)) / 2 + .4), lap: -1 });
  }
  const dropGeo = mergeGeometries([new THREE.SphereGeometry(.42, 16, 12), new THREE.ConeGeometry(.3, .55, 16).translate(0, .52, 0)]);
  dropMesh = new THREE.InstancedMesh(dropGeo, new THREE.MeshLambertMaterial({ color: 0x5cc8ff, emissive: 0x1a5a90 }), Math.max(1, drops.length));
  const carrotGeo = new THREE.ConeGeometry(.16, .62, 10); carrotGeo.rotateX(Math.PI);
  carrotMesh = new THREE.InstancedMesh(carrotGeo, new THREE.MeshLambertMaterial({ color: 0xff8a2a, emissive: 0x5a2000 }), Math.max(1, carrots.length));
  const leafGeo = mergeGeometries([-.4, 0, .4].map(a => new THREE.ConeGeometry(.05, .3, 5).translate(0, .42, 0).rotateZ(a)));
  leafMesh = new THREE.InstancedMesh(leafGeo, lam(0x4caf50), Math.max(1, carrots.length));
  if (!drops.length) dropMesh.count = 0;
  if (!carrots.length) carrotMesh.count = leafMesh.count = 0;
  world.add(dropMesh, carrotMesh, leafMesh);
}
const gone = new THREE.Matrix4().makeScale(0, 0, 0);
function poseBonuses(t) {
  const lap = player && state !== "pick" ? Math.floor(player.s / L) : 99;
  drops.forEach((d, n) => dropMesh.setMatrixAt(n, d.lap === lap ? gone : placeMatrix(tmp, { s: d.s, x: d.x, y: .75 + Math.sin(t * 2.4 + n) * .15, rot: t * 1.5 })));
  carrots.forEach((c, n) => {
    const m = c.lap === lap ? gone : placeMatrix(tmp, { s: c.s, x: c.x, y: .65 + Math.sin(t * 3 + n * .7) * .1, rot: t * 2.2 + n, roll: .25 });
    carrotMesh.setMatrixAt(n, m); leafMesh.setMatrixAt(n, m);
  });
  dropMesh.instanceMatrix.needsUpdate = carrotMesh.instanceMatrix.needsUpdate = leafMesh.instanceMatrix.needsUpdate = true;
}

/* ---------------- karts and drivers ---------------- */
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
function makeKart(color, trim, carrot, parent) {
  const kart = new THREE.Group(), body = lam(color), dark = lam(0x2e2420), light = lam(trim);
  kart.add(box(1.0, .3, 1.5, body, 0, .34, 0));          // the tub
  kart.add(box(.8, .22, .5, body, 0, .3, .9));           // the nose
  kart.add(box(1.02, .08, .2, light, 0, .5, .55));       // a stripe across
  kart.add(box(1.04, .36, .14, body, 0, .5, -.68));      // the back, which hides the driver's legs from behind
  kart.add(box(.9, .08, .16, light, 0, .7, -.68));
  const wheels = [];
  for (const [x, z] of [[-.56, .5], [.56, .5], [-.56, -.5], [.56, -.5]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, .23, z);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.23, .23, .2, 16), dark); w.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .22, 10), light); hub.rotation.z = Math.PI / 2;
    pivot.add(w, hub); kart.add(pivot); wheels.push(pivot);
  }
  if (carrot) {
    // Gizron's kart has carrot leaves at the back.
    const leaf = new THREE.ConeGeometry(.12, .7, 6);
    [-.25, 0, .25].forEach((x, i) => { const m = new THREE.Mesh(leaf, lam(0x4caf50)); m.position.set(x, 1.15, -.72); m.rotation.z = (i - 1) * -.35; kart.add(m); });
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.9, 20), new THREE.MeshBasicMaterial({ color: 0x1a0f08, transparent: true, opacity: .35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(.75, 1.05, 1); shadow.position.y = .02;
  kart.add(shadow);
  // A puff of water behind the kart while a drop pushes it.
  const spray = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: .55, depthWrite: false }));
  spray.position.set(0, .35, -1.2); spray.scale.set(1, .6, 1.4); spray.visible = false;
  kart.add(spray);
  parent.add(kart);
  return { kart, wheels, spray };
}
const texLoader = new THREE.TextureLoader();
// A brother sits in his kart: only the top of his picture (from the waist up) is shown.
const SEATED = .56;
function seatKid(kart, name) {
  const h = name === "nur" ? 1.0 : 1.25;
  const t = texLoader.load(`kids/assets/avatars/${name}_back_stand.webp?v=2`, t => {
    sprite.scale.set(h * t.image.width / t.image.height, h * SEATED, 1);
  });
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1, SEATED); t.offset.set(0, 1 - SEATED);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: .05 }));
  sprite.center.set(.5, 0); sprite.position.set(0, .42, -.18); sprite.scale.set(h * .45, h * SEATED, 1);
  kart.add(sprite);
}
const gltf = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.6/");
gltf.setDRACOLoader(draco);
let buildNo = 0;
function seatMonster(r, no) {
  return new Promise(done => gltf.load(`media/ar/lod/${pad2(r.id)}.glb`, g => {
    if (no !== buildNo) return done();
    const model = g.scene, b = new THREE.Box3().setFromObject(model), size = b.getSize(new THREE.Vector3());
    const s = 1.05 / size.y;
    model.scale.setScalar(s);
    model.position.set(-(b.min.x + size.x / 2) * s, .42 - b.min.y * s, -.1 - (b.min.z + size.z / 2) * s);
    r.kart.add(model);
    if (g.animations.length) {
      r.mixer = new THREE.AnimationMixer(model);
      r.clips = Object.fromEntries(g.animations.map(c => [c.name, c]));
      r.mixer.clipAction(r.clips.idle || g.animations[0]).play();
    }
    done();
  }, undefined, () => {
    // No model: the monster's sticker sits in the kart instead.
    const t = texLoader.load(sticker(r.id)); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true }));
    sp.center.set(.5, 0); sp.position.set(0, .35, -.1); sp.scale.set(1, 1, 1); r.kart.add(sp);
    done();
  }));
}

const KART_COLORS = { 15: [0xff8a2a, 0x4caf50], 45: [0xb0306a, 0xffd36b], 27: [0x7a9a3a, 0xfff3dc], 22: [0x8a5a2e, 0xc8e070],
  16: [0x3e8a4e, 0xffd36b], 21: [0xd8a040, 0x6b3a1e], 12: [0xc0503a, 0xfff3dc], 40: [0x2f8ad0, 0xbfeaff], 31: [0xf2c230, 0x6a4ad0],
  nur: [0x3d7bf0, 0xffd36b], emil: [0xff5a6e, 0xfff3dc] };
const nameOf = id => MONSTERS.find(m => m.id === id)?.name || "";
const sticker = id => `kids/assets/m/${pad2(id)}/sticker.webp`;
function newRacer(who, parent) {
  const isKid = typeof who === "string";
  const [color, trim] = KART_COLORS[who] || [0x8b5cf6, 0xfff3dc];
  const { kart, wheels, spray } = makeKart(color, trim, who === 15, parent);
  return { who, isKid, id: isKid ? null : who, kart, wheels, spray, s: 0, d: 0, vd: 0, v: 0, yaw: 0, lane: 0, pace: 1, hop: 0,
    finished: false, place: 0, bumped: 0, boost: 0, glide: 0, side: 1, mixer: null, clips: null,
    name: isKid ? (who === "nur" ? "נור" : "אמיל") : nameOf(who),
    img: isKid ? `kids/assets/avatars/${who}_stand.webp` : sticker(who) };
}

/* ---------------- the race ---------------- */
let player = null, state = "pick", clock = 0, finishOrder = [], lastLap = 1, carrotCount = 0, rivals = [], racers = [];
const keys = { left: false, right: false, gas: false, brake: false };
const kidKarts = { nur: newRacer("nur", scene), emil: newRacer("emil", scene) };
seatKid(kidKarts.nur.kart, "nur"); seatKid(kidKarts.emil.kart, "emil");
for (const k of Object.values(kidKarts)) k.kart.visible = false;
// The grid: two rows behind the line; the child starts in the second row, on the right.
const GRID = [[-3.5, -1.7], [-3.5, 1.7], [-8, -1.7], [-8, 1.7]];

function disposeWorld() {
  world.traverse(o => {
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material || [])) { m.map?.dispose?.(); m.dispose?.(); }
  });
  scene.remove(world);
  world = new THREE.Group();
  scene.add(world);
}
// Builds the chosen track at the chosen level; resolves when the monsters are in their karts.
let built = "";
function build(tk, lk) {
  const key = `${tk}-${lk}`;
  if (key === built) return Promise.resolve();
  built = key; buildNo++;
  trackKey = tk; levelKey = lk; track = TRACKS[tk]; level = LEVELS[lk];
  W = level.width; HW = W / 2 + .3; H = track.h;
  disposeWorld(); animated = [];
  const minR = layTrack();
  scene.fog.color.set(track.fog); scene.background.set(track.fog);
  hemi.color.set(track.sky); hemi.groundColor.set(track.ground); lantern.color.set(track.lamp);
  const R = rng(1000 + tk.length * 97 + lk.length * 13);
  buildTunnel();
  buildStart();
  DECOR[tk](R);
  buildSun(R);
  buildRoots(R);
  buildBonuses(R);
  rivals = track.rivals.map((id, n) => {
    const r = newRacer(id, world);
    r.pace = level.pace[n]; r.lane = [-.25, .3, -.05][n]; r.side = n === 1 ? 1 : -1;
    return r;
  });
  racers = [...rivals];
  if (player) racers.push(player);
  // Before the race the rivals wait on the grid, so the floating camera passes them at the start line.
  rivals.forEach((r, n) => { r.s = GRID[n][0]; r.d = GRID[n][1]; });
  pose(0);
  window.__race.minR = minR;
  const no = buildNo;
  return Promise.all(rivals.map(r => seatMonster(r, no)));
}
function placeOnGrid() {
  const lim = Math.min(1.7, HW - 1.2);
  [...rivals, player].forEach((r, n) => {
    r.s = GRID[n][0]; r.d = Math.sign(GRID[n][1]) * lim; r.v = 0; r.vd = 0; r.yaw = 0; r.hop = 0; r.boost = 0; r.glide = 0;
    r.finished = false; r.place = 0; r.bumped = 0;
    if (r.mixer && r.clips?.idle) { r.mixer.stopAllAction(); r.mixer.clipAction(r.clips.idle).play(); }
  });
  for (const b of [...drops, ...carrots]) b.lap = -1;
  finishOrder = []; lastLap = 1; boardKey = ""; carrotCount = 0;
  $("#carrots").textContent = "0";
}
function choose(kid) {
  S.kid = kid; kidPick = kid; save();
  if (player) { player.kart.visible = false; racers = racers.filter(r => r !== player); }
  player = kidKarts[kid];
  player.kart.visible = true; player.pace = 1; player.side = 1;
  racers.push(player);
  placeOnGrid();
  pose(0);
  snapCamera();
  countdown();
}
// Start a race: from the menu (or a check), with a driver, a level and a track.
async function go(tk = trackKey, lk = levelKey, kid = kidPick) {
  S.track = tk; S.level = lk; save();
  $("#menu").hidden = true; $("#done").hidden = true;
  if (`${tk}-${lk}` !== built) $("#load").hidden = false;
  await build(tk, lk);
  $("#load").hidden = true;
  choose(kid);
}

// How each racer wants to steer this moment, from -1 (left) to 1 (right).
function aiSteer(r, drift) {
  at(r.s + 12, ahead);
  const lim = limAt(r.s);
  let want = THREE.MathUtils.clamp(ahead.kappa * 90, -1, 1) * lim * .55 + r.lane * lim;
  // A fork ahead: keep to one side of it (Gizron, and the self-driving checks, take the sunny one).
  const isl = Math.max(islAt(r.s + 4), islAt(r.s + 16));
  if (isl > .2) {
    const fk = forks.find(f => { const w = wrap(r.s + 16); return w > f.s - 2 && w < f.e + 2; }) || forks.find(f => { const w = wrap(r.s); return w > f.s && w < f.e; });
    const side = fk && (r.id === 15 || (r === player && AUTO)) ? fk.sun : r.side;
    const outer = Math.max(limAt(r.s + 10), isl + 1.4);
    want = side * (isl + .55 + (outer - isl - .55) / 2);
  } else {
    // A root on the floor ahead: aim for the way past it.
    for (const rt of roots) {
      const gap = wrap(rt.s - r.s);
      if (gap > 0 && gap < 22) {
        const lr = limAt(rt.s), free = rt.left ? [rt.hi + .7, lr] : [-lr, rt.lo - .7];
        if (want < free[0] + .3 || want > free[1] - .3) want = (free[0] + free[1]) / 2;
        break;
      }
    }
    for (const o of racers) {
      if (o === r) continue;
      const gap = o.s - r.s;
      if (gap > 0 && gap < 7 && Math.abs(o.d - r.d) < 1.5) want = o.d + (o.d > r.d ? -1.8 : 1.8);
    }
  }
  want = THREE.MathUtils.clamp(want, -lim + .3, lim - .3);
  return THREE.MathUtils.clamp(((want - r.d) * 2.2 - drift) / STEER, -1, 1);
}
const autoGas = () => level.auto || AUTO;
function step(r, dt) {
  at(r.s, look);
  const racing = state === "race";
  let top = level.top * r.pace;
  if (r !== player) {
    // Monsters keep the race close: they ease off far ahead of the child and push a little far behind.
    const gap = r.s - player.s;
    top *= 1 - THREE.MathUtils.clamp(gap / 40, -level.catchUp, level.wait);
    top *= 1 + .03 * Math.sin(clock * .7 + r.lane * 9);
  }
  // A fork's sunny side is quicker; a drop pushes hard for a moment, sunlight a little.
  const isl = islAt(r.s), f = forkAt(r.s);
  if (f > .9 && Math.sign(r.d) === SUNS[Math.floor(wrap(r.s) / DS) % N]) top *= 1.2;
  if (r.boost > 0) { r.boost -= dt; top *= 1.4; }
  if (r.glide > 0) { r.glide -= dt; top *= 1.15; }
  if (r.finished) top *= .55;
  let target = racing ? top : 0, accel = 6;
  if (r === player && !autoGas() && !r.finished && racing) {
    target = keys.gas ? top : 0;
    accel = keys.gas ? 6 : 3;
    if (keys.brake) { target = 0; accel = 14; }
  }
  if (r.boost > 0) accel = 12;
  r.v += THREE.MathUtils.clamp(target - r.v, -Math.max(9, accel) * dt, accel * dt);
  const drift = -look.kappa * r.v * r.v * level.drift;
  const steer = r === player && !AUTO && !r.finished ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) : aiSteer(r, drift);
  r.vd += (steer * STEER - r.vd) * Math.min(1, dt * 8);
  const prevS = r.s;
  r.d += (r.vd + drift) * dt;
  const lim = limAt(r.s);
  // The walls: the kart stops at the wall and loses some speed while it scrapes along it.
  if (Math.abs(r.d) > lim) {
    r.d = Math.sign(r.d) * lim; r.vd = 0;
    r.v -= r.v * 1.3 * dt;
    if (r === player && clock - r.bumped > .6) { SOUND.bump(); shake = .25; }
    r.bumped = clock;
  }
  // A fork's island: the kart slides along it to the nearer side.
  if (isl > .05 && Math.abs(r.d) < isl + .55) {
    r.d = (Math.sign(r.d) || r.side || 1) * (isl + .55);
    if (f > .6) {
      r.vd = 0; r.v -= r.v * 1.1 * dt;
      if (r === player && clock - r.bumped > .6) { SOUND.bump(); shake = .2; }
      r.bumped = clock;
    }
  }
  r.yaw += (Math.atan2(r.vd + drift, Math.max(r.v, 2)) * .7 - r.yaw) * Math.min(1, dt * 6);
  r.s += r.v * dt;
  r.hop = Math.max(0, r.hop - dt * 2.4);
  // Roots on the floor: a kart that drives over one bumps up and slows down.
  for (const rt of roots) {
    if (Math.floor((prevS - rt.s) / L) < Math.floor((r.s - rt.s) / L) && r.d > rt.lo - .45 && r.d < rt.hi + .45) {
      r.v *= .5; r.hop = 1;
      if (r === player) { SOUND.root(); shake = .3; }
    }
  }
  if (r === player && racing) pickUp(r);
  if (racing && !r.finished && r.s >= LAPS * L) {
    r.finished = true; finishOrder.push(r); r.place = finishOrder.length;
    if (r !== player && r.mixer && r.clips?.hop) { r.mixer.stopAllAction(); r.mixer.clipAction(r.clips.hop).play(); }
    if (r.id === 15 && r.place === 1) voice("g-win");
    if (r === player) finish();
  }
}
function pickUp(r) {
  const lap = Math.floor(r.s / L), near = (s, x, ds, dd) => { const g = wrap(s - r.s); return (g < ds || g > L - ds) && Math.abs(x - r.d) < dd; };
  for (const d of drops) if (d.lap !== lap && near(d.s, d.x, 1.3, 1.1)) {
    d.lap = lap; r.boost = 1.6; SOUND.boost(); flash("זינוק!", true); voice("g-drop");
  }
  for (const c of carrots) if (c.lap !== lap && near(c.s, c.x, .9, .95)) {
    c.lap = lap; carrotCount++; SOUND.carrot();
    const el = $("#carrots"); el.textContent = String(carrotCount);
    const chip = el.closest(".chip"); chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump");
  }
  for (const o of suns) if (r.glide <= 0 && near(o.s, o.x, 1.6, o.r)) { r.glide = 1.4; SOUND.sun(); flash("קרן שמש!", true); voice("g-sun"); }
}
// Karts that touch push each other aside softly; nobody spins or crashes.
function bumpKarts() {
  for (let i = 0; i < racers.length; i++) for (let j = i + 1; j < racers.length; j++) {
    const a = racers[i], b = racers[j], ds = b.s - a.s, dd = b.d - a.d;
    if (Math.abs(ds) < 1.7 && Math.abs(dd) < 1.15) {
      const push = (1.15 - Math.abs(dd)) * .5 * (dd >= 0 ? 1 : -1);
      a.d -= push; b.d += push;
      const back = ds > 0 ? a : b;
      back.v *= .985;
    }
  }
}
const kartPos = new THREE.Vector3(), dir = new THREE.Vector3();
function pose(dt) {
  for (const r of racers) {
    at(r.s, look);
    kartPos.copy(look.pos).addScaledVector(look.right, r.d).addScaledVector(UP, Math.sin(r.hop * Math.PI) * .35);
    dir.copy(look.tan).multiplyScalar(Math.cos(r.yaw)).addScaledVector(look.right, Math.sin(r.yaw));
    r.kart.position.copy(kartPos);
    r.kart.lookAt(kartPos.clone().add(dir));
    for (const w of r.wheels) w.rotation.x += r.v * dt / .23;
    r.spray.visible = r.boost > 0;
    if (r.spray.visible) r.spray.scale.set(1 + Math.random() * .3, .6, 1.2 + Math.random() * .6);
    r.mixer?.update(dt);
  }
}

/* ---------------- the camera ---------------- */
let shake = 0;
const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantAim = new THREE.Vector3();
function cameraGoal() {
  let cd = player.d * (.65 + .3 * forkAt(player.s));
  // In a fork the camera keeps to the player's side of the island.
  const ci = islAt(player.s - 5.5);
  if (ci > .05 && Math.abs(cd) < ci + .45) cd = (Math.sign(player.d) || 1) * (ci + .45);
  at(player.s - 5.5, behind);
  wantPos.copy(behind.pos).addScaledVector(behind.right, cd).addScaledVector(UP, 2.3);
  at(player.s + 7, ahead);
  wantAim.copy(ahead.pos).addScaledVector(ahead.right, player.d * (.8 + .18 * forkAt(player.s))).addScaledVector(UP, .9);
}
function snapCamera() { cameraGoal(); camPos.copy(wantPos); camAim.copy(wantAim); }
function moveCamera(dt) {
  cameraGoal();
  const k = Math.min(1, dt * 7);
  camPos.lerp(wantPos, k); camAim.lerp(wantAim, Math.min(1, dt * 9));
  camera.position.copy(camPos);
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * .12; camera.position.y += (Math.random() - .5) * .12; }
  camera.lookAt(camAim);
  camera.fov += (64 + player.v * .55 + (player.boost > 0 ? 8 : 0) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  at(player.s, look);
  lantern.position.copy(look.pos).addScaledVector(look.tan, 7).addScaledVector(UP, Math.min(3.2, H - .8));
}

/* ---------------- the screen around the race ---------------- */
const board = $("#board");
let boardKey = "";
function drawBoard() {
  const order = ranking(), key = order.map(r => r.who).join();
  if (key === boardKey) return;
  boardKey = key;
  board.innerHTML = order.map((r, n) => `<li class="${r === player ? "me" : ""}"><b>${n + 1}</b><img src="${r.img}" alt="${r.name}"></li>`).join("");
}
const ranking = () => [...racers].sort((a, b) => (a.finished && b.finished) ? a.place - b.place : (b.finished - a.finished) || b.s - a.s);
function hud() {
  const lap = Math.min(LAPS, Math.max(1, Math.floor(player.s / L) + 1));
  $("#lap").textContent = `${lap}/${LAPS}`;
  if (state === "race" && lap > lastLap) {
    lastLap = lap;
    flash(lap === LAPS ? "הקפה אחרונה!" : `הקפה ${lap}!`, true);
    sfx("sparkle", .5);
    voice(lap === LAPS ? "g-last" : "g-lap");
  }
  // Gizron's leaves point where the tunnel goes next.
  at(player.s, look); at(player.s + 26, ahead);
  const turn = Math.atan2(ahead.tan.dot(look.right), ahead.tan.dot(look.tan));
  $("#leaves").style.transform = `rotate(${THREE.MathUtils.clamp(turn, -1.2, 1.2)}rad)`;
}
let flashTimer = 0;
function flash(text, small = false) {
  const el = $("#count");
  el.textContent = text; el.hidden = false;
  el.style.fontSize = small ? "clamp(48px, 11vmin, 96px)" : "";
  el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => { el.hidden = true; }, small ? 1400 : 850);
}
let hintTimer = 0;
async function countdown() {
  state = "count";
  $("#menu").hidden = true; $("#done").hidden = true; $("#hud").hidden = false;
  $("#pads").classList.toggle("gas", !level.auto);
  $("#hint").innerHTML = level.auto
    ? `<span><b dir="ltr">← →</b> מסובבים</span>`
    : `<span><b>↑</b> נוסעים</span><span><b>↓</b> עוצרים</span><span><b dir="ltr">← →</b> מסובבים</span>`;
  $("#hint").hidden = false;
  clearTimeout(hintTimer);
  drawBoard();
  startEngine();
  if (!muted) music.play().catch(() => {});
  voice("g-ready");
  for (const n of ["3", "2", "1"]) { flash(n); SOUND.beep(); await new Promise(r => setTimeout(r, 900)); }
  flash("צאו!"); SOUND.go();
  state = "race"; clock = 0;
  hintTimer = setTimeout(() => { $("#hint").hidden = true; }, 5000);
}
const MEDALS = ["🥇", "🥈", "🥉"];
function finish() {
  state = "over";
  sfx("fanfare", .6);
  const place = player.place;
  const key = `${trackKey}-${levelKey}`;
  const better = place <= 3 && (!S.medals[key] || place < S.medals[key]);
  if (better) { S.medals[key] = place; save(); }
  setTimeout(() => {
    if (state !== "over") return;
    const order = ranking();
    $("#medal").textContent = MEDALS[place - 1] || "🥕";
    $("#doneTitle").textContent = ["ניצחת! הגעת ראשון!", "מקום שני! כל הכבוד!", "מקום שלישי! יופי!", "כמעט! עוד מרוץ?"][place - 1];
    $("#doneCarrots").textContent = String(carrotCount);
    $("#doneNote").hidden = !better;
    $("#final").innerHTML = order.map((r, n) => `<li class="${r === player ? "me" : ""}"><b>${n + 1}</b><img src="${r.img}" alt=""><span>${r.name}</span></li>`).join("");
    $("#done").hidden = false;
    $("#hint").hidden = true;
    setEngine(0, false);
    voice(place === 1 ? "g-kidwin" : "g-thirsty");
    if (better) setTimeout(() => voice("s-medal"), 3800);
  }, 2600);
}
$("#againBtn").addEventListener("click", () => { unlockAudio(); SOUND.beep(); placeOnGrid(); pose(0); snapCamera(); countdown(); });
$("#menuBtn").addEventListener("click", () => { unlockAudio(); sfx("tap"); openMenu(); });

/* ---------------- the menu: who drives, how hard, which track ---------------- */
const ANT = `<circle cx="-7" r="4"/><circle r="3"/><ellipse cx="8" rx="6" ry="4.5"/><path d="M-4 0l-4 6M0 0v7M4 0l4 6M-4 0l-4-6M0 0v-7M4 0l4-6" stroke="#2a1a12" stroke-width="1.6"/>`;
const CARROT = `<path d="M-8 0h16L0 30Z" fill="#ff8a2a" stroke="#b85c12" stroke-width="2.5" stroke-linejoin="round"/>`;
const TRACK_ART = {
  carrot: `<g transform="translate(60 14)">${CARROT}<path d="M0 0c-3-8-1-14 0-18 1 4 3 10 0 18ZM-2 1c-6-4-10-8-11-13 5 2 9 6 11 13ZM2 1c6-4 10-8 11-13-5 2-9 6-11 13Z" fill="#4caf50"/></g><g transform="translate(36 22) scale(.6)">${CARROT}</g><g transform="translate(84 22) scale(.6)">${CARROT}</g>`,
  fig: `<path d="M14 64C30 30 46 18 60 16s34 12 46 48" fill="none" stroke="#4a2c18" stroke-width="7" stroke-linecap="round"/><path d="M26 60c8-14 10-24 22-30" fill="none" stroke="#5a3820" stroke-width="4" stroke-linecap="round"/><ellipse cx="60" cy="38" rx="9" ry="11" fill="#8a4a96" stroke="#4e2458" stroke-width="2.5"/><path d="M60 27v-6" stroke="#6b8a3a" stroke-width="3" stroke-linecap="round"/><ellipse cx="82" cy="34" rx="6" ry="7.5" fill="#8a4a96" stroke="#4e2458" stroke-width="2"/>`,
  ant: `<g fill="#2a1a12"><g transform="translate(36 44)">${ANT}</g><g transform="translate(62 30) rotate(-20)">${ANT}</g><g transform="translate(86 46) rotate(15)">${ANT}</g></g><ellipse cx="74" cy="60" rx="5" ry="7" fill="#fff4dc"/><ellipse cx="82" cy="61" rx="4" ry="6" fill="#fff4dc"/>`,
  pipe: `<path d="M22 66V48a38 30 0 0 1 76 0v18" fill="none" stroke="#2f6a34" stroke-width="5"/><path d="M60 14c-6 9-9 14-9 18a9 9 0 0 0 18 0c0-4-3-9-9-18Z" fill="#5cc8ff" stroke="#1f6a9a" stroke-width="2.5"/><path d="M40 34c-3 5-5 8-5 10a5 5 0 0 0 10 0c0-2-2-5-5-10Z" fill="#9ee0ff" stroke="#1f6a9a" stroke-width="2"/><ellipse cx="70" cy="68" rx="18" ry="4" fill="#7fd6f0"/>`,
};
function trackThumb(k) {
  const t = TRACKS[k];
  return `<svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" rx="16" fill="${t.soil[1]}"/><path d="M10 80V46a50 40 0 0 1 100 0v34Z" fill="${t.soil[0]}"/><path d="M22 80V50a38 30 0 0 1 76 0v30Z" fill="#1c100888"/><rect y="68" width="120" height="12" fill="${t.floor[0]}"/>${TRACK_ART[k]}</svg>`;
}
function medalRow(k) {
  return `<span class="m-row">${Object.keys(LEVELS).map(l => { const p = S.medals[`${k}-${l}`]; return `<i class="${p ? "got" : ""}" aria-label="${LEVELS[l].name}">${MEDALS[p - 1] || ""}</i>`; }).join("")}</span>`;
}
function drawMenu() {
  $("#kidRow").innerHTML = ["nur", "emil"].map(k => `<button class="hero sm" data-kid="${k}" aria-pressed="${kidPick === k}"><img src="kids/assets/avatars/${k}_stand.webp" alt=""><span>${k === "nur" ? "נור" : "אמיל"}</span></button>`).join("");
  $("#levelRow").innerHTML = Object.entries(LEVELS).map(([k, l], n) => `<button class="lvl" data-level="${k}" aria-pressed="${levelKey === k}"><span class="ic">${"🥕".repeat(n + 1)}</span><b>${l.name}</b></button>`).join("");
  $("#trackRow").innerHTML = Object.entries(TRACKS).map(([k, t]) => `<button class="trk${trackKey === k ? " last" : ""}" data-track="${k}">${trackThumb(k)}<b>${t.name}</b><span class="riv">${t.rivals.map(id => `<img src="${sticker(id)}" alt="${nameOf(id)}">`).join("")}</span>${medalRow(k)}</button>`).join("");
}
function openMenu() {
  state = "pick";
  if (player) player.kart.visible = false;
  setEngine(0, false);
  music.pause();
  $("#hud").hidden = true; $("#done").hidden = true; $("#hint").hidden = true; $("#count").hidden = true;
  drawMenu();
  $("#menu").hidden = false;
  voice("s-menu");
}
$("#menu").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  unlockAudio();
  if (b.dataset.kid) { kidPick = b.dataset.kid; S.kid = kidPick; save(); SOUND.beep(); drawMenu(); }
  else if (b.dataset.level) { levelKey = b.dataset.level; S.level = levelKey; save(); SOUND.beep(); voice(LEVELS[levelKey].auto ? "s-easy" : "s-gas"); drawMenu(); }
  else if (b.dataset.track) { sfx("pop", .7); voice(`s-${b.dataset.track}`); go(b.dataset.track, levelKey, kidPick); }
});

/* ---------------- keys and touch ---------------- */
const KEYMAP = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake" };
addEventListener("keydown", e => { const k = KEYMAP[e.code]; if (k && state !== "pick") { keys[k] = true; e.preventDefault(); } });
addEventListener("keyup", e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
for (const [id, k] of [["#padL", "left"], ["#padR", "right"], ["#padGas", "gas"], ["#padBrake", "brake"]]) {
  const el = $(id);
  const set = on => e => { keys[k] = on; el.classList.toggle("held", on); e.preventDefault(); };
  el.addEventListener("pointerdown", set(true));
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, set(false));
}
const showPads = () => { $("#pads").hidden = false; };
if (matchMedia("(pointer: coarse)").matches) showPads();
addEventListener("touchstart", showPads, { once: true, passive: true });

/* ---------------- the loop ---------------- */
let last = performance.now(), boardAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  for (const a of animated) a.update(t);
  poseBonuses(t);
  if (player && state !== "pick") {
    if (state === "race" || state === "over") {
      clock += dt;
      const n = dt > 1 / 50 ? 2 : 1;
      for (let i = 0; i < n; i++) { for (const r of racers) step(r, dt / n); bumpKarts(); }
    }
    pose(dt);
    moveCamera(dt);
    hud();
    if (now - boardAt > 250) { boardAt = now; drawBoard(); }
    setEngine(player.v, state === "race" || state === "count");
  } else {
    // Before the race: the camera floats slowly through the tunnel.
    at(t * 4, look); at(t * 4 + 8, ahead);
    camera.position.copy(look.pos).addScaledVector(UP, Math.min(2.2, H - 1.2));
    camera.lookAt(ahead.pos.clone().addScaledVector(UP, 1.2));
    lantern.position.copy(look.pos).addScaledVector(UP, Math.min(2.6, H - .8));
    for (const r of rivals) r.mixer?.update(dt);
  }
  renderer.render(scene, camera);
}

// For checks in the test browser. sim(seconds) runs the race ahead without drawing, to check a whole race quickly.
function sim(seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds && state !== "pick"; t += dt) { clock += dt; for (const r of racers) step(r, dt); bumpKarts(); }
  pose(0); snapCamera();
}
window.__race = { get state() { return state; }, get racers() { return racers; }, get player() { return player; }, get L() { return L; },
  get layout() { return { trackKey, levelKey, forks, roots, suns, drops: drops.length, carrots: carrots.length, carrotCount }; },
  keys, choose, sim, go, openMenu, start: () => { state = "race"; clock = 0; }, minR: 0 };

drawMenu();
build(trackKey, levelKey).then(() => {
  $("#load").hidden = true;
  // A link straight to a race (race.html?t=fig&l=hard&k=nur) starts it at once.
  if (PARAMS.get("t")) go(trackKey, levelKey, kidPick);
  else voice("s-menu");
});
requestAnimationFrame(frame);
