/* "Emil and Nur visit monsters": the brothers, tiny in a house of giants, walk around and meet each monster at
   home. The house is the parents' 3D model scaled up GIANT times. Monsters with an AR model stand there in 3D and
   act out their monologue with kids/act.js (the same acting as AR); the others stand as drawn stickers and tell
   their story in the narrator's voice. One brother, both with one following, or two players. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { createActor } from "./act.js";
import { PLATFORMS, RIDES, buildPark, startRide, stepRide, rideSound, onPlatform } from "./park.js?v=6";

const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const AUDIO_V = "?v=7", ASSET_V = "?v=2";
const GIANT = 4;                 // the house is this many times bigger than real
const SPEED = 4.0;               // walking speed, metres a second (a giant living room takes about five seconds)
const TURN = 3.0;                // how fast the side keys turn a brother, radians a second
const MONSTER_H = 1.6;           // a monster stands a little taller than Emil
const HIGH = 1.6;                // a home above this height is out of reach: its monster comes down
const MEET = 1.3;                // stepping this close to a monster's floor circle starts its visit
const KEY = "nur-kids.visit";
const S = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
S.visited ||= [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode keeps progress for this visit only */ } };

/* ---------------- sound ---------------- */
// visit.html?mute plays everything silently (for checks): the voices still feed the acting, but not the speakers.
const QUIET = new URLSearchParams(location.search).has("mute");
// The mute button is the house's own: the same setting as on the main screens (nur-kids.v1), kept both ways.
const APP_KEY = "nur-kids.v1";
const appState = () => { try { return JSON.parse(localStorage.getItem(APP_KEY)) || {}; } catch { return {}; } };
let muted = QUIET || !!appState().muted;
const voiceGains = [];
const sfx = name => { if (muted) return; const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = .6; a.play().catch(() => {}); };
const music = new Audio("kids/assets/music/night.mp3");
music.loop = true; music.volume = .22; music.muted = muted;
let ctx = null;
// Each monster's voice goes through Web Audio once, so its actor can follow the loudness (an <audio> can be routed once).
function analyse(voice) {
  ctx ||= new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  if (!voice.analyser) {
    const src = ctx.createMediaElementSource(voice), an = ctx.createAnalyser(), out = ctx.createGain();
    an.fftSize = 2048;
    out.gain.value = muted ? 0 : 1;
    voiceGains.push(out);
    src.connect(out).connect(ctx.destination); src.connect(an);
    voice.analyser = an;
  }
  return voice.analyser;
}
function setMuted(on) {
  muted = on;
  music.muted = on;
  for (const g of voiceGains) g.gain.value = on ? 0 : 1;
  const btn = $("#muteBtn");
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "להחזיר את הצלילים" : "השתקה");
  if (!QUIET) try { localStorage.setItem(APP_KEY, JSON.stringify({ ...appState(), muted: on })); } catch { /* private mode */ }
}
$("#muteBtn").addEventListener("click", () => setMuted(!muted));
setMuted(muted);
addEventListener("pointerdown", () => { if (music.paused) music.play().catch(() => {}); ctx?.resume(); }, { once: true });

/* ---------------- renderer and the giant house ---------------- */
const stage = $("#stage"), canvas = $("#view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .98;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#f3e9d2");
scene.fog = new THREE.Fog("#f3e9d2", 60, 140);
const camera = new THREE.PerspectiveCamera(58, 1, .1, 400);
scene.add(new THREE.HemisphereLight(0xfff1dc, 0x6e5f4c, 2));
// The sun's shadow box follows the brothers, so shadows stay sharp in a house this big.
const sun = new THREE.DirectionalLight(0xffe2b0, 3);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
sun.shadow.normalBias = .05;
const TEXEL = 52 / 1024;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0xc9d8b8, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.29 * GIANT; ground.receiveShadow = true; scene.add(ground);

