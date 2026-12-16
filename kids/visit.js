"use strict";

/* "Emil and Nur visit monsters": the brothers walk around the 3D house and drop in on each monster at home.
   The house model, its colliders and the monster homes come from the parents' 3D viewer data. */

const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, "0");
const AUDIO_V = "?v=6", ASSET_V = "?v=2";
const KEY = "nur-kids.visit";
const S = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
S.visited ||= [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode keeps progress for this visit only */ } };

/* ---------------- sound ---------------- */
const voice = new Audio();
const sfx = name => { const a = new Audio(`kids/assets/sfx/${name}.mp3`); a.volume = .6; a.play().catch(() => {}); };
const music = new Audio("kids/assets/music/night.mp3");
music.loop = true; music.volume = .22;
addEventListener("pointerdown", () => { if (music.paused) music.play().catch(() => {}); }, { once: true });

/* ---------------- renderer and house ---------------- */
const stage = $("#stage"), canvas = $("#view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .98;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#f3e9d2");
const camera = new THREE.PerspectiveCamera(42, 1, .05, 200);
scene.add(new THREE.HemisphereLight(0xfff1dc, 0x6e5f4c, 2));
const sun = new THREE.DirectionalLight(0xffe2b0, 3);
sun.position.set(-8, 22, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 24, bottom: -16 });
sun.shadow.normalBias = .025;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: 0xc9d8b8, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.29; ground.receiveShadow = true; scene.add(ground);

