/* "Gizron's race": a kart race in the tunnels under the garden beds (from Gizron's story, monster 15). Nur or Emil
   drives against Gizron and two monsters that suit the track. Everything in the tunnel is built here in code.
   The racing works along the track: each racer has a distance along the loop (s), a side offset (d) and a speed (v).
   Bends push a kart outwards with its speed, so steering matters even on easy; the walls clamp it and slow it down.
   Stage 1: one track (the carrot bed) on easy. See docs/superpowers/specs/2026-12-26-gizron-race-design.md. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const PARAMS = new URLSearchParams(location.search);
const QUIET = PARAMS.has("mute");
const AUTO = PARAMS.has("auto");         // checks: the player's kart steers itself like a monster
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
  carrot: { name: "ערוגת הגזר", rivals: [15, 45, 27],
    points: loop({ rx: 92, rz: 62, lobes: 3, wobble: .17, hills: 2, hill: 3.2 }),
    soil: ["#9a6236", "#7d4b28", "#b9814f"], floor: ["#c08a55", "#a87443", "#d8a873"] },
};
const LEVELS = {
  // auto: the kart drives itself; top: the player's top speed; pace: each rival's share of it; drift: how hard bends push;
  // wait / catchUp: how much a monster far ahead of the child eases off, and how much one far behind pushes.
  easy: { name: "קל", auto: true, top: 15, pace: [.95, .88, .84], drift: .3, width: 8, wait: .3, catchUp: .06 },
};
const track = TRACKS.carrot, level = LEVELS.easy;
const W = level.width, HW = W / 2 + .3, H = 4.8, LIM = W / 2 - .75;

/* ---------------- sound ---------------- */
const APP_KEY = "nur-kids.v1";
const appState = () => { try { return JSON.parse(localStorage.getItem(APP_KEY)) || {}; } catch { return {}; } };
let muted = QUIET || !!appState().muted;
const sfx = (name, vol = .6) => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = vol; a.play().catch(() => {}); };
const music = new Audio("kids/assets/music/party.mp3");
music.loop = true; music.volume = .16; music.muted = muted;
// The engine is two low buzzing notes through a soft filter; its pitch follows the player's speed.
let actx = null, engine = null;
function startEngine() {
  if (engine || QUIET) return;
  actx ||= new AudioContext();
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
function setMuted(on) {
  muted = on;
  if (on) Narrator.stop();
  music.muted = on;
  const btn = $("#muteBtn");
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "להחזיר את הצלילים" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...appState(), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => setMuted(!muted));
setMuted(muted);

/* ---------------- the scene ---------------- */
const canvas = $("#view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const FOG = 0x2b1a10;
scene.background = new THREE.Color(FOG);
scene.fog = new THREE.Fog(FOG, 22, 80);
const camera = new THREE.PerspectiveCamera(68, 1, .1, 200);
scene.add(new THREE.HemisphereLight(0xffe9c8, 0x6a4428, 1.9));
const lantern = new THREE.PointLight(0xffd59a, 22, 30, 1.2);   // a warm glow that travels with the player
scene.add(lantern);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

/* ---------------- the track along the loop ---------------- */
const UP = new THREE.Vector3(0, 1, 0);
const curve = new THREE.CatmullRomCurve3(track.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, "centripetal");
const L = curve.getLength(), N = Math.round(L / STEP), DS = L / N;
const pts = curve.getSpacedPoints(N); pts.pop();
const TAN = [], RIGHT = [], KAPPA = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const t = pts[(i + 1) % N].clone().sub(pts[(i + N - 1) % N]).normalize();
  TAN.push(t);
  RIGHT.push(new THREE.Vector3(-t.z, 0, t.x).normalize());
}
// How sharply the loop bends at each sample, plus to the right and minus to the left, smoothed over a few metres.
const raw = new Float32Array(N);
for (let i = 0; i < N; i++) raw[i] = TAN[(i + 2) % N].clone().sub(TAN[(i + N - 2) % N]).dot(RIGHT[i]) / (4 * DS);
for (let i = 0; i < N; i++) { let a = 0; for (let k = -4; k <= 4; k++) a += raw[(i + k + N) % N]; KAPPA[i] = a / 9; }
const wrap = s => ((s % L) + L) % L;
// The track at distance s: its centre on the floor, its direction, its right-hand side and how much it bends.
function at(s, out = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), right: new THREE.Vector3(), kappa: 0 }) {
  const x = wrap(s) / DS, i = Math.floor(x) % N, j = (i + 1) % N, f = x - Math.floor(x);
  out.pos.lerpVectors(pts[i], pts[j], f);
  out.tan.lerpVectors(TAN[i], TAN[j], f).normalize();
  out.right.lerpVectors(RIGHT[i], RIGHT[j], f).normalize();
  out.kappa = KAPPA[i] * (1 - f) + KAPPA[j] * f;
  return out;
}