// The same 16-pixel textures as the 3D viewer. The whole house, upper walls and cupboards too: monsters live up there,
// and whatever stands between the camera and the brothers is lifted out (see cutaway).
let seed = 23;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function texture(hex, kind) {
  const c = document.createElement("canvas"); c.width = c.height = 16;
  const g = c.getContext("2d"), base = new THREE.Color(hex);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let k = 1 + (rand() - .5) * (kind === "wood" ? .2 : .105);
    if (kind === "wood" && y % 4 === 0) k -= .1;
    if (kind === "tile" && (x === 0 || y === 0)) k -= .09;
    g.fillStyle = "#" + base.clone().multiplyScalar(k).getHexString(THREE.SRGBColorSpace);
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}
const solid = [];   // every wall and piece of furniture, so the ones in the camera's way can be lifted out
// Is the point inside the box, at least `pad` metres in from every side?
const contains = (b, p, pad) => ["x", "y", "z"].every(k => p[k] > b.min[k] + pad && p[k] < b.max[k] - pad);
{
  const geom = new THREE.BoxGeometry(1, 1, 1), mats = new Map(), batches = new Map(), dummy = new THREE.Object3D();
  for (const b of DATA.boxes) {
    const k = [b.c, b.m, b.g].join("|");
    if (!batches.has(k)) batches.set(k, []);
    batches.get(k).push(b);
  }
  for (const items of batches.values()) {
    const b = items[0], mk = b.c + "|" + b.m;
    if (!mats.has(mk)) {
      const o = { color: b.m === "flat" ? b.c : 0xffffff, roughness: .9, metalness: b.c === "#9babad" ? .24 : 0 };
      if (b.m !== "flat") o.map = texture(b.c, b.m);
      mats.set(mk, new THREE.MeshStandardMaterial(o));
    }
    const mesh = new THREE.InstancedMesh(geom, mats.get(mk), items.length);
    items.forEach((box, i) => {
      dummy.position.set(box.p[0] * GIANT, box.p[1] * GIANT, box.p[2] * GIANT);
      dummy.scale.set(box.s[0] * GIANT, box.s[1] * GIANT, box.s[2] * GIANT);
      dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      if (box.g !== "floor") {
        const half = new THREE.Vector3(...box.s).multiplyScalar(GIANT / 2), c = new THREE.Vector3(...box.p).multiplyScalar(GIANT);
        solid.push({ mesh, i, matrix: dummy.matrix.clone(), min: c.clone().sub(half), max: c.clone().add(half), clearAt: 0, hidden: false, n: box.n,
          wall: box.g === "walls" || (box.g === "upper" && !/Window|Picture|Shower glass/.test(box.n)) });
      }
    });
    mesh.castShadow = mesh.receiveShadow = true;
    // The batch's culling sphere sits around one unit box at the origin, not around its copies: without this, a
    // whole batch (the fridge, say) vanishes whenever the origin of the house is out of the camera's view.
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
}

// The amusement park's rides (kids/park.js).
// What the coaster's posts stand on: the top of the furniture under a point, or the floor.
const surface = (x, z, below) => solid.reduce((top, s) => (!s.wall && s.max.y < below - .5 && s.max.y > top && x > s.min.x && x < s.max.x && z > s.min.z && z < s.max.z ? s.max.y : top), 0);
const park = buildPark({ THREE, scene, texture, surface });

/* ---------------- where the brothers can walk ---------------- */
// Walls come from the house itself, so nobody walks through one; door gaps stay open. Furniture comes from the
// parents' viewer's own walking map (DATA.colliders), which leaves a way into every room: in a giant house the
// sofa's chaise is two metres tall and would otherwise shut the living room.
const inside = (x, z) => (x > .18 && x < 11.82 && z > .18 && z < 12.7) || (x > 5.48 && x < 11.82 && z >= 12.7 && z < 16.22) || (x > 8.18 && x < 9.82 && z >= 16.22 && z < 17.72);
const MARGIN = .3;         // half a brother's width, in giant-house metres
// The sofa is left to the walking map: whole, its chaise would meet the TV cabinet and shut the living room.
const OPEN = /^Sofa base/;
const CELL = .25, NX = Math.ceil(12.2 * GIANT / CELL), NZ = Math.ceil(18.1 * GIANT / CELL);
const cellOf = (x, z) => [Math.max(0, Math.min(NX - 1, Math.floor(x / CELL))), Math.max(0, Math.min(NZ - 1, Math.floor(z / CELL)))];
const blocked = new Uint8Array(NX * NZ);
const block = (x0, z0, x1, z1) => {
  const [a, b] = cellOf(x0 - MARGIN, z0 - MARGIN), [c, d] = cellOf(x1 + MARGIN, z1 + MARGIN);
  for (let ix = a; ix <= c; ix++) for (let iz = b; iz <= d; iz++) blocked[ix + iz * NX] = 1;
};
for (const s of solid) if (s.wall && s.min.y < 1.5 && s.max.y > .4) block(s.min.x, s.min.z, s.max.x, s.max.z);
for (const c of DATA.colliders) block(c[0] * GIANT, c[1] * GIANT, c[2] * GIANT, c[3] * GIANT);
// Every other piece of furniture a brother would bump into too (a pot, a chair leg), but not what he walks under (a
// table top) or over (a rug), nor the few things the walking map leaves open on purpose (OPEN).
for (const s of solid) if (!s.wall && s.min.y < 1.1 && s.max.y > .3 && !OPEN.test(s.n)) block(s.min.x, s.min.z, s.max.x, s.max.z);
// The amusement park's rides stand on the floor too (a ladder's feet, a slide's pole).
for (const r of RIDES) for (const b of r.block || []) block(...b);
for (const b of park.coasterBlock) block(...b);
const free = (x, z) => x >= 0 && z >= 0 && x < NX * CELL && z < NZ * CELL && inside(x / GIANT, z / GIANT) && !blocked[cellOf(x, z)[0] + cellOf(x, z)[1] * NX];
const walk = new Uint8Array(NX * NZ);
for (let ix = 0; ix < NX; ix++) for (let iz = 0; iz < NZ; iz++) walk[ix + iz * NX] = free((ix + .5) * CELL, (iz + .5) * CELL) ? 1 : 0;
// Pockets of floor nobody can get to (behind a shelf, between a sofa and a wall) are not floor at all: a circle is
// never put there. Whatever the flood from the brothers' start does not reach is taken out.
{
  const [sx, sz] = cellOf(6.3 * GIANT, 7.2 * GIANT), seen = new Uint8Array(NX * NZ), q = [sx + sz * NX];
  seen[q[0]] = 1;
  while (q.length) {
    const i = q.pop(), x = i % NX, z = (i - x) / NX;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, j = nx + nz * NX;
      if (nx >= 0 && nz >= 0 && nx < NX && nz < NZ && walk[j] && !seen[j]) { seen[j] = 1; q.push(j); }
    }
  }
  for (let i = 0; i < walk.length; i++) walk[i] &= seen[i];
}
const reachable = (x, z) => { const [a, b] = cellOf(x, z); return free(x, z) && !!walk[a + b * NX]; };
function nearestFree(ix, iz) {
  for (let r = 0; r < 40; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = ix + dx, z = iz + dz;
    if (x >= 0 && z >= 0 && x < NX && z < NZ && walk[x + z * NX]) return [x, z];
  }
  return null;
}
/* ---------------- the high places (kids/park.js) ---------------- */
// Each platform has its own little walking grid: its top, a brother's width in from the edges (nobody falls off),
// less whatever stands on it. Flat things lying on it (papers, pencils) are walked over.
const levels = new Map();
for (const p of PLATFORMS) {
  const nx = Math.ceil((p.x1 - p.x0) / CELL), nz = Math.ceil((p.z1 - p.z0) / CELL), g = new Uint8Array(nx * nz);
  const stuff = solid.filter(s => s.min.y < p.y + 1.6 && s.max.y > p.y + .35 && s.max.x > p.x0 && s.min.x < p.x1 && s.max.z > p.z0 && s.min.z < p.z1 && !(p.over && p.over.test(s.n)));
  // The rides' own things standing on it (a pile of books, a post) block it too.
  for (const r of RIDES) for (const [x0, z0, x1, z1] of r.blockOn?.[p.id] || []) stuff.push({ min: { x: x0, z: z0 }, max: { x: x1, z: z1 } });
  const on = (x, z) => onPlatform(p, x - MARGIN, z - MARGIN) && onPlatform(p, x + MARGIN, z - MARGIN) && onPlatform(p, x - MARGIN, z + MARGIN) && onPlatform(p, x + MARGIN, z + MARGIN);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = p.x0 + (i + .5) * CELL, z = p.z0 + (j + .5) * CELL;
    g[i + j * nx] = on(x, z) && !stuff.some(s => x > s.min.x - MARGIN && x < s.max.x + MARGIN && z > s.min.z - MARGIN && z < s.max.z + MARGIN) ? 1 : 0;
  }
  levels.set(p.id, { ...p, nx, nz, g });
}
const levelY = id => (id ? levels.get(id).y : 0);
function freeOn(level, x, z) {
  if (!level) return free(x, z);
  const L = levels.get(level), i = Math.floor((x - L.x0) / CELL), j = Math.floor((z - L.z0) / CELL);
  return i >= 0 && j >= 0 && i < L.nx && j < L.nz && !!L.g[i + j * L.nx];
}
// A walk on a level: the floor's own path finder, or a breadth-first search over a platform's small grid.
function pathOn(level, fx, fz, tx, tz) {
  if (!level) return findPath(fx, fz, tx, tz);
  const L = levels.get(level), cell = (x, z) => [Math.max(0, Math.min(L.nx - 1, Math.floor((x - L.x0) / CELL))), Math.max(0, Math.min(L.nz - 1, Math.floor((z - L.z0) / CELL)))];
  const near = ([a, b]) => { for (let r = 0; r < 30; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const x = a + i, z = b + j; if (x >= 0 && z >= 0 && x < L.nx && z < L.nz && L.g[x + z * L.nx]) return x + z * L.nx; } return -1; };
  const si = near(cell(fx, fz)), gi = near(cell(tx, tz));
  if (si < 0 || gi < 0) return [];
  const came = new Int32Array(L.nx * L.nz).fill(-2), q = [si];
  came[si] = -1;
  for (let h = 0; h < q.length && came[gi] === -2; h++) {
    const i = q[h], x = i % L.nx, z = (i - x) / L.nx;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, nz = z + dz, n = nx + nz * L.nx;
      if (nx < 0 || nz < 0 || nx >= L.nx || nz >= L.nz || !L.g[n] || came[n] !== -2) continue;
      if (dx && dz && (!L.g[x + dx + z * L.nx] || !L.g[x + (z + dz) * L.nx])) continue;
      came[n] = i; q.push(n);
    }
  }
  if (came[gi] === -2) return [];
  const pts = [];
  for (let i = gi; i !== -1; i = came[i]) pts.unshift(new THREE.Vector2(L.x0 + (i % L.nx + .5) * CELL, L.z0 + (Math.floor(i / L.nx) + .5) * CELL));
  const clear = (a, b) => { const n = Math.ceil(a.distanceTo(b) / .1); for (let k = 1; k < n; k++) if (!freeOn(level, a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false; return true; };
  const out = [new THREE.Vector2(fx, fz)];
  let k = 0;
  while (k < pts.length - 1) { let j = pts.length - 1; while (j > k + 1 && !clear(out[out.length - 1], pts[j])) j--; out.push(pts[j]); k = j; }
  if (pts.length === 1) out.push(pts[0]);
  return out.slice(1);
}
// Which ride to take next to get from one level to another: the rides as a little map, searched breadth-first.
function nextRide(from, to) {
  from ??= null; to ??= null;
  if (from === to) return null;
  const seen = new Map([[from, null]]), q = [from];
  while (q.length) {
    const at = q.shift();
    for (const r of RIDES) {
      const a = r.from.level ?? null, b = r.to.level ?? null;
      if (a !== at || seen.has(b)) continue;
      seen.set(b, r); q.push(b);
      if (b === to) { let ride = r; while ((seen.get(ride.from.level ?? null)) ) ride = seen.get(ride.from.level ?? null); return ride; }
    }
  }
  return null;
}

function findPath(fx, fz, tx, tz) {
  const start = nearestFree(...cellOf(fx, fz)), goal = nearestFree(...cellOf(tx, tz));
  if (!start || !goal) return [];
  const si = start[0] + start[1] * NX, gi = goal[0] + goal[1] * NX;
  const g = new Float32Array(NX * NZ).fill(Infinity), came = new Int32Array(NX * NZ).fill(-1), closed = new Uint8Array(NX * NZ);
  const heap = [];
  const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
  const h = i => Math.hypot(i % NX - goal[0], Math.floor(i / NX) - goal[1]);
  g[si] = 0; push(si, h(si));
  while (heap.length) {
    const i = pop();
    if (i === gi) break;
    if (closed[i]) continue;
    closed[i] = 1;
    const x = i % NX, z = Math.floor(i / NX);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue;
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= NX || nz >= NZ) continue;
      const n = nx + nz * NX;
      if (!walk[n] || (dx && dz && (!walk[x + dx + z * NX] || !walk[x + (z + dz) * NX]))) continue;
      const cost = g[i] + (dx && dz ? 1.414 : 1);
      if (cost < g[n]) { g[n] = cost; came[n] = i; push(n, cost + h(n)); }
    }
  }
  if (came[gi] < 0 && gi !== si) return [];
  const cells = [];
  for (let i = gi; i !== -1; i = came[i]) cells.unshift(i);
  const pts = cells.map(i => new THREE.Vector2((i % NX + .5) * CELL, (Math.floor(i / NX) + .5) * CELL));
  // Keep only the corners the walker really needs, so the path looks like straight strolls.
  const clear = (a, b) => { const d = a.distanceTo(b), n = Math.ceil(d / .1); for (let k = 1; k < n; k++) { const t = k / n; if (!free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; } return true; };
  const out = [new THREE.Vector2(fx, fz)];
  let k = 0;
  while (k < pts.length - 1) {
    let j = pts.length - 1;
    while (j > k + 1 && !clear(out[out.length - 1], pts[j])) j--;
    out.push(pts[j]); k = j;
  }
  return out.slice(1);
}
const ROOMS = DATA.rooms.filter(r => r.key !== "all").map(r => ({ key: r.key, x: r.center[0] * GIANT, z: r.center[2] * GIANT }));
const roomAt = (x, z) => ROOMS.reduce((a, r) => Math.hypot(r.x - x, r.z - z) < Math.hypot(a.x - x, a.z - z) ? r : a).key;