// The same 16-pixel textures as the 3D viewer, without the upper walls so the camera can look in from above.
let seed = 23;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
function texture(hex, kind) {
  const c = document.createElement("canvas"); c.width = c.height = 16;
  const ctx = c.getContext("2d"), base = new THREE.Color(hex);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let k = 1 + (rand() - .5) * (kind === "wood" ? .2 : .105);
    if (kind === "wood" && y % 4 === 0) k -= .1;
    if (kind === "tile" && (x === 0 || y === 0)) k -= .09;
    ctx.fillStyle = "#" + base.clone().multiplyScalar(k).getHexString(THREE.SRGBColorSpace);
    ctx.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  return t;
}
{
  const geom = new THREE.BoxGeometry(1, 1, 1), mats = new Map(), batches = new Map(), dummy = new THREE.Object3D();
  for (const b of DATA.boxes) {
    if (b.g === "upper") continue;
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
    items.forEach((box, i) => { dummy.position.set(...box.p); dummy.scale.set(...box.s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

/* ---------------- where the brothers can walk ---------------- */
const within = (x, z) => (x > .18 && x < 11.82 && z > .18 && z < 12.7) || (x > 5.48 && x < 11.82 && z >= 12.7 && z < 16.22) || (x > 8.18 && x < 9.82 && z >= 16.22 && z < 17.72);
const free = (x, z) => within(x, z) && !DATA.colliders.some(c => x > c[0] - .16 && x < c[2] + .16 && z > c[1] - .16 && z < c[3] + .16);
const CELL = .2, NX = 60, NZ = 90;
const walk = new Uint8Array(NX * NZ);
for (let ix = 0; ix < NX; ix++) for (let iz = 0; iz < NZ; iz++) walk[ix + iz * NX] = free((ix + .5) * CELL, (iz + .5) * CELL) ? 1 : 0;
const cellOf = (x, z) => [Math.max(0, Math.min(NX - 1, Math.floor(x / CELL))), Math.max(0, Math.min(NZ - 1, Math.floor(z / CELL)))];
function nearestFree(ix, iz) {
  for (let r = 0; r < 25; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    const x = ix + dx, z = iz + dz;
    if (x >= 0 && z >= 0 && x < NX && z < NZ && walk[x + z * NX]) return [x, z];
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
  const clear = (a, b) => { const d = a.distanceTo(b), n = Math.ceil(d / .08); for (let k = 1; k < n; k++) { const t = k / n; if (!free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; } return true; };
  const out = [new THREE.Vector2(fx, fz)];
  let k = 0;
  while (k < pts.length - 1) {
    let j = pts.length - 1;
    while (j > k + 1 && !clear(out[out.length - 1], pts[j])) j--;
    out.push(pts[j]); k = j;
  }
  return out.slice(1);
}

/* ---------------- the brothers ---------------- */
const loader = new THREE.TextureLoader();
const tex = url => { const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace; return t; };
function makeKid(name, height, standAspect, walkAspect) {
  const frames = { stand: tex(`kids/assets/avatars/${name}_stand.webp`), walk: tex(`kids/assets/avatars/${name}_walk.webp`) };
  const mat = new THREE.SpriteMaterial({ map: frames.stand, transparent: true, alphaTest: .05 });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(.5, 0);
  sprite.renderOrder = 2;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.22, 24), new THREE.MeshBasicMaterial({ color: 0x3a2a1a, transparent: true, opacity: .25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  scene.add(sprite, shadow);
  return { name, height, aspects: { stand: standAspect, walk: walkAspect }, frames, mat, sprite, shadow, pos: new THREE.Vector3(), path: [], facing: 1, moving: false, t: 0 };
}
const kids = { nur: makeKid("nur", 1.05, 204 / 640, 290 / 640), emil: makeKid("emil", 1.38, 191 / 640, 282 / 640) };
let hero = null, buddy = null;
const trail = [];
function placeKids() {
  hero.pos.set(6.3, 0, 7.2);
  buddy.pos.set(6.9, 0, 7.5);
  trail.length = 0;
}
function drawKid(k, dt, camRight) {
  k.t += dt;
  const frame = k.moving && Math.floor(k.t / .2) % 2 === 0 ? "walk" : "stand";
  if (k.mat.map !== k.frames[frame]) { k.mat.map = k.frames[frame]; k.mat.needsUpdate = true; }
  const bob = k.moving ? Math.abs(Math.sin(k.t * 15)) * .05 : 0;
  // The walking picture faces right; turn it around when the step goes left on screen.
  const flip = frame === "walk" ? k.facing : 1;
  k.sprite.scale.set(k.height * k.aspects[frame] * flip, k.height, 1);
  k.sprite.position.set(k.pos.x, bob, k.pos.z);
  k.shadow.position.set(k.pos.x, .01, k.pos.z);
}
function stepKid(k, target, dt, speed, camRight) {
  const dx = target.x - k.pos.x, dz = target.y - k.pos.z, d = Math.hypot(dx, dz);
  if (d < .02) return true;
  const s = Math.min(d, speed * dt);
  k.pos.x += dx / d * s; k.pos.z += dz / d * s;
  const side = dx * camRight.x + dz * camRight.z;
  if (Math.abs(side) > .001) k.facing = side > 0 ? 1 : -1;
  return d <= s + .001;
}

/* ---------------- the monsters at home ---------------- */
const monsterSprites = [];
const nameOf = id => MONSTERS.find(m => m.id === +id)?.name || "";
for (const [id, [room, p]] of Object.entries(MONSTER_HOMES)) {
  const mat = new THREE.SpriteMaterial({ transparent: true, alphaTest: .05 });
  const sp = new THREE.Sprite(mat);
  sp.center.set(.5, 0);
  sp.userData = { id: +id, base: new THREE.Vector3(p[0], p[1] - .1, p[2]), phase: Math.random() * 6 };
  mat.map = loader.load(`kids/assets/m/${pad2(id)}/sticker.webp${ASSET_V}`, t => { sp.userData.aspect = t.image.width / t.image.height; });
  mat.map.colorSpace = THREE.SRGBColorSpace;
  scene.add(sp);
  monsterSprites.push(sp);
}
// Each monster gets a little sparkle ring until the brothers have visited it.
const ringGeo = new THREE.RingGeometry(.22, .3, 32);
for (const sp of monsterSprites) {
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(sp.userData.base.x, sp.userData.base.y + .02, sp.userData.base.z);
  sp.userData.ring = ring;
  scene.add(ring);
}

/* ---------------- camera ---------------- */
let theta = .5, phi = .92, radius = 8.5, radiusGoal = 8.5;
const look = new THREE.Vector3(6.3, 0, 7.2);
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

/* ---------------- input ---------------- */
const raycaster = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let pendingVisit = null;
function walkTo(x, z) {
  hero.path = findPath(hero.pos.x, hero.pos.z, x, z);
}
function tap(clientX, clientY) {
  if (!hero || !$("#card").hidden) return;
  const r = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(monsterSprites)[0];
  if (hit) {
    const b = hit.object.userData.base;
    pendingVisit = hit.object.userData.id;
    walkTo(b.x, b.z);
    sfx("tap");
    return;
  }
  const p = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(floor, p)) { pendingVisit = null; walkTo(p.x, p.z); }
}
const pointers = new Map();
let pinch = 0, dragged = false, downAt = null;
canvas.addEventListener("pointerdown", e => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) { dragged = false; downAt = { x: e.clientX, y: e.clientY }; }
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); dragged = true; }
});
canvas.addEventListener("pointermove", e => {
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) radiusGoal = Math.max(4, Math.min(16, radiusGoal * pinch / d));
    pinch = d;
    return;
  }
  if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) dragged = true;
  // Dragging turns the house around the brothers.
  if (dragged) { theta -= (e.clientX - prev.x) * .006; phi = Math.max(.45, Math.min(1.25, phi + (e.clientY - prev.y) * .004)); }
});
const release = e => {
  if (pointers.size === 1 && !dragged && e.type === "pointerup") tap(e.clientX, e.clientY);
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = 0;
};
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("wheel", e => { e.preventDefault(); radiusGoal = Math.max(4, Math.min(16, radiusGoal * Math.exp(e.deltaY * .001))); }, { passive: false });
const keys = {};
const KEYMAP = { ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d", ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r" };
addEventListener("keydown", e => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); } });
addEventListener("keyup", e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

/* ---------------- visiting ---------------- */
let near = null, cardId = null;
function updateCount() { $("#count").textContent = `${S.visited.length} / ${monsterSprites.length}`; }
function openCard(id) {
  cardId = id;
  const story = MONSTER_STORIES[id];
  $("#cardArt").src = story?.illustration || `kids/assets/m/${pad2(id)}/portrait.webp`;
  $("#cardArt").alt = story?.title || nameOf(id);
  $("#cardName").textContent = nameOf(id);
  $("#cardText").textContent = story?.text || "";
  $("#card").hidden = false;
  hero.path = [];
  if (!S.visited.includes(id)) {
    S.visited.push(id); save(); updateCount();
    $(".counter").classList.remove("bump"); void $(".counter").offsetWidth; $(".counter").classList.add("bump");
    sfx("sparkle");
  } else sfx("pop");
  playStory();
}
function playStory() {
  const story = MONSTER_STORIES[cardId];
  if (!story?.voice) return;
  voice.src = story.voice + AUDIO_V;
  music.volume = .06;
  voice.play().catch(() => {});
}
voice.addEventListener("ended", () => { music.volume = .22; });
$("#cardPlay").addEventListener("click", playStory);
$("#cardClose").addEventListener("click", () => { voice.pause(); music.volume = .22; $("#card").hidden = true; sfx("tap"); });

/* ---------------- choosing who walks ---------------- */
function choose(name) {
  hero = kids[name]; buddy = kids[name === "nur" ? "emil" : "nur"];
  S.hero = name; save();
  $("#swapImg").src = `kids/assets/avatars/${buddy.name}_stand.webp`;
  $("#swapBtn").hidden = false;
}
for (const b of document.querySelectorAll(".hero")) b.addEventListener("click", () => {
  choose(b.dataset.hero); placeKids(); $("#pick").hidden = true; sfx("sparkle");
});
$("#swapBtn").addEventListener("click", () => {
  const [p, q] = [hero.pos.clone(), buddy.pos.clone()];
  choose(buddy.name);
  hero.pos.copy(q); buddy.pos.copy(p); hero.path = []; trail.length = 0;
  sfx("bloop");
});
if (S.hero && kids[S.hero]) { choose(S.hero); placeKids(); $("#pick").hidden = true; }
updateCount();

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
let frames = 0;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05), now = clock.elapsedTime;
  const camRight = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
  if (hero) {
    // Arrow keys walk relative to the camera; a tap walks along the path.
    const fwd = new THREE.Vector3(-Math.sin(theta), 0, -Math.cos(theta));
    const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), kz = (keys.u ? 1 : 0) - (keys.d ? 1 : 0);
    hero.moving = false;
    if ((kx || kz) && $("#card").hidden) {
      hero.path = []; pendingVisit = null;
      const v = camRight.clone().multiplyScalar(kx).add(fwd.clone().multiplyScalar(kz)).normalize().multiplyScalar(2.2 * dt);
      if (free(hero.pos.x + v.x, hero.pos.z)) hero.pos.x += v.x;
      if (free(hero.pos.x, hero.pos.z + v.z)) hero.pos.z += v.z;
      const side = v.x * camRight.x + v.z * camRight.z;
      if (Math.abs(side) > .0005) hero.facing = side > 0 ? 1 : -1;
      hero.moving = true;
    } else if (hero.path.length) {
      hero.moving = true;
      if (stepKid(hero, hero.path[0], dt, 2.2, camRight)) hero.path.shift();
    }
    // The brother follows a little behind, along the same footsteps.
    const last = trail[trail.length - 1];
    if (!last || last.distanceTo(new THREE.Vector2(hero.pos.x, hero.pos.z)) > .08) trail.push(new THREE.Vector2(hero.pos.x, hero.pos.z));
    if (trail.length > 400) trail.splice(0, trail.length - 400);
    const behind = trail[Math.max(0, trail.length - 11)];
    buddy.moving = false;
    if (behind && Math.hypot(behind.x - buddy.pos.x, behind.y - buddy.pos.z) > .12 && Math.hypot(hero.pos.x - buddy.pos.x, hero.pos.z - buddy.pos.z) > .75) {
      buddy.moving = true;
      stepKid(buddy, behind, dt, 2.5, camRight);
    }
    drawKid(hero, dt, camRight); drawKid(buddy, dt, camRight);

    // Reaching a monster opens its visit card; walking away lets it greet again next time.
    let closest = null, best = Infinity;
    for (const sp of monsterSprites) {
      const b = sp.userData.base, d = Math.hypot(b.x - hero.pos.x, b.z - hero.pos.z);
      if (d < best) { best = d; closest = sp.userData.id; }
    }
    const reach = pendingVisit === closest ? 1.4 : 1.0;
    if (best < reach && near !== closest && $("#card").hidden && (pendingVisit === closest || !hero.path.length)) { near = closest; pendingVisit = null; openCard(closest); }
    if (best > 1.8) near = null;
    if (pendingVisit && !hero.path.length && near !== pendingVisit) { const id = pendingVisit; pendingVisit = null; near = id; openCard(id); }
    look.lerp(new THREE.Vector3(hero.pos.x, 0, hero.pos.z), 1 - Math.exp(-dt * 5));
  }
  for (const sp of monsterSprites) {
    const u = sp.userData, a = u.aspect || .6, h = .62;
    sp.scale.set(h * a, h, 1);
    sp.position.set(u.base.x, u.base.y + Math.max(0, Math.sin(now * 2.2 + u.phase)) * .06, u.base.z);
    const seen = S.visited.includes(u.id);
    u.ring.visible = !seen;
    if (!seen) u.ring.material.opacity = .45 + Math.sin(now * 3 + u.phase) * .35;
  }
  radius += (radiusGoal - radius) * (1 - Math.exp(-dt * 8));
  camera.position.set(look.x + radius * Math.sin(phi) * Math.sin(theta), radius * Math.cos(phi) + .6, look.z + radius * Math.sin(phi) * Math.cos(theta));
  camera.lookAt(look.x, .6, look.z);
  renderer.render(scene, camera);
  if (frames++ === 2) $("#load").remove();
}
animate();