/* ---------------- textures, drawn here in the Nuri style ---------------- */
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function earthTexture([base, dark, light], { pebbles = 60, roots = 10, lanes = false, seed = 7 } = {}) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  // Soft blotches of darker and lighter earth (drawn three times over so the texture repeats without a seam).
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
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* ---------------- the tunnel ---------------- */
// One ring of the tunnel every sample; the last ring repeats the first so the earth's pattern meets itself.
function ribbon(profile, uScale, vScale, mat) {
  const cols = profile.length, rows = N + 1;
  const pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), idx = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const k = i % N, v = i * DS * vScale;
    for (let j = 0; j < cols; j++) {
      const [x, y, u] = profile[j];
      p.copy(pts[k]).addScaledVector(RIGHT[k], x).addScaledVector(UP, y);
      pos.set([p.x, p.y, p.z], (i * cols + j) * 3);
      uv.set([u * uScale, v], (i * cols + j) * 2);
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
  scene.add(mesh);
  return mesh;
}
// The pattern repeats a whole number of times round the loop, so there is no seam at the start.
const vRep = Math.round(L / 7) / L;
const ARCH = Array.from({ length: 21 }, (_, j) => { const a = j / 20 * Math.PI; return [Math.cos(a) * HW, Math.sin(a) * H, j / 20]; });
ribbon(ARCH, 4, vRep, new THREE.MeshLambertMaterial({ map: earthTexture(track.soil, { seed: 11 }), side: THREE.DoubleSide }));
const FLOOR = [-1, -.5, 0, .5, 1].map(f => [f * HW, 0, (f + 1) / 2]);
ribbon(FLOOR, 1, vRep * 1.5, new THREE.MeshLambertMaterial({ map: earthTexture(track.floor, { seed: 5, pebbles: 40, roots: 0, lanes: true }), side: THREE.DoubleSide }));

/* ---------------- things in the tunnel ---------------- */
const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), here = at(0);
// Puts copies of one shape along the track: each gets a place (s, side x, height y), a turn and a size.
function scatter(geo, mat, list) {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach(({ s, x, y, rot = 0, tilt = 0, size = 1 }, n) => {
    at(s, here);
    const basis = new THREE.Matrix4().makeBasis(here.right, UP, here.tan);
    q.setFromRotationMatrix(basis).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, rot, 0)));
    const p = here.pos.clone().addScaledVector(here.right, x).addScaledVector(UP, y);
    tmp.compose(p, q, sc.setScalar(size));
    mesh.setMatrixAt(n, tmp);
  });
  scene.add(mesh);
  return mesh;
}
const R = rng(42);
const archY = x => H * Math.sqrt(Math.max(0, 1 - (x / HW) ** 2));   // the ceiling's height above a point on the floor