/* ---------------- the brothers ---------------- */
const texLoader = new THREE.TextureLoader();
const tex = url => { const t = texLoader.load(url); t.colorSpace = THREE.SRGBColorSpace; return t; };
// Each brother is drawn from the front (stand), the side (walk) and the back (back_stand, back_walk); the picture
// shown depends on which way he faces compared with the camera. Every picture is 640 pixels tall.
const VIEWS = ["stand", "walk", "back_stand", "back_walk"];
function makeKid(name, height) {
  const aspects = {};
  const frames = Object.fromEntries(VIEWS.map(v => {
    const t = texLoader.load(`kids/assets/avatars/${name}_${v}.webp${ASSET_V}`, t => { aspects[v] = t.image.width / t.image.height; });
    t.colorSpace = THREE.SRGBColorSpace;
    aspects[v] = .4;
    return [v, t];
  }));
  const mat = new THREE.SpriteMaterial({ map: frames.stand, transparent: true, alphaTest: .05 });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(.5, 0);
  sprite.renderOrder = 2;
  sprite.userData.kid = name;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.24, 24), new THREE.MeshBasicMaterial({ color: 0x3a2a1a, transparent: true, opacity: .28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  const mark = new THREE.Mesh(new THREE.RingGeometry(.34, .44, 32), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .9, depthWrite: false }));
  mark.rotation.x = -Math.PI / 2; mark.visible = false;
  scene.add(sprite, shadow, mark);
  return { name, height, aspects, frames, mat, sprite, shadow, mark,
    pos: new THREE.Vector3(), path: [], facing: 1, moving: false, t: 0, trail: [], on: true, movedAt: 0, heading: .5,
    level: null, ride: null, rideFree: true, goal: null, queued: null };
}
const kids = { nur: makeKid("nur", 1.05), emil: makeKid("emil", 1.38) };
const other = k => kids[k.name === "nur" ? "emil" : "nur"];
let mode = null;        // "nur" | "emil" | "together" | "two"
let hero = null;        // the brother that keys and taps move (in "two", the one picked by touch)
const START = { nur: [6.3 * GIANT, 7.2 * GIANT], emil: [6.3 * GIANT + 1.2, 7.2 * GIANT + .6] };

const STRIDE = .13;   // seconds a beat of the stride lasts, quick enough for the walking speed
function drawKid(k, dt) {
  k.sprite.visible = k.shadow.visible = k.on;
  if (!k.on) { k.mark.visible = false; return; }
  k.t += dt;
  // Which way he faces on screen: away from the camera (his back), across it (his side) or towards it (his front).
  const fx = -Math.sin(k.heading), fz = -Math.cos(k.heading);
  const cx = camera.position.x - k.pos.x, cz = camera.position.z - k.pos.z, cl = Math.hypot(cx, cz) || 1;
  const toCam = (fx * cx + fz * cz) / cl;                         // 1 = faces the camera, -1 = his back to it
  const across = fx * Math.cos(theta) - fz * Math.sin(theta);      // along the camera's right
  const step = k.moving ? Math.floor(k.t / STRIDE) % 4 : 0;       // a four-beat stride: walk, stand, walk, stand
  let frame, flip = 1;
  if (toCam < -.45) {
    // From behind: the walking picture and its mirror take turns, a step with each foot.
    frame = step % 2 === 0 && k.moving ? "back_walk" : "back_stand";
    if (frame === "back_walk" && step === 2) flip = -1;
  } else if (toCam > .45 && !k.moving) {
    frame = "stand";
  } else {
    // Across the screen (or walking towards the camera): the side picture, turned the way he goes.
    frame = k.moving && step % 2 === 0 ? "walk" : (toCam < 0 ? "back_stand" : "stand");
    if (frame === "walk") flip = across >= 0 ? 1 : -1;
  }
  if (k.ride) { frame = k.ride.frame; flip = k.ride.flip; }   // on a ride, the ride says how he looks
  if (k.mat.map !== k.frames[frame]) { k.mat.map = k.frames[frame]; k.mat.needsUpdate = true; }
  const bob = k.moving && !k.ride ? Math.abs(Math.sin(k.t * Math.PI / STRIDE)) * .06 : 0;   // one little hop a step
  k.sprite.scale.set(k.height * k.aspects[frame] * flip, k.height, 1);
  k.sprite.position.set(k.pos.x, k.pos.y + bob, k.pos.z);
  k.shadow.visible = k.on && !k.ride;
  k.shadow.position.set(k.pos.x, k.pos.y + .02, k.pos.z);
  k.mark.position.set(k.pos.x, k.pos.y + .03, k.pos.z);
  k.mark.visible = mode === "two" && k === hero;
}
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
// Free floor, and not into the monster that is introducing itself (stepping away from it is fine).
function open(k, x, z) {
  if (!freeOn(k.level, x, z)) return false;
  if (!show || show.step !== "talk" && show.step !== "down") return true;
  const p = show.m.root.position, before = Math.hypot(k.pos.x - p.x, k.pos.z - p.z), after = Math.hypot(x - p.x, z - p.z);
  return after > 1.2 || after > before;
}
function turnToward(k, want, rate) { k.heading += angleTo(k.heading, want) * Math.min(1, rate); }
function stepKid(k, target, dt, speed, camRight) {
  const dx = target.x - k.pos.x, dz = target.y - k.pos.z, d = Math.hypot(dx, dz);
  if (d < .02) return true;
  const s = Math.min(d, speed * dt);
  k.pos.x += dx / d * s; k.pos.z += dz / d * s;
  // He turns the way he walks; his forward is (-sin, -cos) of his heading, and the camera follows his heading.
  turnToward(k, Math.atan2(-dx, -dz), dt * 6);
  const side = dx * camRight.x + dz * camRight.z;
  if (Math.abs(side) > .001) k.facing = side > 0 ? 1 : -1;
  return d <= s + .001;
}