// Carrots hanging from the ceiling: we are under the carrot bed, so their tips poke into the tunnel.
{
  const geo = new THREE.ConeGeometry(.32, 2.1, 12); geo.rotateX(Math.PI); geo.translate(0, -.6, 0);
  const list = [];
  for (let s = 6; s < L; s += 7 + R() * 6) {
    // Their tips stay above 3.1 metres, well over the karts and the camera; the rest is hidden in the ceiling.
    const x = (R() - .5) * HW * 1.3, size = .8 + R() * .5;
    list.push({ s, x, y: Math.max(archY(x) + .3, 3.1 + 1.65 * size), rot: R() * 6, size });
  }
  scatter(geo, new THREE.MeshLambertMaterial({ color: 0xff8a2a }), list);
  // Their dark rings.
  const ring = new THREE.TorusGeometry(.2, .035, 6, 16); ring.rotateX(Math.PI / 2); ring.translate(0, -.95, 0);
  scatter(ring, new THREE.MeshLambertMaterial({ color: 0xb85c12 }), list.map(c => ({ ...c })));
}
// Roots that come down from the ceiling and run down a wall.
{
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.4, H + .2, 0), new THREE.Vector3(1.2, H - .4, .3), new THREE.Vector3(2.9, H - 1.6, -.2), new THREE.Vector3(HW - .1, 1.6, .4), new THREE.Vector3(HW + .1, -.1, 0)]);
  const geo = new THREE.TubeGeometry(path, 30, .16, 7);
  const list = [];
  for (let s = 3; s < L; s += 10 + R() * 8) list.push({ s, x: 0, y: 0, rot: R() < .5 ? 0 : Math.PI, size: .85 + R() * .3 });
  scatter(geo, new THREE.MeshLambertMaterial({ color: 0x5e3a20 }), list);
}
// Glowing mushrooms along the foot of the walls, like little night lights.
{
  const stem = new THREE.CylinderGeometry(.07, .1, .4, 8); stem.translate(0, .2, 0);
  const cap = new THREE.SphereGeometry(.26, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, .7, 1); cap.translate(0, .38, 0);
  const spots = [];
  let side = 1;
  for (let s = 4; s < L; s += 6 + R() * 5) { side = -side; spots.push({ s, x: side * (HW - .45), y: 0, rot: R() * 6, size: .8 + R() * .7 }); }
  scatter(stem, new THREE.MeshLambertMaterial({ color: 0xfff3dc }), spots);
  const caps = scatter(cap, new THREE.MeshBasicMaterial({ color: 0xffffff }), spots);
  const colors = [0x7ad7c6, 0xff7eb6, 0xffd36b];
  spots.forEach((_, n) => caps.setColorAt(n, new THREE.Color(colors[n % 3])));
}
// Sun beams through holes in the ceiling: Gizron's leaves always know where the sun is.
{
  const beam = new THREE.CylinderGeometry(1.1, 2.1, H, 20, 1, true); beam.translate(0, H / 2, 0);
  const hole = new THREE.CircleGeometry(1.15, 24); hole.rotateX(Math.PI / 2); hole.translate(0, H - .05, 0);
  const list = [];
  for (let s = 60; s < L - 20; s += 110) list.push({ s, x: 0, y: 0 });
  scatter(beam, new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), list);
  scatter(hole, new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }), list);
  const spot = new THREE.CircleGeometry(2, 24); spot.rotateX(-Math.PI / 2); spot.translate(0, .03, 0);
  scatter(spot, new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .35, depthWrite: false }), list);
}
// The start and finish: a chequered band across the floor and over the arch, and the pool of water just after it.
{
  const c = document.createElement("canvas"); c.width = 128; c.height = 32;
  const g = c.getContext("2d");
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#3b2a1e" : "#fff6e3"; g.fillRect(i * 8, j * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const band = new THREE.PlaneGeometry(W + .6, 1.2); band.rotateX(-Math.PI / 2); band.translate(0, .04, 0);
  scatter(band, new THREE.MeshBasicMaterial({ map: tex }), [{ s: 0, x: 0, y: 0 }]);
  const arch = new THREE.TorusGeometry(HW - .15, .32, 8, 40, Math.PI);
  scatter(arch, new THREE.MeshBasicMaterial({ map: tex }), [{ s: 0, x: 0, y: 0, rot: 0 }]).geometry.scale(1, H / HW, 1);
  const pool = new THREE.CircleGeometry(1, 40); pool.rotateX(-Math.PI / 2); pool.scale(HW * .85, 1, 3); pool.translate(0, .05, 0);
  scatter(pool, new THREE.MeshLambertMaterial({ color: 0x5fc4ee, transparent: true, opacity: .8 }), [{ s: 9, x: 0, y: 0 }]);
}