/* ---------------- monsters at home ---------------- */
const nameOf = id => MONSTERS.find(m => m.id === +id)?.name || "";
const gltf = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.6/");
gltf.setDRACOLoader(draco);
const ringGeo = new THREE.RingGeometry(.7, .9, 40);
// Up to AT_ONCE monsters are out in the house at a time, each on a random free spot of floor. A monster found goes
// into the album and never comes back; another one, picked at random from those still to find, comes in somewhere
// else. Only "new game" empties the album. Monsters added to kids/data.js later join the draw by themselves.
const AT_ONCE = 20;
const ALL_IDS = MONSTERS.map(m => m.id);
const monsters = [];     // the monsters in the house right now
const byId = new Map();
function makeMonster(id, x, z, level = null) {
  const nn = pad2(id);
  const home = new THREE.Vector3(x, levelY(level), z), floor = home.clone();
  const root = new THREE.Group();
  root.position.copy(home);
  root.scale.setScalar(.001);   // it grows in (see grow in tick)
  scene.add(root);
  // Until (or unless) a 3D model arrives, the monster is its drawn sticker.
  const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: .05 });
  const sticker = new THREE.Sprite(mat);
  sticker.center.set(.5, 0);
  sticker.scale.set(MONSTER_H * .7, MONSTER_H, 1);
  sticker.userData.monster = id;
  root.add(sticker);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(floor.x, floor.y + .04, floor.z);
  ring.userData.monster = id;
  scene.add(ring);
  const ar = !!AR_MONSTERS[nn];
  const voice = new Audio(ar ? `media/ar/${nn}.mp3` : (MONSTER_STORIES[id]?.voice ? MONSTER_STORIES[id].voice + AUDIO_V : ""));
  voice.preload = "none";
  // A monologue that calls Nur by name has a second recording to Emil, played when he is the one visiting.
  const toEmil = ar && AR_MONSTERS[nn].emil ? new Audio(`media/ar/emil/${nn}.mp3`) : null;
  if (toEmil) toEmil.preload = "none";
  const m = { id, nn, level, room: roomAt(x, z), home, floor, root, sticker, ring, ar, voice, voices: { nur: voice, emil: toEmil || voice }, high: false, model: null, actor: null, loading: false, cool: false, grow: 0, phase: Math.random() * 6 };
  // The sticker's actor starts once the picture has its real shape (the actor keeps the size it starts with).
  mat.map = texLoader.load(`kids/assets/m/${nn}/sticker.webp${ASSET_V}`, t => {
    sticker.scale.set(MONSTER_H * t.image.width / t.image.height, MONSTER_H, 1);
    if (!m.model) m.actor = createActor({ THREE, root, model: sticker, voice, analyser: voice.analyser, height: MONSTER_H });
  });
  mat.map.colorSpace = THREE.SRGBColorSpace;
  return m;
}
// A random spot a monster can stand on, on the floor or up on a high place: room for a brother all round its circle,
// nothing low overhead or around it (it stands clear, under a table at most), not on a ride's circle or where a ride
// lands, and not right by a brother or another monster.
const CLEAR = /Window|glass|rug|carpet/i;
const MAX_HIGH = 6;      // of the monsters out, at most this many wait up on the high places
function freeSpot(level = null) {
  const L = level && levels.get(level), y = levelY(level);
  const cells = L ? [...L.g.keys()].filter(i => L.g[i]) : null;
  const ok = (x, z) => (level ? freeOn(level, x, z) : reachable(x, z));
  for (let tries = 0; tries < (level ? 200 : 600); tries++) {
    let x, z;
    if (L) { const i = cells[Math.floor(Math.random() * cells.length)]; x = L.x0 + (i % L.nx + .5) * CELL; z = L.z0 + (Math.floor(i / L.nx) + .5) * CELL; }
    else { x = Math.random() * NX * CELL; z = Math.random() * NZ * CELL; }
    if (![[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]].every(([a, b]) => ok(x + a, z + b))) continue;
    if (Object.values(kids).some(k => Math.hypot(k.pos.x - x, k.pos.z - z) < 6)) continue;
    if (monsters.some(m => Math.hypot(m.floor.x - x, m.floor.z - z) < 5)) continue;
    if (RIDES.some(r => ((r.from.level ?? null) === level && Math.hypot(r.from.x - x, r.from.z - z) < 2) || ((r.to.level ?? null) === level && Math.hypot(r.to.x - x, r.to.z - z) < 2))) continue;
    if (solid.some(s => s.min.y < y + MONSTER_H && s.max.y > y + .1 && !CLEAR.test(s.n) && !(L?.over && L.over.test(s.n)) && x > s.min.x - .45 && x < s.max.x + .45 && z > s.min.z - .45 && z < s.max.z + .45)) continue;
    if (hidden(new THREE.Vector3(x, y, z))) continue;
    return [x, z];
  }
  return null;
}
function spawn(id, at, level = null) {
  const spot = at || freeSpot(level);
  if (!spot) return null;
  const m = makeMonster(id, spot[0], spot[1], level);
  monsters.push(m); byId.set(id, m);
  return m;
}
function savePresent() {
  S.present = monsters.map(m => ({ id: m.id, x: +m.floor.x.toFixed(2), z: +m.floor.z.toFixed(2), level: m.level }));
  save();
}
// Brings the house back up to AT_ONCE monsters, drawn at random from those not found yet and not already out.
function fill() {
  const out = new Set(monsters.map(m => m.id));
  const left = ALL_IDS.filter(id => !S.visited.includes(id) && !out.has(id));
  while (monsters.length < AT_ONCE && left.length) {
    const id = left.splice(Math.floor(Math.random() * left.length), 1)[0];
    // Now and then (while fewer than MAX_HIGH are up) a high place, picked by how much room it has to stand on.
    const high = monsters.filter(m => m.level).length;
    let level = null;
    if (high < MAX_HIGH && Math.random() < .35) {
      // Spread out: no more than two on one high place, and the big ones (the wardrobe's top) only a little likelier.
      const room = [...levels.values()].map(L => [L.id, Math.sqrt(L.g.reduce((a, b) => a + b, 0))]).filter(([id, n]) => n > 8 && monsters.filter(m => m.level === id).length < 2);
      let r = Math.random() * room.reduce((a, [, n]) => a + n, 0);
      for (const [lid, n] of room) if ((r -= n) <= 0) { level = lid; break; }
    }
    if (!(level && spawn(id, null, level)) && !spawn(id)) break;
  }
  savePresent();
}
function removeMonster(m) {
  m.voice.onended = null;
  for (const v of new Set(Object.values(m.voices))) v.pause();
  scene.remove(m.root); scene.remove(m.ring);
  monsters.splice(monsters.indexOf(m), 1); byId.delete(m.id);
}

// How much of a monster standing at p is inside furniture (a pot's leaves, the bunk bed, the cubbies), from 0 to 1.
// One more than a quarter in is hidden at home: like a monster up high, it jumps out to meet its visitor.
function hidden(p) {
  let n = 0, inn = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++, n++) {
    const q = new THREE.Vector3(p.x + (i - 1) * .27, p.y + .25 + j * .27, p.z + (k - 1) * .27);
    if (solid.some(s => !/Window|glass/i.test(s.n) && contains(s, q, 0))) inn++;
  }
  return inn / n > .25;
}
// The AR model is loaded when a brother comes near its home, so a phone never holds all of them at once.
function loadModel(m) {
  m.loading = true;
  // The light copies in media/ar/lod (made from the AR models, same rig and moves): a room can hold several at once.
  gltf.load(`media/ar/lod/${m.nn}.glb`, g => {
    const model = g.scene, box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    const s = MONSTER_H / size.y;
    model.scale.setScalar(s);
    model.position.set(-(box.min.x + size.x / 2) * s, -box.min.y * s, -(box.min.z + size.z / 2) * s);
    model.traverse(o => { if (o.isMesh) o.userData.monster = m.id; });
    // Its shaders are built off to the side first: building them in the frame it appears would make a hitch.
    const ready = renderer.compileAsync ? renderer.compileAsync(model, camera, scene).catch(() => {}) : Promise.resolve();
    ready.then(() => {
      m.root.remove(m.sticker);
      m.root.add(model);
      m.model = model;
      m.actor = createActor({ THREE, root: m.root, model, clips: g.animations, voice: m.voice, analyser: m.voice.analyser,
        cues: AR_CUES[m.nn] || [], acts: AR_ACTS[m.nn] || [], height: MONSTER_H });
    });
  }, undefined, () => { m.loading = false; });
}

// The monsters that were out when the page was left come back to the same spots; the rest are drawn afresh.
for (const p of S.present || []) {
  const level = p.level && levels.has(p.level) ? p.level : null;
  if (ALL_IDS.includes(p.id) && !S.visited.includes(p.id) && !byId.has(p.id) && (level ? freeOn(level, p.x, p.z) : reachable(p.x, p.z))) spawn(p.id, [p.x, p.z], level);
}
fill();

/* ---------------- visits: walk into the circle, the monster comes and introduces itself ---------------- */
let show = null;   // { m, kid, step, t }
function startVisit(m, kid) {
  if (show) return;
  // A monster that comes down lands in front of its visitor, never on him: a step and a half from him, towards the
  // circle (or straight ahead if he is standing in the middle of it), on free floor.
  const dir = new THREE.Vector3(m.floor.x - kid.pos.x, 0, m.floor.z - kid.pos.z);
  if (dir.length() < .4) dir.set(-Math.sin(kid.heading), 0, -Math.cos(kid.heading));
  dir.normalize();
  const lv = kid.level ?? null, spot = kid.pos.clone().addScaledVector(dir, 1.7).setY(levelY(lv));
  m.land = (lv ? freeOn(lv, spot.x, spot.z) : reachable(spot.x, spot.z)) ? spot : m.floor.clone();
  show = { m, kid, step: m.high ? "down" : "talk", t: 0, from: m.root.position.clone() };
  for (const k of Object.values(kids)) k.path = [];
  if (!m.high) beginTalk();
  sfx("tap");
}
function beginTalk() {
  const { m } = show;
  show.step = "talk";
  $("#bubble").textContent = nameOf(m.id);
  $("#bubble").hidden = false;
  const v = m.voices[show.kid.name] || m.voices.nur;
  if (m.voice !== v) {
    m.voice = v;
    m.actor?.setVoice(v, null, AR_CUES[v === m.voices.nur ? m.nn : `${m.nn}-emil`] || []);
  }
  m.actor?.setAnalyser(analyse(m.voice));
  music.volume = .05;
  m.voice.currentTime = 0;
  m.voice.play().catch(() => endTalk());
  m.voice.onended = endTalk;
  if (!m.voice.src || m.voice.src === location.href) setTimeout(endTalk, 1500);
}
let raceBtnTimer = 0;
function endTalk() {
  if (!show || show.step !== "talk") return;
  const { m } = show;
  m.voice.onended = null;
  music.volume = .22;
  $("#bubble").hidden = true;
  if (!S.visited.includes(m.id)) {
    S.visited.push(m.id); save(); updateCount();
    $(".counter").classList.remove("bump"); void $(".counter").offsetWidth; $(".counter").classList.add("bump");
    $("#toast").hidden = false; setTimeout(() => { $("#toast").hidden = true; }, 2200);
    sfx("sparkle");
  }
  m.cool = true;
  // Gizron lives in the vegetable drawer, where his race starts: after he has talked, a button leads to it for a while.
  if (m.id === 15) { $("#raceBtn").hidden = false; clearTimeout(raceBtnTimer); raceBtnTimer = setTimeout(() => { $("#raceBtn").hidden = true; }, 10000); }
  // Found: it waves goodbye (a little hop as it shrinks away) and another monster comes in somewhere else.
  show.step = S.visited.includes(m.id) ? "leave" : (m.high ? "up" : "done");
  show.t = 0;
}
function runVisit(dt) {
  const { m } = show;
  show.t += dt;
  // A monster from up high (or hidden in furniture) hops out to its visitor in an arc, and back home when it has finished.
  const arc = (a, b, p) => { const v = a.clone().lerp(b, p); v.y += Math.sin(p * Math.PI) * 1.5; return v; };
  if (show.step === "down") {
    const p = Math.min(1, show.t / .9);
    m.root.position.copy(arc(show.from, m.land, p));
    if (p >= 1) beginTalk();
  } else if (show.step === "up") {
    const p = Math.min(1, show.t / .9);
    m.root.position.copy(arc(m.land, m.home, p));
    if (p >= 1) show = null;
  } else if (show.step === "leave") {
    const p = Math.min(1, show.t / .7);
    m.root.scale.setScalar(Math.max(.001, 1 - p * p));
    m.root.position.y = m.home.y + Math.sin(p * Math.PI) * .8;
    m.ring.visible = false;
    if (p >= 1) {
      show = null;
      removeMonster(m);
      fill();
      if (!monsters.length) allFound();
    }
  } else if (show.step === "done") show = null;
}
function allFound() {
  $("#toast").textContent = "מצאתם את כל המפלצות!";
  $("#toast").hidden = false;
  setTimeout(() => { $("#toast").hidden = true; $("#toast").textContent = "נוספה מדבקה לספר!"; }, 4000);
  sfx("fanfare");
}
// Tapping a monster already met: it waves (a hop) and shows its name, without talking.
function greet(m) {
  m.actor?.play("hop");
  m.nextMove = clock.elapsedTime + simTime + 4;
  sfx("pop");
}
// A new game: the album is emptied and a fresh draw of monsters hides around the house.
$("#restartBtn").addEventListener("click", () => {
  if (show || !confirm("להתחיל משחק חדש? האוסף יתאפס, והמפלצות יתחבאו מחדש בבית.")) return;
  S.visited = [];
  for (const m of [...monsters]) removeMonster(m);
  fill(); updateCount();
  sfx("sparkle");
});
function updateCount() { $("#count").textContent = `${S.visited.length} / ${ALL_IDS.length}`; }

/* ---------------- camera ---------------- */
// Walking: low behind the brother (under the giant tables), looking far ahead into the house.
const WALK = { back: 4.2, up: 1.9, ahead: 6, aim: 1.2 };
// A visit: in close, just over his shoulder, the monster in front of him. It is his moment with it.
const MEET_CAM = { back: 2.6, up: 1.4, ahead: 0, aim: 1, side: .6 };
let theta = .5, radius = WALK.back, camUp = WALK.up, ahead = WALK.ahead, aim = WALK.aim;
const look = new THREE.Vector3(START.nur[0], 0, START.nur[1]);   // the point on the floor the camera follows
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