/* ---------------- karts and drivers ---------------- */
const lam = color => new THREE.MeshLambertMaterial({ color });
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
function makeKart(color, trim, carrot = false) {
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
  scene.add(kart);
  return { kart, wheels };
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
function seatMonster(r) {
  return new Promise(done => gltf.load(`media/ar/lod/${pad2(r.id)}.glb`, g => {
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
    const t = texLoader.load(`kids/assets/m/${pad2(r.id)}/sticker.webp`); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true }));
    sp.center.set(.5, 0); sp.position.set(0, .35, -.1); sp.scale.set(1, 1, 1); r.kart.add(sp);
    done();
  }));
}

const KART_COLORS = { 15: [0xff8a2a, 0x4caf50], 45: [0xb0306a, 0xffd36b], 27: [0x7a9a3a, 0xfff3dc], nur: [0x3d7bf0, 0xffd36b], emil: [0xff5a6e, 0xfff3dc] };
const nameOf = id => MONSTERS.find(m => m.id === id)?.name || "";
const racers = [];
function addRacer(who) {
  const isKid = typeof who === "string";
  const [color, trim] = KART_COLORS[who] || [0x8b5cf6, 0xfff3dc];
  const { kart, wheels } = makeKart(color, trim, who === 15);
  const r = { who, isKid, id: isKid ? null : who, kart, wheels, s: 0, d: 0, vd: 0, v: 0, yaw: 0, lane: 0, pace: 1,
    finished: false, place: 0, bumped: 0, mixer: null, clips: null,
    name: isKid ? (who === "nur" ? "נור" : "אמיל") : nameOf(who),
    img: isKid ? `kids/assets/avatars/${who}_stand.webp` : `kids/assets/m/${pad2(who)}/sticker.webp` };
  racers.push(r);
  return r;
}

/* ---------------- the race ---------------- */
let player = null, state = "pick", clock = 0, finishOrder = [], lastLap = 1;
const keys = { left: false, right: false };
const rivals = track.rivals.map((id, n) => { const r = addRacer(id); r.pace = level.pace[n]; r.lane = [-.25, .3, -.05][n]; return r; });
const loading = Promise.all(rivals.map(seatMonster));
const kidKarts = { nur: addRacer("nur"), emil: addRacer("emil") };
seatKid(kidKarts.nur.kart, "nur"); seatKid(kidKarts.emil.kart, "emil");
for (const k of Object.values(kidKarts)) k.kart.visible = false;
racers.splice(racers.indexOf(kidKarts.nur), 1); racers.splice(racers.indexOf(kidKarts.emil), 1);

// The grid: two rows behind the line; the child starts in the second row, on the right.
const GRID = [[-3.5, -1.7], [-3.5, 1.7], [-8, -1.7], [-8, 1.7]];
function placeOnGrid() {
  [...rivals, player].forEach((r, n) => {
    r.s = GRID[n][0]; r.d = GRID[n][1]; r.v = 0; r.vd = 0; r.yaw = 0;
    r.finished = false; r.place = 0; r.bumped = 0;
    if (r.mixer && r.clips?.idle) { r.mixer.stopAllAction(); r.mixer.clipAction(r.clips.idle).play(); }
  });
  finishOrder = []; lastLap = 1; boardKey = "";
}
function choose(kid) {
  S.kid = kid; save();
  if (player) { player.kart.visible = false; racers.splice(racers.indexOf(player), 1); }
  player = kidKarts[kid];
  player.kart.visible = true; player.pace = 1;
  racers.push(player);
  placeOnGrid();
  pose(0);
  snapCamera();
  countdown();
}