/* ---------------- choosing who plays ---------------- */
function setMode(next) {
  mode = next; S.mode = next; save();
  const solo = next === "nur" || next === "emil";
  for (const k of Object.values(kids)) { k.path = []; k.trail.length = 0; }
  if (!kids.nur.placed) {
    for (const k of Object.values(kids)) {
      const c = nearestFree(...cellOf(START[k.name][0], START[k.name][1]));
      k.pos.set((c[0] + .5) * CELL, 0, (c[1] + .5) * CELL); k.placed = true; k.level = null;
    }
  }
  hero = solo ? kids[next] : kids[hero?.name || "nur"];
  kids.nur.on = !solo || next === "nur";
  kids.emil.on = !solo || next === "emil";
  for (const k of Object.values(kids)) { k.goal = null; k.queued = null; }
  if (!other(hero).on) { other(hero).pos.copy(hero.pos); other(hero).heading = hero.heading; other(hero).level = hero.level; other(hero).ride = null; }
  theta = hero.heading;
  $("#swapBtn").hidden = next === "two";
  $("#swapImg").src = `kids/assets/avatars/${other(hero).name}_stand.webp`;
  $("#keys").hidden = next !== "two";
  $("#keys").innerHTML = `<span>נור: <bdi dir="ltr">← ↑ → ↓</bdi></span><span>אמיל: <bdi dir="ltr">W A S D</bdi></span>`;
}
function openPick() {
  for (const b of document.querySelectorAll(".hero")) b.classList.toggle("last", b.dataset.mode === S.mode);
  $("#pick").hidden = false;
  (document.querySelector(".hero.last") || document.querySelector(".hero")).focus();
}
for (const b of document.querySelectorAll(".hero")) b.addEventListener("click", () => { setMode(b.dataset.mode); $("#pick").hidden = true; sfx("sparkle"); });
$("#whoBtn").addEventListener("click", () => { sfx("tap"); openPick(); });
$("#swapBtn").addEventListener("click", () => {
  const next = other(hero);
  if (mode === "nur" || mode === "emil") {
    // One brother at a time: the other takes his place.
    if (hero.ride) return;
    next.pos.copy(hero.pos); next.facing = hero.facing; next.heading = hero.heading; next.level = hero.level;
    setMode(next.name);
  } else {
    // Together: the follower leads now.
    hero = next; $("#swapImg").src = `kids/assets/avatars/${other(hero).name}_stand.webp`;
    for (const k of Object.values(kids)) { k.path = []; k.trail.length = 0; }
  }
  sfx("bloop");
});