const look = at(0), ahead = at(0);
// How each racer wants to steer this moment, from -1 (left) to 1 (right).
function aiSteer(r, drift) {
  at(r.s + 12, ahead);
  // The inside of the coming bend, plus the racer's own favourite lane; away from a kart just in front.
  let want = THREE.MathUtils.clamp(ahead.kappa * 90, -1, 1) * LIM * .55 + r.lane * LIM;
  for (const o of racers) {
    if (o === r) continue;
    const gap = o.s - r.s;
    if (gap > 0 && gap < 7 && Math.abs(o.d - r.d) < 1.5) want = o.d + (o.d > r.d ? -1.8 : 1.8);
  }
  want = THREE.MathUtils.clamp(want, -LIM + .3, LIM - .3);
  return THREE.MathUtils.clamp(((want - r.d) * 2.2 - drift) / STEER, -1, 1);
}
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
  if (r.finished) top *= .55;
  const target = racing ? top : 0;
  r.v += THREE.MathUtils.clamp(target - r.v, -9 * dt, 6 * dt);
  const drift = -look.kappa * r.v * r.v * level.drift;
  const steer = r === player && !AUTO && !r.finished ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) : aiSteer(r, drift);
  r.vd += (steer * STEER - r.vd) * Math.min(1, dt * 8);
  r.d += (r.vd + drift) * dt;
  // The walls: the kart stops at the wall and loses some speed while it scrapes along it.
  if (Math.abs(r.d) > LIM) {
    r.d = Math.sign(r.d) * LIM; r.vd = 0;
    r.v -= r.v * 1.3 * dt;
    if (r === player && clock - r.bumped > .6) { sfx("bloop", .35); shake = .25; }
    r.bumped = clock;
  }
  r.yaw += (Math.atan2(r.vd + drift, Math.max(r.v, 2)) * .7 - r.yaw) * Math.min(1, dt * 6);
  r.s += r.v * dt;
  if (racing && !r.finished && r.s >= LAPS * L) {
    r.finished = true; finishOrder.push(r); r.place = finishOrder.length;
    if (r !== player && r.mixer && r.clips?.hop) { r.mixer.stopAllAction(); r.mixer.clipAction(r.clips.hop).play(); }
    if (r === player) finish();
  }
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
    kartPos.copy(look.pos).addScaledVector(look.right, r.d);
    dir.copy(look.tan).multiplyScalar(Math.cos(r.yaw)).addScaledVector(look.right, Math.sin(r.yaw));
    r.kart.position.copy(kartPos);
    r.kart.lookAt(kartPos.clone().add(dir));
    for (const w of r.wheels) w.rotation.x += r.v * dt / .23;
    r.mixer?.update(dt);
  }
}

/* ---------------- the camera ---------------- */
let shake = 0;
const camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantAim = new THREE.Vector3();
function cameraGoal() {
  at(player.s - 5.5, look);
  wantPos.copy(look.pos).addScaledVector(look.right, player.d * .65).addScaledVector(UP, 2.3);
  at(player.s + 7, look);
  wantAim.copy(look.pos).addScaledVector(look.right, player.d * .8).addScaledVector(UP, .9);
}
function snapCamera() { cameraGoal(); camPos.copy(wantPos); camAim.copy(wantAim); }
function moveCamera(dt) {
  cameraGoal();
  const k = Math.min(1, dt * 7);
  camPos.lerp(wantPos, k); camAim.lerp(wantAim, Math.min(1, dt * 9));
  camera.position.copy(camPos);
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - .5) * .12; camera.position.y += (Math.random() - .5) * .12; }
  camera.lookAt(camAim);
  camera.fov += (64 + player.v * .55 - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  at(player.s, look);
  lantern.position.copy(look.pos).addScaledVector(look.tan, 7).addScaledVector(UP, 3.2);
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
async function countdown() {
  state = "count";
  Narrator.stop();
  $("#pick").hidden = true; $("#done").hidden = true; $("#hud").hidden = false;
  drawBoard();
  startEngine();
  if (!muted) music.play().catch(() => {});
  for (const n of ["3", "2", "1"]) { flash(n); sfx("tap", .7); await new Promise(r => setTimeout(r, 900)); }
  flash("צאו!"); sfx("pop", .8);
  state = "race"; clock = 0;
}
function finish() {
  state = "over";
  sfx("fanfare", .6);
  const place = player.place;
  const key = "carrot-easy";
  if (!S.medals[key] || place < S.medals[key]) { S.medals[key] = place; save(); }
  setTimeout(() => {
    const order = ranking();
    $("#medal").textContent = ["🥇", "🥈", "🥉", "🥕"][place - 1];
    $("#doneTitle").textContent = ["ניצחת! הגעת ראשון!", "מקום שני! כל הכבוד!", "מקום שלישי! יופי!", "כמעט! עוד מרוץ?"][place - 1];
    $("#final").innerHTML = order.map((r, n) => `<li class="${r === player ? "me" : ""}"><b>${n + 1}</b><img src="${r.img}" alt=""><span>${r.name}</span></li>`).join("");
    $("#done").hidden = false;
    setEngine(0, false);
    music.pause();
    if (!muted) Narrator.say(`race-${place}`);
  }, 2600);
}
$("#againBtn").addEventListener("click", () => { sfx("tap"); placeOnGrid(); pose(0); snapCamera(); countdown(); });
for (const b of document.querySelectorAll("[data-kid]")) b.addEventListener("click", () => { sfx("tap"); choose(b.dataset.kid); });

/* ---------------- keys and touch ---------------- */
const KEYMAP = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
addEventListener("keydown", e => { const k = KEYMAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); } });
addEventListener("keyup", e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener("blur", () => { keys.left = keys.right = false; });
for (const [id, k] of [["#padL", "left"], ["#padR", "right"]]) {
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
  if (player) {
    if (state === "race" || state === "over") {
      clock += dt;
      const n = dt > 1 / 50 ? 2 : 1;
      for (let i = 0; i < n; i++) { for (const r of racers) step(r, dt / n); bumpKarts(); }
    }
    pose(dt);
    moveCamera(dt);
    hud();
    if (now - boardAt > 250) { boardAt = now; if (state !== "pick") drawBoard(); }
    setEngine(player.v, state === "race" || state === "count");
  } else {
    // Before the race: the camera floats slowly through the tunnel.
    at(now / 1000 * 4, look); at(now / 1000 * 4 + 8, ahead);
    camera.position.copy(look.pos).addScaledVector(UP, 2.2);
    camera.lookAt(ahead.pos.clone().addScaledVector(UP, 1.2));
    lantern.position.copy(look.pos).addScaledVector(UP, 2.6);
    for (const r of rivals) r.mixer?.update(dt);
  }
  renderer.render(scene, camera);
}
// Before the race the rivals wait on the grid, so the floating camera passes them at the start line.
[...rivals].forEach((r, n) => { r.s = GRID[n][0]; r.d = GRID[n][1]; });
pose(0);
requestAnimationFrame(frame);
loading.then(() => {
  $("#load").hidden = true;
  if (S.kid) document.querySelector(`[data-kid="${S.kid}"]`)?.classList.add("last");
});

// For checks in the test browser.
// sim(seconds) runs the race ahead without drawing, to check a whole race quickly.
function sim(seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds && state !== "pick"; t += dt) { clock += dt; for (const r of racers) step(r, dt); bumpKarts(); }
  pose(0); snapCamera();
}
window.__race = { get state() { return state; }, racers, get player() { return player; }, L, keys, choose, sim, start: () => { state = "race"; clock = 0; } };