/* ---------------- input ---------------- */
const raycaster = new THREE.Raycaster(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let pendingVisit = null;
function tap(clientX, clientY) {
  if (!mode || !$("#pick").hidden) return;
  const r = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1), camera);
  // In two players, touching a brother picks who the next taps move.
  if (mode === "two") {
    const hitKid = raycaster.intersectObjects([kids.nur.sprite, kids.emil.sprite])[0];
    if (hitKid) { hero = kids[hitKid.object.userData.kid]; sfx("bloop"); return; }
  }
  const targets = [];
  for (const m of monsters) { targets.push(m.ring); m.root.traverse(o => { if (o.isMesh || o.isSprite) targets.push(o); }); }
  const hit = raycaster.intersectObjects(targets, false)[0];
  let id = null;
  for (let o = hit?.object; o && id == null; o = o.parent) id = o.userData?.monster ?? null;
  if (hero.ride) return;
  if (id != null) {
    const m = byId.get(id);
    pendingVisit = null;
    goTo(hero, m.level ?? null, m.floor.x, m.floor.z, m);
    sfx("tap");
    return;
  }
  // A ride's circle or arrow: walk to it (by other rides if it is on another level), and it starts.
  const rideHit = raycaster.intersectObjects(park.marks, false)[0];
  if (rideHit) {
    const r = RIDES.find(r => r.id === rideHit.object.userData.ride);
    pendingVisit = null; goTo(hero, r.from.level ?? null, r.from.x, r.from.z);
    sfx("tap");
    return;
  }
  // A high place or the floor, whichever the tap meets first.
  const p = new THREE.Vector3();
  const onFloor = raycaster.ray.intersectPlane(floorPlane, p) ? raycaster.ray.origin.distanceTo(p) : Infinity;
  const lid = raycaster.intersectObjects(park.picks, false)[0];
  pendingVisit = null;
  if (lid && lid.distance < onFloor) goTo(hero, lid.object.userData.level, lid.point.x, lid.point.z);
  else if (onFloor < Infinity) goTo(hero, null, p.x, p.z);
}
// Sending a brother somewhere, maybe on another level: he walks to the next ride on the way, it carries him, and so
// on until he is on the right level; then he walks to the spot (and visits the monster there, if there is one).
function goTo(k, level, x, z, visit) {
  if (pendingVisit?.kid === k) pendingVisit = null;
  k.goal = { level: level ?? null, x, z, visit };
  route(k);
}
function route(k) {
  const g = k.goal;
  if (!g || k.ride) return;
  if ((k.level ?? null) === g.level) {
    k.path = pathOn(k.level, k.pos.x, k.pos.z, g.x, g.z);
    if (g.visit) pendingVisit = { m: g.visit, kid: k };
    k.goal = null;
    return;
  }
  const r = nextRide(k.level, g.level);
  if (!r) { k.goal = null; return; }
  k.goal.ride = r;
  k.path = pathOn(k.level, k.pos.x, k.pos.z, r.from.x, r.from.z);
  if (!k.path.length && Math.hypot(k.pos.x - r.from.x, k.pos.z - r.from.z) > 1) k.goal = null;   // no way there
}
// Riding: the brother is carried; in Together, his brother takes the same ride half a second behind him.
function beginRide(k, r) {
  startRide(THREE, k, r);
  k.rideFree = false;
  rideSound(r.kind, muted);
  if (mode === "together" && k === hero) { other(k).queued = { r, at: simTime + clock.elapsedTime + .5 }; other(k).path = []; }
  hero.trail.length = 0;
}
// Getting off the coaster at this stop (in Together, his brother gets off there too).
$("#offBtn").addEventListener("click", () => {
  for (const k of Object.values(kids)) {
    const R = k.ride;
    if (!R || R.r.kind !== "coaster" || !(mode === "two" || k === hero || mode === "together")) continue;
    const here = COASTER_STOP(k);
    if (here) R.exit = here;
  }
  sfx("tap");
});
// The stop a rider is waiting at, or, for his brother just behind in Together, the one the hero is waiting at.
function COASTER_STOP(k) {
  if (k.ride.phase === "stop") return k.ride.at.id;
  const h = hero?.ride;
  return mode === "together" && h?.phase === "stop" ? h.at.id : null;
}
// No camera control: a short press without moving is a tap (walk there, or visit the monster touched).
let downAt = null;
canvas.addEventListener("pointerdown", e => { downAt = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
canvas.addEventListener("pointerup", e => {
  if (downAt && downAt.id === e.pointerId && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 12) tap(e.clientX, e.clientY);
  downAt = null;
});
canvas.addEventListener("pointercancel", () => { downAt = null; });
const keys = {};
const ARROWS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r" }, WASD = { KeyW: "u", KeyS: "d", KeyA: "l", KeyD: "r" };
addEventListener("keydown", e => { if (ARROWS[e.code] || WASD[e.code]) { keys[e.code] = true; e.preventDefault(); } });
addEventListener("keyup", e => { keys[e.code] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
// Which keys drive which brother: everyone's keys move the one brother, except in two players.
// Like steering a toy car: up walks forward, down walks back, the side keys turn him.
function keyDir(k) {
  const map = mode === "two" ? (k.name === "nur" ? ARROWS : WASD) : { ...ARROWS, ...WASD };
  const d = { u: 0, d: 0, l: 0, r: 0 };
  for (const [code, dir] of Object.entries(map)) if (keys[code]) d[dir] = 1;
  return [d.r - d.l, d.u - d.d];
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
let frames = 0, lastRoomCheck = 0, simTime = 0;
function animate() {
  requestAnimationFrame(animate);
  tick(Math.min(clock.getDelta(), .05), clock.elapsedTime);
}
function tick(dt, now) {
  const camRight = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
  const fwd = new THREE.Vector3(-Math.sin(theta), 0, -Math.cos(theta));
  const players = mode ? Object.values(kids).filter(k => k.on) : [];

  for (const k of players) {
    const controlled = mode === "two" || k === hero;
    k.moving = false;
    if (k.ride) {
      k.moving = true; k.movedAt = now;
      if (stepRide(THREE, k, dt, levelY)) { if (k.goal) route(k); }
      continue;
    }
    if (k.queued && now >= k.queued.at) { const q = k.queued; k.queued = null; beginRide(k, q.r); continue; }
    // A trip that was interrupted (a monster stepped in to say hello) carries on afterwards.
    if (k.goal && !k.path.length && !show && !(k.goal.ride && Math.hypot(k.pos.x - k.goal.ride.from.x, k.pos.z - k.goal.ride.from.z) < .9)) route(k);
    if (!controlled) continue;
    const [turn, go] = keyDir(k);
    k.keyed = !!(turn || go);
    if (turn || go) {
      k.path = []; k.goal = null; if (k === hero) pendingVisit = null;
      k.heading -= turn * TURN * dt;
      if (turn) k.facing = turn > 0 ? 1 : -1;
      if (go) {
        const step = (go > 0 ? SPEED : SPEED * .6) * dt * go;
        const vx = -Math.sin(k.heading) * step, vz = -Math.cos(k.heading) * step;
        if (open(k, k.pos.x + vx, k.pos.z)) k.pos.x += vx;
        if (open(k, k.pos.x, k.pos.z + vz)) k.pos.z += vz;
        k.moving = true;
      }
      k.movedAt = now;
    } else if (k.path.length) {
      k.moving = true; k.movedAt = now;
      if (stepKid(k, k.path[0], dt, SPEED, camRight)) k.path.shift();
    }
  }
  // Rides start when a brother steps into a ride's circle on his level: walking there with the keys, arriving
  // where he was sent, or on his way to a ride his trip needs (not just passing through on the way somewhere else).
  // After a ride, a circle he lands in waits until he has stepped out of it.
  for (const k of players) {
    if (k.ride || k.queued || (mode === "together" && k !== hero)) continue;
    // Several rides can share a circle (the coaster's stations): the one his trip needs, else the usual one.
    let inRing = null;
    for (const r of RIDES) if ((r.from.level ?? null) === (k.level ?? null) && Math.hypot(k.pos.x - r.from.x, k.pos.z - r.from.z) < .9) {
      if (!inRing || r === k.goal?.ride || (r.default && inRing !== k.goal?.ride)) inRing = r;
    }
    if (!inRing) { k.rideFree = true; continue; }
    const meant = k.goal?.ride === inRing || (!k.goal && (k.keyed || !k.path.length));
    if (k.rideFree && meant && !(show && show.kid === k)) beginRide(k, inRing);
  }
  // At a coaster stop: the big "get off here" button, for whoever can press it.
  const stopped = players.find(k => (mode === "two" || k === hero) && k.ride?.phase === "stop" && k.ride.at.id !== k.ride.exit);
  $("#offBtn").hidden = !stopped;
  // Together: the other brother follows a little behind, along the same footsteps.
  if (mode === "together" && !hero.ride && !other(hero).ride && !other(hero).queued) {
    const b = other(hero), tr = hero.trail;
    const last = tr[tr.length - 1];
    if (!last || last.distanceTo(new THREE.Vector2(hero.pos.x, hero.pos.z)) > .1) tr.push(new THREE.Vector2(hero.pos.x, hero.pos.z));
    if (tr.length > 400) tr.splice(0, tr.length - 400);
    const behind = tr[Math.max(0, tr.length - 12)];
    b.moving = false;
    if (behind && Math.hypot(behind.x - b.pos.x, behind.y - b.pos.z) > .12 && Math.hypot(hero.pos.x - b.pos.x, hero.pos.z - b.pos.z) > .9) {
      b.moving = true; stepKid(b, behind, dt, SPEED * 1.15, camRight);
    }
  }
  for (const k of Object.values(kids)) drawKid(k, dt);
  park.follow(Object.values(kids));

  // Visits: a brother in a monster's circle (or arriving where he was sent) starts it.
  if (players.length && !show) {
    for (const m of monsters) {
      // A monster met before does not introduce itself again: it just stands at home and moves a little.
      if (m.cool || S.visited.includes(m.id)) continue;
      const k = players.find(k => (mode === "two" || k === hero) && !k.ride && (k.level ?? null) === (m.level ?? null) && Math.hypot(k.pos.x - m.floor.x, k.pos.z - m.floor.z) < MEET);
      if (k) { pendingVisit = null; startVisit(m, k); break; }
    }
    if (pendingVisit && !pendingVisit.kid.path.length && !show && (pendingVisit.kid.level ?? null) === (pendingVisit.m.level ?? null)) {
      const { m, kid } = pendingVisit; pendingVisit = null;
      if (S.visited.includes(m.id)) greet(m); else { m.cool = false; startVisit(m, kid); }
    }
  }
  if (show) runVisit(dt);
  park.update(now);
  // A monster is ready to introduce itself again once every brother has left its room.
  if (now - lastRoomCheck > .5) {
    lastRoomCheck = now;
    const rooms = new Set(players.map(k => roomAt(k.pos.x, k.pos.z)));
    for (const m of monsters) {
      if (m.cool && !rooms.has(m.room) && show?.m !== m) m.cool = false;
      // Load the 3D model of AR monsters a brother is getting near.
      if (m.ar && !m.model && !m.loading && players.some(k => Math.hypot(k.pos.x - m.home.x, k.pos.z - m.home.z) < 24)) loadModel(m);
    }
  }

  // Monsters breathe and act; the one on show turns to its visitor, the others look towards a brother nearby.
  for (const m of monsters) {
    // A monster that has just come in grows into place with a little bounce.
    if (m.grow < 1) {
      m.grow = Math.min(1, m.grow + dt * 2.2);
      const g = m.grow, c = 1.7;
      m.root.scale.setScalar(Math.max(.001, 1 + (c + 1) * (g - 1) ** 3 + c * (g - 1) ** 2));
    }
    const seen = S.visited.includes(m.id);
    m.ring.visible = !seen;
    if (m.ring.visible) m.ring.material.opacity = .45 + Math.sin(now * 3 + m.phase) * .35;
    const near = players.length && players.some(k => Math.hypot(k.pos.x - m.root.position.x, k.pos.z - m.root.position.z) < 28);
    if (!near && show?.m !== m) continue;
    // A monster already met, with a brother close by: a little hop, wiggle or turn every few seconds.
    if (seen && m.actor && show?.m !== m && now > (m.nextMove || 0) && players.some(k => Math.hypot(k.pos.x - m.home.x, k.pos.z - m.home.z) < 10)) {
      m.actor.play(["hop", "shake", "spin"][Math.floor(Math.random() * 3)]);
      m.nextMove = now + 4 + Math.random() * 3;
    }
    // A hint from the coaster: a monster not found yet waves (hops) as the train goes by.
    if (!seen && m.actor && show?.m !== m && now > (m.nextWave || 0) && players.some(k => k.ride?.r.kind === "coaster" && k.ride.phase === "run" && Math.hypot(k.pos.x - m.root.position.x, k.pos.z - m.root.position.z) < 8)) {
      m.actor.play("hop"); m.nextWave = now + 1.6;
    }
    m.actor?.update(dt);
    if (m.model) {
      const k = show?.m === m ? show.kid : players.reduce((a, b) => (a && a.pos.distanceTo(m.root.position) < b.pos.distanceTo(m.root.position) ? a : b), null);
      if (k) {
        const want = Math.atan2(k.pos.x - m.root.position.x, k.pos.z - m.root.position.z);
        let d = want - m.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        m.root.rotation.y += d * Math.min(1, dt * 3);
      }
    }
  }

  // Camera: fixed behind and above the brother, turning with him; nobody steers it. With two players it stays
  // behind both, turned like whoever moved last, as long as they are not too far apart.
  const lead = mode === "two" ? (kids.nur.movedAt >= kids.emil.movedAt ? kids.nur : kids.emil) : hero;
  let focus = lead ? lead.pos.clone() : look.clone();
  let span = 0;
  if (mode === "two") {
    span = kids.nur.pos.distanceTo(kids.emil.pos);
    if (span < 16) focus = kids.nur.pos.clone().add(kids.emil.pos).multiplyScalar(.5);
  }
  let want = { ...WALK, back: mode === "two" && span < 16 ? Math.max(WALK.back, 3 + span * .8) : WALK.back };
  let wantTheta = lead ? lead.heading : theta;
  const close = show && (show.step === "down" || show.step === "talk");
  // On a ride the camera watches from the ride's own side, a little further out.
  if (lead?.ride && !close) {
    const c = lead.ride.r.cam;
    // On the coaster: in the car with him, just behind and over his shoulder, looking down the track.
    if (c === "follow") { wantTheta = lead.heading; want = { back: 3.6, up: 2.0, ahead: 4, aim: .9 }; }
    else { wantTheta = c.theta; want = { back: c.back, up: c.up, ahead: 0, aim: .9 }; }
  }
  if (close) {
    // Behind the visitor and a little to the side, both of them in the picture.
    const kid = show.kid.pos, m = show.m.land && show.m.high ? show.m.land : show.m.root.position;
    const gap = Math.hypot(m.x - kid.x, m.z - kid.z);
    focus = kid.clone().lerp(m.clone().setY(0), .5);
    wantTheta = Math.atan2(kid.x - m.x, kid.z - m.z) + MEET_CAM.side;
    want = { ...MEET_CAM, back: MEET_CAM.back + gap * .5 };
  }
  const ease = 1 - Math.exp(-dt * (close ? 2.5 : lead?.ride?.r.kind === "coaster" ? 8 : 4));
  theta += angleTo(theta, wantTheta) * ease;
  focus.y = lead && !close ? lead.pos.y : (show ? show.kid.pos.y : 0);
  look.lerp(focus, ease);
  radius += (want.back - radius) * ease; camUp += (want.up - camUp) * ease;
  ahead += (want.ahead - ahead) * ease; aim += (want.aim - aim) * ease;
  const sx = Math.sin(theta), sz = Math.cos(theta);
  camera.position.set(look.x + radius * sx, look.y + camUp, look.z + radius * sz);
  camera.lookAt(look.x - ahead * sx, look.y + aim, look.z - ahead * sz);
  cutaway(players, now);
  // The shadow box moves in whole texels, so shadows do not crawl as the camera glides.
  const tx = Math.round(look.x / TEXEL) * TEXEL, tz = Math.round(look.z / TEXEL) * TEXEL;
  sun.position.set(tx - 24, 60, tz + 20); sun.target.position.set(tx, 0, tz);

  renderer.render(scene, camera);
  placeBubble();
  placeArrow(span);
  if (frames++ === 2) $("#load").remove();
}

// Like a doll's house: any wall or piece of furniture between the camera and a brother (or the monster on show) is
// lifted out while it is in the way, and put back a moment after it no longer is.
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function hits(a, b, box) {
  // Does the segment a-b pass through the box? (slab test)
  let t0 = 0, t1 = 1;
  for (const k of ["x", "y", "z"]) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < box.min[k] || a[k] > box.max[k]) return false; continue; }
    let u = (box.min[k] - a[k]) / d, v = (box.max[k] - a[k]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return false;
  }
  return true;
}
function cutaway(players, now) {
  // A brother is looked at from his feet to his head, so a chair leg in front of the low camera goes too.
  const targets = players.flatMap(k => [.25, .8, 1.25].map(h => k.pos.clone().setY(k.pos.y + h)));
  // The monster on show: walls in the way are lifted while it jumps down, furniture too once it stands talking,
  // but never the table it jumps off or the cupboard it lives on.
  const star = show && show.m.root.position.clone().setY(show.m.root.position.y + MONSTER_H * .6);
  const homeOf = show && [show.m.home.clone().setY(show.m.home.y + .3), show.m.home.clone().setY(show.m.home.y - .2)];
  const talking = show?.step === "talk";
  const changed = new Set();
  // Never what a brother up high stands on (or is about to land on): the table, the bed under him.
  const aloft = players.filter(k => k.pos.y > .2);
  for (const s of solid) {
    if (!s.wall && aloft.some(k => s.max.y <= k.pos.y + .1 && k.pos.x > s.min.x - .3 && k.pos.x < s.max.x + .3 && k.pos.z > s.min.z - .3 && k.pos.z < s.max.z + .3)) {
      if (s.hidden) { s.hidden = false; s.mesh.setMatrixAt(s.i, s.matrix); changed.add(s.mesh); }
      continue;
    }
    const forStar = star && (s.wall || talking && !homeOf.some(h => contains(s, h, 0))) && !contains(s, star, 0);
    const inWay = targets.some(t => hits(camera.position, t, s)) || (forStar && hits(camera.position, star, s));
    if (inWay) s.clearAt = now;
    const hide = inWay || now - s.clearAt < .35;
    if (hide !== s.hidden) {
      s.hidden = hide;
      s.mesh.setMatrixAt(s.i, hide ? ZERO : s.matrix);
      changed.add(s.mesh);
    }
  }
  for (const m of changed) m.instanceMatrix.needsUpdate = true;
}

// The name bubble floats over the monster on show.
function placeBubble() {
  if (!show || $("#bubble").hidden) return;
  const p = show.m.root.position.clone(); p.y += MONSTER_H + .35;
  p.project(camera);
  const r = canvas.getBoundingClientRect();
  Object.assign($("#bubble").style, { left: `${(p.x + 1) / 2 * r.width}px`, top: `${(1 - p.y) / 2 * r.height}px` });
}
// Two players far apart: the camera follows the one who moved last, and an arrow on the edge points to the other.
function placeArrow(span) {
  const el = $("#arrow");
  if (mode !== "two" || span < 16) { el.hidden = true; return; }
  const away = kids.nur.movedAt >= kids.emil.movedAt ? kids.emil : kids.nur;
  const p = away.pos.clone().setY(1).project(camera);
  const r = canvas.getBoundingClientRect();
  let x = p.x, y = p.y;
  if (p.z > 1) { x = -x; y = -y; }
  const k = Math.max(Math.abs(x), Math.abs(y), 1e-6), edge = .85 / k;
  const sx = (x * Math.min(1, edge) + 1) / 2 * r.width, sy = (1 - y * Math.min(1, edge)) / 2 * r.height;
  el.hidden = false;
  el.style.left = `${sx}px`; el.style.top = `${sy}px`;
  $("#arrowImg").src = `kids/assets/avatars/${away.name}_stand.webp`;
  el.querySelector("span").style.transform = `rotate(${Math.atan2(-y, x)}rad)`;
}

updateCount();
openPick();
animate();
// A test hook: the page state, for checks in a hidden browser.
// step(seconds) runs frames by hand at 30 fps, for a tab that is not on screen (it gets no animation frames).
window.__visit = {
  // Which monster circles cannot be reached from where Nur starts (should be none).
  unreachable() {
    const seen = new Uint8Array(NX * NZ), s0 = nearestFree(...cellOf(START.nur[0], START.nur[1])), q = [s0[0] + s0[1] * NX];
    seen[q[0]] = 1;
    while (q.length) { const i = q.pop(), x = i % NX, z = (i - x) / NX; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz, j = nx + nz * NX; if (nx >= 0 && nz >= 0 && nx < NX && nz < NZ && walk[j] && !seen[j]) { seen[j] = 1; q.push(j); } } }
    return monsters.filter(m => { if (m.level) return !freeOn(m.level, m.floor.x, m.floor.z); const [x, z] = cellOf(m.floor.x, m.floor.z); return !seen[x + z * NX]; }).map(m => m.nn);
  },
  kids, monsters, get mode() { return mode; }, get show() { return show; }, setMode, startVisit, findPath, camera, solid, reachable, free, levels, freeOn, pathOn, nextRide, goTo, RIDES,
  step(seconds) { for (let i = 0; i < seconds * 30; i++) { simTime += 1 / 30; tick(1 / 30, clock.elapsedTime + simTime); } },
};
