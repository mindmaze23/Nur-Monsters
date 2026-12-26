/* The home amusement park (docs/superpowers/specs/2026-12-26-home-amusement-park-design.md): high places a brother
   can walk on (platforms), and the rides that take him up to them and down again. Everything is in the giant
   house's own metres (kids/visit.js: the parents' model times GIANT). Adding a ride is a row in RIDES plus, if it is
   a new kind of thing, a builder in BUILD. The rides are drawn in code, bright and blocky like the house. */

// A platform is a flat top a brother walks on: one rectangle, a few (an L-shaped sofa), or the circle inside its
// rectangle (round). Things standing on it (the marker holder, a toaster) are found from the house's own boxes;
// flat ones (papers, pencils lying down) are walked over, and so is whatever `over` names (clothes on a bed).
export const PLATFORMS = [
  { id: "dining-table", y: 3.74, x0: 7.7, x1: 21.9, z0: 15.6, z1: 21.2 },
  { id: "bunk-top", y: 7.68, x0: 22.58, x1: 27.42, z0: 53.68, z1: 63.36 },
  // The sofa's seat and its chaise, one L.
  { id: "sofa", y: 2.9, rects: [[2.2, 7.24, 26.54, 44.86], [7.0, 13.0, 25.7, 30.3]] },
  { id: "desk", y: 3.6, x0: 33.4, x1: 41.8, z0: 30.8, z1: 33.7 },
  { id: "shelf-top", y: 6.0, x0: 42.16, x1: 45.04, z0: 30.16, z1: 31.36 },
  { id: "balcony-table", y: 3.59, x0: 28.0, x1: 33.6, z0: 2.12, z1: 7.72, round: true },
  { id: "counter", y: 4.1, x0: 44.0, x1: 48.0, z0: 11.0, z1: 25.4 },
  { id: "wardrobe", y: 11.0, x0: 13.3, x1: 21.5, z0: 32.4, z1: 50.8 },
  { id: "tub", y: 2.5, x0: 36.9, x1: 44.7, z0: 41.5, z1: 43.7 },
  { id: "bed", y: 3.2, x0: 37.8, x1: 46.6, z0: 56.6, z1: 64.2, over: /Bedroom clothing|Pillows/ },
];
for (const p of PLATFORMS) if (p.rects) {
  p.x0 = Math.min(...p.rects.map(r => r[0])); p.x1 = Math.max(...p.rects.map(r => r[1]));
  p.z0 = Math.min(...p.rects.map(r => r[2])); p.z1 = Math.max(...p.rects.map(r => r[3]));
}
// Is a point on a platform's top (not over its edge)?
export function onPlatform(p, x, z) {
  if (p.round) {
    const rx = (p.x1 - p.x0) / 2, rz = (p.z1 - p.z0) / 2;
    return ((x - p.x0 - rx) / rx) ** 2 + ((z - p.z0 - rz) / rz) ** 2 <= 1;
  }
  return (p.rects || [[p.x0, p.x1, p.z0, p.z1]]).some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d);
}

// A ride goes from a circle on one level (null = the floor) to a spot on another. Its way is given by its kind:
//   climb  - up a ladder (ladder: bottom, top, width) or along an explicit path, hand over hand;
//   slide  - down a board (board: top, bottom, width, style) or along a curve (a trough);
//   steps  - hops from one step to the next (steps: the top of each, in order);
//   zip    - hanging under a wire, from its high end (wire: a, b) to its low one;
//   chute  - floating down under an umbrella, swaying, along a path;
//   lift   - standing in a cup that a string pulls up (path: into the cup, up, out onto the top);
//   bounce - three bounces on a trampoline (tramp), higher each time, then a leap to the far spot.
// `time` is how long it takes, `cam` where the camera watches from (theta as in visit.js: the camera sits at
// sin/cos of it from the brother), `block` floor the ride stands on that nobody walks through, and `blockOn` the
// same on a platform.
export const RIDES = [
  /* ---- dining area ---- */
  {
    id: "pencil-ladder", kind: "climb", build: "pencilLadder", from: { level: null, x: 4.3, z: 18.4 }, to: { level: "dining-table", x: 9.2, z: 18.4 },
    time: 3.2, cam: { theta: -.75, back: 6, up: 1.6 },
    ladder: { bottom: [5.05, 0, 18.4], top: [7.85, 4.05, 18.4], width: 1.5 },
    block: [[4.9, 17.5, 5.9, 19.3]],
  },
  {
    id: "ruler-slide", kind: "slide", build: "board", from: { level: "dining-table", x: 20.3, z: 17.0 }, to: { level: null, x: 29.8, z: 17.0 },
    time: 2.2, cam: { theta: .3, back: 7, up: 2 },
    board: { top: [21.5, 3.82, 17.0], bottom: [28.7, .12, 17.0], width: 1.6, style: "ruler" },
    block: [[26.4, 16.1, 28.7, 17.9]],
  },
  /* ---- kids' room ---- */
  {
    // The bunk bed's own ladder.
    id: "bunk-ladder", kind: "climb", build: null, from: { level: null, x: 29.9, z: 59.4 }, to: { level: "bunk-top", x: 26.4, z: 59.4 },
    time: 3.6, cam: { theta: Math.PI / 2 + .55, back: 6, up: 1.4 },
    path: [[29.9, 0, 59.4], [29.15, .2, 59.4], [29.05, 3, 59.4], [29.0, 6.4, 59.4], [28.4, 7.95, 59.4], [27.5, 7.72, 59.4], [26.4, 7.68, 59.4]],
  },
  {
    id: "bunk-slide", kind: "slide", build: "trough", from: { level: "bunk-top", x: 26.3, z: 55.3 }, to: { level: null, x: 23.2, z: 52.0 },
    time: 3.2, cam: { theta: 2.75, back: 7.5, up: 1.6 },
    // Out over the narrow way beside the bed, round to the north and down along the wall to the door's side.
    curve: [[26.3, 7.7, 55.3], [28.3, 7.2, 55.5], [29.6, 6.0, 54.7], [29.95, 4.7, 53.4], [29.1, 3.4, 52.35], [27.5, 2.1, 51.95], [25.9, .85, 52.0], [24.3, .1, 52.0]],
    pole: [29.95, 53.3],
    block: [[29.75, 53.1, 30.15, 53.5]],
  },
  /* ---- living room ---- */
  {
    // A rope net from the floor up the sofa's front, between the chaise and the coffee table.
    id: "sofa-net", kind: "climb", build: "net", from: { level: null, x: 9.3, z: 32.6 }, to: { level: "sofa", x: 5.4, z: 32.6 },
    time: 2.8, cam: { theta: Math.PI / 2 + .3, back: 5.5, up: 1.4 },
    ladder: { bottom: [8.3, 0, 32.6], top: [7.25, 2.95, 32.6], width: 2.0 },
    block: [[8.1, 31.6, 8.6, 33.6]],
  },
  {
    // A fat pink cushion off the chaise's far end, down towards the dining area.
    id: "cushion-slide", kind: "slide", build: "board", from: { level: "sofa", x: 12.2, z: 27.0 }, to: { level: null, x: 12.6, z: 21.9 },
    time: 1.8, cam: { theta: .45, back: 6.5, up: 2.2 },
    board: { top: [12.6, 2.95, 25.8], bottom: [12.6, .15, 22.6], width: 1.4, style: "cushion" },
    block: [[11.9, 22.6, 13.3, 24.4]],
  },
  /* ---- office ---- */
  {
    // Giant books piled into stairs, up to the desk.
    id: "book-stairs", kind: "steps", build: "books", from: { level: null, x: 40.6, z: 36.7 }, to: { level: "desk", x: 39.2, z: 32.8 },
    time: 2.2, cam: { theta: .5, back: 6, up: 1.8 },
    steps: [[40.6, .9, 35.5], [40.6, 1.8, 34.75], [40.6, 2.7, 34.0], [40.4, 3.6, 33.2]],
    block: [[39.85, 33.6, 41.35, 35.95]],
  },
  {
    // Two more piles on the desk's end, up to the top of the shelf.
    id: "desk-books", kind: "steps", build: "books", from: { level: "desk", x: 41.1, z: 33.1 }, to: { level: "shelf-top", x: 42.8, z: 30.8 },
    time: 1.6, cam: { theta: .35, back: 5.5, up: 1.6 },
    steps: [[41.2, 4.5, 32.1], [41.4, 5.3, 31.3], [42.5, 6.0, 30.8]],
    blockOn: { desk: [[40.8, 31.6, 41.8, 32.5], [41.0, 30.8, 41.8, 31.7]] },
  },
  {
    // A zipline on a strand of wool from the shelf's top, over the green sofa, to the wall by the door.
    id: "shelf-zip", kind: "zip", build: "zipline", from: { level: "shelf-top", x: 44.0, z: 30.8 }, to: { level: null, x: 40.4, z: 39.6 },
    time: 3.6, cam: { theta: -1.3, back: 8, up: 1.5 },
    wire: { a: [44.75, 7.45, 30.55], b: [40.4, 1.5, 40.45] }, posts: [[44.75, 30.55, 6.0]], wall: true, color: 0xff6fa8,
    blockOn: { "shelf-top": [[44.6, 30.4, 44.9, 30.7]] },
  },
  /* ---- balcony ---- */
  {
    id: "balcony-ladder", kind: "climb", build: "ladder", from: { level: null, x: 35.4, z: 3.0 }, to: { level: "balcony-table", x: 32.2, z: 3.7 },
    time: 2.8, cam: { theta: 1.1, back: 6, up: 1.4 },
    ladder: { bottom: [34.0, 0, 3.2], top: [33.15, 3.65, 3.2], width: 1.3, rail: 0xb07a45, rung: 0xc98f55 },
    block: [[33.8, 2.6, 34.3, 3.8]],
  },
  {
    // The long one: from a post on the table, all along the balcony to its far end.
    id: "balcony-zip", kind: "zip", build: "zipline", from: { level: "balcony-table", x: 29.3, z: 3.8 }, to: { level: null, x: 5.0, z: 2.75 },
    time: 5.5, cam: { theta: Math.PI - .2, back: 8, up: 2 },
    wire: { a: [28.6, 5.0, 3.35], b: [3.5, 1.6, 2.7] }, posts: [[28.6, 3.35, 3.59], [3.5, 2.7, 0]], color: 0x4fa8ff,
    block: [[3.3, 2.5, 3.7, 2.9]],
  },
  /* ---- kitchen ---- */
  {
    // A cup on a string, pulled up by a little crane on the counter.
    id: "cup-lift", kind: "lift", build: "cup", from: { level: null, x: 42.3, z: 15.6 }, to: { level: "counter", x: 45.4, z: 15.6 },
    time: 3.4, cam: { theta: -1.9, back: 6.5, up: 2.2 },
    cup: [43.35, 15.6], crane: [44.45, 14.5],
    path: [[43.35, .3, 15.6], [43.35, 4.4, 15.6], [44.5, 4.25, 15.6]],
    blockOn: { counter: [[44.25, 14.3, 44.65, 14.7]] },
  },
  {
    // A wooden spoon leaning on the counter: down its handle and into its bowl.
    id: "spoon-slide", kind: "slide", build: "board", from: { level: "counter", x: 45.5, z: 24.4 }, to: { level: null, x: 38.7, z: 24.4 },
    time: 2.0, cam: { theta: .35, back: 7, up: 2 },
    board: { top: [44.0, 4.15, 24.4], bottom: [40.4, .15, 24.4], width: 1.2, style: "spoon" },
    block: [[40.0, 23.75, 42.4, 25.05]],
  },
  /* ---- hall ---- */
  {
    // A giant rope hanging from the wardrobe's top, knots to hold on to.
    id: "wardrobe-rope", kind: "climb", build: "rope", from: { level: null, x: 23.8, z: 40.5 }, to: { level: "wardrobe", x: 19.6, z: 40.5 },
    time: 5.5, cam: { theta: Math.PI / 2 + .75, back: 7, up: 1.2 },
    path: [[23.8, 0, 40.5], [23.05, .2, 40.5], [22.98, 3, 40.5], [22.95, 7, 40.5], [22.92, 10.4, 40.5], [22.2, 11.6, 40.5], [21.0, 11.05, 40.5], [19.6, 11.0, 40.5]],
    rope: [22.6, 40.5], hook: [20.9, 40.5],
    block: [[22.45, 40.35, 22.75, 40.65]],
    blockOn: { wardrobe: [[20.75, 40.35, 21.05, 40.65]] },
  },
  {
    // Off the wardrobe's edge under an open umbrella, floating down to the hall floor.
    id: "umbrella", kind: "chute", build: "umbrella", from: { level: "wardrobe", x: 20.3, z: 46.8 }, to: { level: null, x: 25.8, z: 47.6 },
    time: 5.0, cam: { theta: Math.PI - .3, back: 8, up: 1.5 },
    path: [[20.3, 11, 46.8], [21.3, 11.3, 46.9], [22.3, 10.5, 47.0], [23.5, 7.5, 47.2], [24.5, 4.0, 47.4], [25.3, 1.3, 47.5], [25.8, 0, 47.6]],
  },
  /* ---- bathroom ---- */
  {
    id: "tub-ladder", kind: "climb", build: "ladder", from: { level: null, x: 41.6, z: 46.4 }, to: { level: "tub", x: 41.6, z: 42.7 },
    time: 2.4, cam: { theta: .45, back: 5.5, up: 1.5 },
    ladder: { bottom: [41.6, 0, 45.0], top: [41.6, 2.55, 44.25], width: 1.1, rail: 0xe6eef5, rung: 0x4fc3ff },
    block: [[41.15, 44.8, 42.05, 45.15]],
  },
  {
    // A water slide out of the bubbles, round and onto the bath mat.
    id: "water-slide", kind: "slide", build: "trough", from: { level: "tub", x: 37.7, z: 42.6 }, to: { level: null, x: 36.2, z: 44.95 },
    time: 2.4, cam: { theta: .7, back: 6.5, up: 2.2 },
    curve: [[37.5, 2.6, 42.6], [36.3, 2.3, 42.45], [35.1, 1.45, 42.6], [34.55, .7, 43.4], [35.0, .2, 44.25], [35.7, .1, 44.7]],
    colors: [0x4fc3ff, 0xffffff], bubbles: true,
    block: [[34.15, 42.9, 35.6, 44.35]],
  },
  /* ---- bedroom ---- */
  {
    // A trampoline beside the bed: boing, boing, BOING, and onto the duvet.
    id: "trampoline", kind: "bounce", build: "trampoline", from: { level: null, x: 35.2, z: 59.0 }, to: { level: "bed", x: 39.6, z: 59.0 },
    time: 2.4, cam: { theta: -.3, back: 7, up: 3 },
    tramp: [35.2, .35, 59.0],
  },
  {
    // A bedsheet pulled down off the side of the bed like a slide, a pillow at its foot.
    id: "sheet-slide", kind: "slide", build: "board", from: { level: "bed", x: 38.6, z: 63.3 }, to: { level: null, x: 33.3, z: 63.5 },
    time: 1.9, cam: { theta: 1.0, back: 6.5, up: 3.2 },
    board: { top: [37.75, 3.25, 63.5], bottom: [34.2, .15, 63.5], width: 1.3, style: "sheet" },
    block: [[33.9, 62.85, 36.0, 64.15]],
  },
];

/* ---- the house roller coaster ---- */
// One closed loop through the big open room: out of the station in the dining area's corner, up the lift hill
// along the balcony doors, down and round over the sofa, up onto the wardrobe (a stop), along the hall, across the
// living room and over the dining table (a stop), and home. Heights are the car's floor, in giant metres.
export const COASTER = {
  pts: [
    [29.6, .8, 11.9], [27.0, .8, 11.9],
    [23.5, 3.2, 11.7], [17.5, 8.4, 11.5],
    [11.0, 5.2, 11.5], [5.6, 6.4, 12.2], [3.5, 7.6, 16.5],
    [3.4, 8.4, 22.0], [3.4, 6.8, 30.0], [3.3, 8.2, 38.0], [3.9, 6.8, 44.6],
    [7.0, 6.6, 48.2], [10.8, 9.0, 48.3], [13.6, 11.75, 48.0], [16.8, 11.75, 47.8], [20.6, 11.75, 47.6],
    [24.0, 10.7, 46.2], [25.0, 8.6, 41.5], [25.0, 6.6, 35.0], [24.0, 6.0, 28.5],
    [19.0, 6.6, 25.6], [12.0, 6.4, 25.0], [7.2, 5.8, 23.8], [5.6, 5.2, 21.2], [8.0, 4.65, 20.2],
    [12.0, 4.6, 20.2], [16.0, 4.6, 20.2], [20.5, 4.65, 20.2], [24.5, 4.0, 19.4],
    [28.6, 3.3, 17.4], [30.3, 2.4, 14.4],
  ],
  lift: [0, 3],          // from this point to that one the car is pulled up slowly
  // Where the car stops, where a brother steps in (ring) and where he steps off (off), on which level.
  stations: [
    { id: "main", at: 1, level: null, ring: [28.4, 13.6], off: [28.4, 13.6] },
    { id: "wardrobe", at: 14, level: "wardrobe", ring: [16.8, 46.3], off: [16.8, 46.3] },
    { id: "table", at: 26, level: "dining-table", ring: [16.0, 18.6], off: [16.0, 18.6] },
  ],
};
// The coaster as rides, so a trip can use it: from each station's circle to every other one. Stepping into a
// circle with nowhere in particular to go takes the whole way round to the main station (default).
for (const b of COASTER.stations) for (const e of COASTER.stations) {
  if (b === e && b.id !== "main") continue;
  RIDES.push({
    id: `coaster:${b.id}>${e.id}`, kind: "coaster", prop: "coaster", board: b, exit: e, default: e.id === "main",
    from: { level: b.level, x: b.ring[0], z: b.ring[1] }, to: { level: e.level, x: e.off[0], z: e.off[1] }, time: 40, cam: "follow",
  });
}
let CL = null;     // the coaster's laid-out track (curve, length, where each station is), made by buildPark

const V3 = (THREE, a) => new THREE.Vector3(a[0], a[1], a[2]);
const levelOf = id => (id ? PLATFORMS.find(p => p.id === id).y : 0);
const KID_HANG = 1.45;     // from a brother's feet up to the wire he holds

/* ---------------- building the rides ---------------- */
export function buildPark({ THREE, scene, texture, surface = () => 0 }) {
  const cache = new Map();
  const mat = (hex, kind) => {
    const key = hex + (kind || "");
    if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial(kind ? { color: 0xffffff, map: texture(hex, kind), roughness: .85 } : { color: hex, roughness: .7 }));
    return cache.get(key);
  };
  const group = new THREE.Group();
  scene.add(group);
  const add = (mesh, shadow = true, parent = group) => { mesh.castShadow = shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
  const UP = new THREE.Vector3(0, 1, 0);
  // A stick between two points: an n-sided rod turned to lie along a-b.
  const rod = (a, b, r, m, sides = 6) => {
    const d = b.clone().sub(a), len = d.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, sides), m);
    mesh.position.copy(a).addScaledVector(d, .5);
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
    return mesh;
  };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const CRAYONS = [0xff5a5a, 0xffa53a, 0xffe14d, 0x5ad16b, 0x4fa8ff, 0xb06bff];
  // The frame of a thing leaning from B to T: along it, and across it (level).
  const frame = (B, T) => {
    const along = T.clone().sub(B).normalize();
    const flat = new THREE.Vector3(along.x, 0, along.z);
    const across = flat.lengthSq() > 1e-6 ? new THREE.Vector3().crossVectors(flat.normalize(), UP).normalize() : new THREE.Vector3(1, 0, 0);
    return { along, across };
  };
  // A canvas texture, drawn by a little function.
  const canvasTex = (w, h, draw) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
    return t;
  };
  const props = {};      // ride id -> { make(): a moving thing for one brother, place(thing, kid, ride), idle }

  const BUILD = {
    // Two giant pencils leaning on the table, crayons for rungs: erasers on the floor, sharpened tips at the top.
    pencilLadder(r) {
      const B = V3(THREE, r.ladder.bottom), T = V3(THREE, r.ladder.top), { along: d, across } = frame(B, T);
      const yellow = mat(0xffc83a, "plain"), pink = mat(0xff8fb1), metal = mat(0xc7ccd1), wood = mat(0xf1c98b, "wood"), lead = mat(0x3b3b44);
      for (const side of [-1, 1]) {
        const off = across.clone().multiplyScalar(side * r.ladder.width / 2);
        const b = B.clone().add(off), t = T.clone().add(off).addScaledVector(d, .3);
        add(rod(b, b.clone().addScaledVector(d, .35), .22, pink));
        add(rod(b.clone().addScaledVector(d, .35), b.clone().addScaledVector(d, .6), .23, metal, 12));
        add(rod(b.clone().addScaledVector(d, .6), t, .22, yellow));
        const cone = new THREE.Mesh(new THREE.ConeGeometry(.22, .55, 6), wood);
        cone.position.copy(t).addScaledVector(d, .275); cone.quaternion.setFromUnitVectors(UP, d); add(cone);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 6), lead);
        tip.position.copy(t).addScaledVector(d, .55 + .09); tip.quaternion.copy(cone.quaternion); add(tip);
      }
      const len = T.distanceTo(B), half = across.clone().multiplyScalar(r.ladder.width / 2);
      for (let s = .75, i = 0; s < len - .1; s += .55, i++) {
        const p = B.clone().addScaledVector(d, s);
        add(rod(p.clone().sub(half), p.clone().add(half), .09, mat(CRAYONS[i % CRAYONS.length]), 8));
      }
    },
    // A plain ladder, two rails and rungs, in the colours the ride gives.
    ladder(r) {
      const B = V3(THREE, r.ladder.bottom), T = V3(THREE, r.ladder.top), { along: d, across } = frame(B, T);
      const rail = mat(r.ladder.rail, "wood"), rung = mat(r.ladder.rung);
      const half = across.clone().multiplyScalar(r.ladder.width / 2), top = T.clone().addScaledVector(d, .25);
      for (const s of [-1, 1]) add(rod(B.clone().addScaledVector(half, s), top.clone().addScaledVector(half, s), .1, rail, 6));
      const len = T.distanceTo(B);
      for (let s = .4; s < len; s += .5) { const p = B.clone().addScaledVector(d, s); add(rod(p.clone().sub(half), p.clone().add(half), .065, rung, 6)); }
    },
    // A climbing net of thick rope, hooked over the sofa's edge.
    net(r) {
      const B = V3(THREE, r.ladder.bottom), T = V3(THREE, r.ladder.top), { along: d, across } = frame(B, T);
      const rope = mat(0xd9b27a, "wood"), len = T.distanceTo(B), w = r.ladder.width;
      for (let i = 0; i <= 4; i++) {
        const o = across.clone().multiplyScalar((i / 4 - .5) * w);
        add(rod(B.clone().add(o), T.clone().add(o), .055, rope, 5), false);
      }
      for (let s = .35; s < len; s += .45) {
        const p = B.clone().addScaledVector(d, s), o = across.clone().multiplyScalar(w / 2);
        add(rod(p.clone().sub(o), p.clone().add(o), .05, rope, 5), false);
      }
      // A red bar the net hangs from, along the sofa's edge.
      const o = across.clone().multiplyScalar(w / 2 + .15);
      add(rod(T.clone().sub(o), T.clone().add(o), .12, mat(0xff5a5a), 8));
    },
    // A board from a high edge down to the floor, in one of a few looks.
    board(r) {
      const b = r.board, A = V3(THREE, b.top), Z = V3(THREE, b.bottom), d = Z.clone().sub(A), len = d.length(), X = d.clone().normalize();
      const flat = new THREE.Vector3(X.x, 0, X.z).normalize();
      const S = new THREE.Vector3().crossVectors(X, UP).normalize(), Y = new THREE.Vector3().crossVectors(S, X).normalize();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, S));
      const mid = A.clone().addScaledVector(d, .5);
      const piece = (w, h, dep, m, up = 0, side = 0) => {
        const mesh = box(w, h, dep, m);
        mesh.quaternion.copy(q);
        mesh.position.copy(mid).addScaledVector(Y, up).addScaledVector(S, side);
        return add(mesh);
      };
      const yaw = Math.atan2(-flat.z, flat.x);
      if (b.style === "ruler") {
        const tex = canvasTex(256, 32, g => {
          g.fillStyle = "#f4d26a"; g.fillRect(0, 0, 256, 32);
          g.fillStyle = "#3a2a1a";
          for (let i = 0; i <= 64; i++) g.fillRect(i * 4, 0, 1, i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6);
        });
        const side = mat(0xe9c35a);
        piece(len, .14, b.width, [side, side, new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }), side, side, side]);
        for (const s of [-1, 1]) piece(len, .3, .12, mat(0xff5a5a), .17, s * (b.width / 2 - .06));
      } else if (b.style === "cushion") {
        // A long pink cushion with round bolsters along its sides and buttons down the middle.
        piece(len, .45, b.width, mat(0xff9ec4, "plain"));
        for (const s of [-1, 1]) {
          const off = S.clone().multiplyScalar(s * b.width / 2).addScaledVector(Y, .3);
          add(rod(A.clone().add(off), Z.clone().add(off), .22, mat(0xffd1e3), 10));
        }
        for (let t = .15; t < .95; t += .2) {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), mat(0xd94f86));
          btn.position.copy(A).addScaledVector(d, t).addScaledVector(Y, .24); add(btn, false);
        }
      } else if (b.style === "spoon") {
        // The handle is the slide; its bowl lies on the floor at the bottom.
        piece(len, .18, b.width, mat(0xd9a066, "wood"));
        for (const s of [-1, 1]) piece(len, .16, .1, mat(0xb27a44, "wood"), .14, s * (b.width / 2 - .05));
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture(0xd9a066, "wood"), roughness: .8, side: THREE.DoubleSide }));
        bowl.scale.set(1.25, .35, .95);
        bowl.position.copy(Z).addScaledVector(flat, .9); bowl.position.y = .36;
        bowl.rotation.y = yaw;
        add(bowl);
      } else if (b.style === "sheet") {
        // A striped bedsheet, and a big pillow to land on.
        const tex = canvasTex(64, 64, g => {
          g.fillStyle = "#6fb8ff"; g.fillRect(0, 0, 64, 64);
          g.fillStyle = "#ffffff"; for (let i = 0; i < 64; i += 16) g.fillRect(i, 0, 6, 64);
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(len / 1.5, 1);
        piece(len, .14, b.width, new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
        const pillow = box(1.6, .45, b.width + .4, mat(0xfff4d6, "plain"));
        pillow.position.copy(Z).addScaledVector(flat, .3); pillow.position.y = .23;
        pillow.rotation.y = yaw;
        add(pillow);
      }
    },
    // A trough along a curve, in two colours that take turns (candy stripes, or water and foam).
    trough(r) {
      const curve = new THREE.CatmullRomCurve3(r.curve.map(p => V3(THREE, p)), false, "centripetal");
      const N = 90, half = .7, wall = .38;
      const shape = [[-half, wall], [-half, 0], [half, 0], [half, wall]];
      const pos = [], col = [], idx = [];
      const [A, B] = (r.colors || [0xff5a8a, 0xffd23f]).map(c => new THREE.Color(c));
      for (let i = 0; i <= N; i++) {
        const t = i / N, p = curve.getPointAt(t), tan = curve.getTangentAt(t);
        const side = new THREE.Vector3().crossVectors(tan, UP).normalize();
        const c = Math.floor(i / 6) % 2 ? A : B;
        for (const [s, h] of shape) {
          const v = p.clone().addScaledVector(side, s); v.y += h;
          pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) {
        const a = i * 4 + j, b = a + 1, c = a + 4, e = a + 5;
        idx.push(a, c, b, b, c, e);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide })));
      if (r.pole) {
        // Up to the underside of the slide where it passes closest over the pole.
        let top = 0, best = Infinity;
        for (let i = 0; i <= 200; i++) { const p = curve.getPointAt(i / 200), d = Math.hypot(p.x - r.pole[0], p.z - r.pole[1]); if (d < best) { best = d; top = p.y; } }
        add(rod(new THREE.Vector3(r.pole[0], 0, r.pole[1]), new THREE.Vector3(r.pole[0], top - .05, r.pole[1]), .16, mat(0x4fa8ff), 12));
      }
      if (r.bubbles) {
        // Foam heaped in the tub, where the slide starts.
        const foam = mat(0xffffff), at = r.curve[0];
        for (let i = 0; i < 14; i++) {
          const s = new THREE.Mesh(new THREE.SphereGeometry(.22 + (i % 4) * .08, 10, 8), foam);
          s.position.set(at[0] + 1.2 + (i * 1.37) % 5.6, at[1] - .12 + (i % 3) * .06, at[2] - .8 + (i * .61) % 1.6);
          add(s, false);
        }
      }
    },
    // Piles of giant books, one pile a step, each a little higher than the last.
    books(r) {
      const steps = r.steps.map(p => V3(THREE, p));
      const start = new THREE.Vector3(r.from.x, levelOf(r.from.level), r.from.z);
      const COLORS = [0xe8504a, 0x4fa8ff, 0x5ad16b, 0xffc83a, 0xb06bff, 0xff8a3a, 0x2f6fbf];
      const pages = mat(0xfff7e6, "plain"), base = levelOf(r.from.level);
      let n = 0;
      steps.slice(0, -1).forEach((top, i) => {
        const prev = i ? steps[i - 1] : start, dir = new THREE.Vector3(top.x - prev.x, 0, top.z - prev.z).normalize();
        const count = Math.max(1, Math.round((top.y - base) / .45)), thick = (top.y - base) / count;
        for (let j = 0; j < count; j++) {
          const g = new THREE.Group();
          g.position.set(top.x + ((n * 13) % 5 - 2) * .02, base + thick * (j + .5), top.z);
          g.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2 + ((n * 37) % 11 - 5) * .02;
          add(box(1.55, thick * .96, .85, mat(COLORS[n % COLORS.length], "plain")), true, g);
          const p = box(1.45, thick * .7, .8, pages); p.position.z = .04; add(p, false, g);
          group.add(g); n++;
        }
      });
    },
    // A wire from a high post to a low one (or to the wall), and the little trolley a brother hangs from.
    zipline(r) {
      const a = V3(THREE, r.wire.a), b = V3(THREE, r.wire.b), wood = mat(0xb07a45, "wood");
      add(rod(a, b, .04, mat(r.color || 0xff6fa8), 5), false);
      for (const [x, z, y0] of r.posts || []) {
        const top = Math.abs(x - a.x) + Math.abs(z - a.z) < .01 ? a.y + .3 : b.y + .3;
        add(rod(new THREE.Vector3(x, y0, z), new THREE.Vector3(x, top, z), .14, wood, 8));
        const cap = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), mat(0xffd23f)); cap.position.set(x, top, z); add(cap);
      }
      if (r.wall) { const plate = box(.6, .6, .12, mat(0xffd23f)); plate.position.copy(b); add(plate); }
      const dir = b.clone().sub(a).normalize();
      const trolley = () => {
        const g = new THREE.Group();
        g.add(box(.4, .25, .2, mat(0xff5a5a)));
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .34, 6), mat(0x3b3b44)); bar.position.y = -.18; g.add(bar);
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .7, 6), mat(0xffd23f)); grip.rotation.z = Math.PI / 2; grip.position.y = -.36; g.add(grip);
        g.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2;
        group.add(g);
        return g;
      };
      const idle = trolley(); idle.position.copy(a).addScaledVector(dir, .5);
      props[r.id] = { idle, make: trolley, place(g, k) { g.position.set(k.pos.x, k.pos.y + KID_HANG, k.pos.z); } };
    },
    // A striped cup on a string, and the little crane on the counter that pulls it up.
    cup(r) {
      const [cx, cz] = r.cup, [kx, kz] = r.crane, base = levelOf(r.to.level), top = base + 5.2;
      const wood = mat(0xb07a45, "wood");
      add(rod(new THREE.Vector3(kx, base, kz), new THREE.Vector3(kx, top, kz), .14, wood, 8));
      add(rod(new THREE.Vector3(kx, top, kz), new THREE.Vector3(cx, top, cz), .1, wood, 8));
      const pulley = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .12, 14), mat(0xffd23f));
      pulley.rotation.x = Math.PI / 2; pulley.position.set(cx, top - .3, cz); add(pulley);
      const string = mat(0xfff4d6);
      const make = () => {
        const g = new THREE.Group();
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(.6, .5, .85, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xff5a5a, roughness: .6, side: THREE.DoubleSide }));
        outer.position.y = .425; g.add(outer);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(.605, .58, .2, 16, 1, true), mat(0xffffff)); band.position.y = .55; g.add(band);
        const floor = new THREE.Mesh(new THREE.CircleGeometry(.5, 16), mat(0xff5a5a)); floor.rotation.x = -Math.PI / 2; floor.position.y = .03; g.add(floor);
        const handle = new THREE.Mesh(new THREE.TorusGeometry(.6, .03, 6, 16, Math.PI), mat(0x3b3b44)); handle.position.y = .85; g.add(handle);
        const s = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1, 5), string); s.name = "string"; g.add(s);
        group.add(g);
        return g;
      };
      const setY = (g, y) => {
        g.position.set(cx, y, cz);
        const s = g.getObjectByName("string"), len = Math.max(.05, top - .3 - (y + 1.45));
        s.scale.y = len; s.position.y = 1.45 + len / 2;
      };
      const idle = make(); setY(idle, 0);
      props[r.id] = {
        idle, make,
        // The cup carries him up; once he has stepped out onto the counter it waits at the top.
        place(g, k, R) { if (!R.out) setY(g, Math.max(0, k.pos.y - .3)); if (k.pos.x > cx + .7) R.out = true; },
      };
    },
    // A thick knotted rope from a beam on the wardrobe's top down to the floor.
    rope(r) {
      const [x, z] = r.rope, [hx] = r.hook, top = levelOf(r.to.level), wood = mat(0xb07a45, "wood"), rope = mat(0xd9b27a, "wood");
      add(rod(new THREE.Vector3(hx, top, z), new THREE.Vector3(hx, top + 2.1, z), .16, wood, 8));
      add(rod(new THREE.Vector3(hx - .2, top + 2, z), new THREE.Vector3(x + .2, top + 2, z), .14, wood, 8));
      add(rod(new THREE.Vector3(x, top + 1.95, z), new THREE.Vector3(x, .05, z), .12, rope, 8));
      for (let y = 1.2; y < top + 1.5; y += 1.4) { const knot = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), rope); knot.position.set(x, y, z); add(knot); }
    },
    // An umbrella: closed and leaning by the edge while it waits, open over a brother on the way down.
    umbrella(r) {
      const make = () => {
        const g = new THREE.Group();
        const geo = new THREE.ConeGeometry(1.25, .55, 8, 1, true).toNonIndexed(), col = [];
        const A = new THREE.Color(0xff5a5a), B = new THREE.Color(0xffd23f), pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i += 3) {
          const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
          const c = Math.floor((Math.atan2(cz, cx) + Math.PI) / (Math.PI / 4)) % 2 ? A : B;
          for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
        }
        geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        const canopy = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide, flatShading: true }));
        canopy.position.y = 1.95; g.add(canopy);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.4, 6), mat(0x3b3b44)); stick.position.y = 1.5; g.add(stick);
        group.add(g);
        return g;
      };
      const idle = new THREE.Group();
      const closed = new THREE.Mesh(new THREE.ConeGeometry(.18, 1.5, 8), mat(0xff5a5a)); closed.position.y = 1.0; idle.add(closed);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .5, 6), mat(0x3b3b44)); stick.position.y = .2; idle.add(stick);
      idle.position.set(r.from.x + .6, levelOf(r.from.level), r.from.z - 1.0); idle.rotation.z = .25;
      group.add(idle);
      props[r.id] = { idle, make, place(g, k, R) { g.position.copy(k.pos); g.rotation.z = Math.sin(R.t * 2.6) * .12; } };
    },
    // A round trampoline with blue padding and four little legs.
    trampoline(r) {
      const [x, y, z] = r.tramp;
      const pad = new THREE.Mesh(new THREE.TorusGeometry(.95, .12, 8, 24), mat(0x4fa8ff));
      pad.rotation.x = Math.PI / 2; pad.position.set(x, y, z); add(pad);
      const matt = new THREE.Mesh(new THREE.CircleGeometry(.9, 24), mat(0x3b2a5a)); matt.rotation.x = -Math.PI / 2; matt.position.set(x, y - .02, z); add(matt, false);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(rod(new THREE.Vector3(x + Math.cos(a) * .9, 0, z + Math.sin(a) * .9), new THREE.Vector3(x + Math.cos(a) * .9, y, z + Math.sin(a) * .9), .05, mat(0x3b3b44), 6)); }
    },
  };

  // The circle at the start of every ride, with an arrow bobbing over it: up for the ones that climb, down for the rest.
  const ringGeo = new THREE.RingGeometry(.7, .95, 40), arrowGeo = new THREE.ConeGeometry(.32, .6, 4);
  const marks = [];
  for (const r of RIDES) {
    if (r.kind === "coaster") continue;
    if (r.build) BUILD[r.build](r);
    const y = levelOf(r.from.level) + (r.kind === "bounce" ? r.tramp[1] : 0);
    const goesUp = levelOf(r.to.level) > levelOf(r.from.level);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: goesUp ? 0x4fd1ff : 0xff6fa8, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(r.from.x, y + .05, r.from.z);
    ring.userData.ride = r.id;
    const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: goesUp ? 0x4fd1ff : 0xff6fa8 }));
    if (!goesUp) arrow.rotation.x = Math.PI;
    arrow.userData.ride = r.id;
    group.add(ring, arrow);
    marks.push({ r, ring, arrow, y });
  }
  /* ---- the roller coaster: track, posts, stations and the car ---- */
  const coasterBlock = [];
  {
    const curve = new THREE.CatmullRomCurve3(COASTER.pts.map(p => V3(THREE, p)), true, "centripetal");
    const L = curve.getLength(), N = Math.ceil(L / .25);
    // How far along the track each of its points is (the stations and the lift hill are given as points).
    const sOf = i => { const P = V3(THREE, COASTER.pts[i]); let best = 0, bd = Infinity; for (let j = 0; j < N; j++) { const d = curve.getPointAt(j / N).distanceTo(P); if (d < bd) { bd = d; best = j; } } return best / N * L; };
    const stationS = Object.fromEntries(COASTER.stations.map(st => [st.id, sOf(st.at)]));
    let top = 0; for (let j = 0; j < N; j++) top = Math.max(top, curve.getPointAt(j / N).y);
    CL = { curve, L, stationS, lift: COASTER.lift.map(sOf), top };
    // Two red rails and a yellow spine underneath, sleepers across, blue posts down to whatever is below.
    const side = t => new THREE.Vector3().crossVectors(t, UP).normalize();
    const off = (dx, dy) => new THREE.CatmullRomCurve3(Array.from({ length: N }, (_, j) => {
      const u = j / N, p = curve.getPointAt(u), t = curve.getTangentAt(u);
      return p.addScaledVector(side(t), dx).add(new THREE.Vector3(0, dy, 0));
    }), true);
    for (const dx of [-.45, .45]) add(new THREE.Mesh(new THREE.TubeGeometry(off(dx, .06), N, .07, 6, true), mat(0xff4f6a)), false);
    add(new THREE.Mesh(new THREE.TubeGeometry(off(0, -.2), N, .13, 6, true), mat(0xffd23f)), false);
    const nSleep = Math.floor(L / .8), sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, .08, .16), mat(0xb07a45, "wood"), nSleep);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < nSleep; i++) {
      const u = i / nSleep, p = curve.getPointAt(u), t = curve.getTangentAt(u);
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(t.x, 0, t.z).normalize());
      sleepers.setMatrixAt(i, m4.compose(p.clone().add(new THREE.Vector3(0, -.02, 0)), q, one));
    }
    sleepers.receiveShadow = true; group.add(sleepers);
    // Posts every few metres, down to the floor or the furniture under the track; none at the low station part.
    const posts = [];
    for (let d = 2; d < L; d += 4.5) {
      const p = curve.getPointAt(d / L), below = surface(p.x, p.z, p.y);
      if (p.y - below > 1.2) posts.push([p.x, p.z, below, p.y - .3]);
    }
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, .13, 1, 8), mat(0x4fa8ff), posts.length);
    posts.forEach(([x, z, y0, y1], i) => pm.setMatrixAt(i, m4.compose(new THREE.Vector3(x, (y0 + y1) / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, y1 - y0, 1))));
    pm.castShadow = true; group.add(pm);
    for (const [x, z, y0] of posts) if (y0 < .1) coasterBlock.push([x - .2, z - .2, x + .2, z + .2]);
    // Where the track runs low, nobody walks under it.
    for (let d = 0; d < L; d += .5) { const p = curve.getPointAt(d / L); if (p.y < 2.2) coasterBlock.push([p.x - .75, p.z - .75, p.x + .75, p.z + .75]); }
    // The main station: a striped roof on four posts and a sign.
    const ms = curve.getPointAt(stationS.main / L);
    for (const [dx, dz] of [[-2, -1.1], [2, -1.1], [-2, 1.1], [2, 1.1]]) add(rod(new THREE.Vector3(ms.x + dx, 0, ms.z + dz), new THREE.Vector3(ms.x + dx, 4.2, ms.z + dz), .12, mat(0xffffff), 8));
    for (let i = 0; i < 6; i++) { const b = box(.7, .2, 2.8, mat(i % 2 ? 0xff5a5a : 0xffffff)); b.position.set(ms.x - 1.75 + i * .7, 4.3, ms.z); add(b); }
    for (const st of COASTER.stations) {
      const sign = canvasTex(256, 96, g => {
        g.fillStyle = "#ffd23f"; g.fillRect(0, 0, 256, 96); g.strokeStyle = "#7a4a2a"; g.lineWidth = 10; g.strokeRect(5, 5, 246, 86);
        g.fillStyle = "#2a1b4d"; g.font = "bold 44px Fredoka, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.direction = "rtl";
        g.fillText(st.id === "main" ? "רכבת הבית" : "תחנה", 128, 50);
      });
      const y = st.level ? PLATFORMS.find(p => p.id === st.level).y : 0, at = new THREE.Vector3(st.ring[0], y, st.ring[1]);
      const toTrack = curve.getPointAt(stationS[st.id] / L).sub(at).setY(0).normalize();
      const post = rod(at.clone().addScaledVector(toTrack, -1.3).add(new THREE.Vector3(.9, 0, 0)), at.clone().addScaledVector(toTrack, -1.3).add(new THREE.Vector3(.9, 2.4, 0)), .07, mat(0x7a4a2a), 6);
      add(post);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .6), new THREE.MeshStandardMaterial({ map: sign, side: THREE.DoubleSide, roughness: .8 }));
      board.position.copy(post.position).add(new THREE.Vector3(0, 1.2, 0)); board.rotation.y = Math.atan2(toTrack.x, toTrack.z);
      add(board, false);
    }
    // The car: red, a yellow band, a little headlight; a brother sits in it.
    const make = () => {
      const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
      const red = mat(0xff4f6a, "plain");
      const floor = box(1.1, .12, 1.5, red); floor.position.y = .06; body.add(floor);
      for (const [w, d, x, z] of [[1.1, .12, 0, .69], [1.1, .12, 0, -.69], [.12, 1.5, .49, 0], [.12, 1.5, -.49, 0]]) { const b = box(w, .55, d, red); b.position.set(x, .33, z); body.add(b); }
      const band = box(1.14, .12, 1.54, mat(0xffd23f)); band.position.y = .5; body.add(band);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1a8 })); lamp.position.set(0, .35, -.78); body.add(lamp);
      for (const x of [-.45, .45]) for (const z of [-.5, .5]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .1, 10), mat(0x3b3b44)); w.rotation.z = Math.PI / 2; w.position.set(x, -.05, z); body.add(w); }
      group.add(g);
      return g;
    };
    const placeAt = (g, s) => {
      const u = ((s % L) + L) % L / L, p = curve.getPointAt(u), t = curve.getTangentAt(u);
      g.position.copy(p);
      const up = UP.clone().addScaledVector(t, -t.dot(UP)).normalize(), across = new THREE.Vector3().crossVectors(up, t.clone().negate()).normalize();
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, t.clone().negate()));   // the car's front (-z) along the track
    };
    const idle = make(); placeAt(idle, stationS.main);
    props.coaster = { idle, make, place(g, k, R) { placeAt(g, R.s); } };
    // A circle at each station.
    for (const st of COASTER.stations) {
      const r = RIDES.find(r => r.kind === "coaster" && r.board === st && r.default), y = st.level ? PLATFORMS.find(p => p.id === st.level).y : 0;
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffb13d, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(st.ring[0], y + .05, st.ring[1]); ring.userData.ride = r.id;
      const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0xffb13d })); arrow.rotation.x = Math.PI; arrow.userData.ride = r.id;
      group.add(ring, arrow);
      marks.push({ r, ring, arrow, y });
    }
  }
  // Invisible lids on the platforms, for taps: one per rectangle (the round table's square is close enough).
  const picks = PLATFORMS.flatMap(p => (p.rects || [[p.x0, p.x1, p.z0, p.z1]]).map(([a, b, c, d]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set((a + b) / 2, p.y + .01, (c + d) / 2);
    m.userData.level = p.id;
    scene.add(m);
    return m;
  }));
  // The things that travel with a brother (a trolley, an umbrella, a cup): one each, made the first time he rides.
  const carried = new Map();
  let busyNow = new Set();
  return {
    picks, marks: marks.flatMap(m => [m.ring, m.arrow]), coasterBlock,
    update(now) {
      for (const m of marks) {
        // A ride someone is on hides its circle and arrow, so they do not stand in the camera's way.
        m.ring.visible = m.arrow.visible = !busyNow.has(m.r.id);
        m.arrow.position.set(m.r.from.x, m.y + 2.1 + Math.sin(now * 3) * .18, m.r.from.z);
        m.arrow.rotation.y = now * 1.5;
        m.ring.material.opacity = .55 + Math.sin(now * 3) * .3;
      }
    },
    // Each frame, after the brothers have moved: what they carry goes with them, and waits again when they are done.
    follow(kids) {
      const busy = new Set();
      for (const k of kids) {
        const R = k.on && k.ride, id = R && (R.r.prop || R.r.id), P = R && props[id], mine = R && k.name + "|" + id;
        for (const [key, g] of carried) if (key.startsWith(k.name + "|") && key !== mine) g.visible = false;
        if (R) busy.add(R.r.id), busy.add(id);
        if (!P) continue;
        if (!carried.has(mine)) carried.set(mine, P.make());
        const g = carried.get(mine);
        g.visible = true; P.place(g, k, R);
      }
      for (const [id, P] of Object.entries(props)) if (P.idle) P.idle.visible = !busy.has(id);
      busyNow = busy;
    },
  };
}

/* ---------------- riding ---------------- */
// The way a ride goes: a list of points, and whether to join them smoothly or with straight lines.
function rideWay(THREE, r) {
  const start = [r.from.x, levelOf(r.from.level), r.from.z], land = [r.to.x, levelOf(r.to.level), r.to.z];
  if (r.kind === "climb" && r.ladder) {
    // Up the ladder's face, a little out from the rungs, then over the top and onto the platform.
    const B = V3(THREE, r.ladder.bottom), T = V3(THREE, r.ladder.top), d = T.clone().sub(B).normalize(), up = new THREE.Vector3(0, 1, 0);
    const out = up.clone().addScaledVector(d, -d.dot(up)).normalize().multiplyScalar(.2);
    const flat = new THREE.Vector3(d.x, 0, d.z).normalize();
    const at = s => B.clone().addScaledVector(d, s).add(out).toArray();
    const len = T.distanceTo(B);
    return { pts: [start, at(.3), at(len * .5), at(len - .2), T.clone().addScaledVector(flat, .35).add(new THREE.Vector3(0, .1, 0)).toArray(), land], smooth: true };
  }
  if (r.kind === "slide" && r.board) {
    const A = V3(THREE, r.board.top), Z = V3(THREE, r.board.bottom), d = Z.clone().sub(A).normalize();
    return { pts: [start, A.clone().add(new THREE.Vector3(0, .1, 0)).toArray(), Z.clone().addScaledVector(d, -.2).add(new THREE.Vector3(0, .2, 0)).toArray()], smooth: true };
  }
  if (r.kind === "slide") return { pts: r.curve.map(p => [p[0], p[1] + .12, p[2]]), smooth: true };
  if (r.kind === "steps") return { pts: [start, ...r.steps, land], smooth: false };
  if (r.kind === "lift") return { pts: [start, ...r.path, land], smooth: false };
  if (r.kind === "zip") {
    // From where he stands, up to the wire's high end, along it, and off a little before its low end.
    const a = V3(THREE, r.wire.a), b = V3(THREE, r.wire.b), hang = new THREE.Vector3(0, -KID_HANG, 0);
    return { pts: [start, a.clone().lerp(b, .03).add(hang).toArray(), a.clone().lerp(b, .96).add(hang).toArray()], smooth: false };
  }
  if (r.kind === "bounce") return { pts: [start, r.tramp, land], smooth: false };
  return { pts: r.path || r.curve, smooth: true };
}

// Starts a ride for a brother: from wherever he stands (a step from the circle's middle) along the ride's way.
export function startRide(THREE, k, r) {
  if (r.kind === "coaster") {
    // The car waits at the station: a hop in, then off round the loop; every station ahead is a stop, and the
    // ride ends at the one he means to get off at (or, at the latest, back at the main station).
    const s0 = CL.stationS[r.board.id];
    const stops = COASTER.stations.map(st => ({ st, dist: ((CL.stationS[st.id] - s0) % CL.L + CL.L) % CL.L }))
      .map(x => (x.dist < .5 ? { ...x, dist: CL.L } : x)).filter(x => x.st !== r.board || x.st.id === "main").sort((a, b) => a.dist - b.dist);
    k.ride = { r, phase: "board", from: k.pos.clone(), t: 0, s: s0, d: 0, stops, exit: r.exit.id, frame: "back_stand", flip: 1 };
    k.path = [];
    return;
  }
  const { pts, smooth } = rideWay(THREE, r);
  const P = pts.map(p => V3(THREE, p));
  if (k.pos.distanceTo(P[0]) > .05) P.unshift(k.pos.clone());
  let curve;
  if (smooth) curve = new THREE.CatmullRomCurve3(P, false, "centripetal");
  else { curve = new THREE.CurvePath(); for (let i = 1; i < P.length; i++) if (P[i].distanceTo(P[i - 1]) > 1e-4) curve.add(new THREE.LineCurve3(P[i - 1], P[i])); }
  curve.updateArcLengths();
  k.ride = { r, curve, pts: P, t: 0, frame: r.kind === "climb" || r.kind === "steps" ? "back_stand" : "stand", flip: 1 };
  k.path = [];
}

// How far along its way a ride is, from how much of its time has gone: a slide starts slow and gets faster, a
// zipline and the cup speed up and slow down at the end, the rest go at one pace.
const EASE = { slide: p => Math.pow(p, 1.7), zip: p => p * p * (3 - 2 * p), lift: p => p * p * (3 - 2 * p) };
const HOP = { slide: .35, zip: .3 };
const BOUNCES = [[.42, 1.0], [.48, 1.9], [.54, 3.0]];     // [seconds, height] of each bounce on the trampoline

// One frame of a ride. Returns true when it is over and the brother stands at its far end.
// One frame on the roller coaster.
function stepCoaster(THREE, k, dt, levelY) {
  const R = k.ride, C = CL, seat = () => C.curve.getPointAt(((R.s % C.L) + C.L) % C.L / C.L).add(new THREE.Vector3(0, .25, 0));
  const hop = (to, then) => {
    R.t += dt; const q = Math.min(1, R.t / .5);
    k.pos.copy(R.from).lerp(to, q); k.pos.y += Math.sin(q * Math.PI) * .6;
    if (q >= 1) then();
  };
  if (R.phase === "board") { hop(seat(), () => { R.phase = "run"; }); return false; }
  if (R.phase === "off") {
    const st = R.at, to = new THREE.Vector3(st.off[0], levelY(st.level), st.off[1]);
    let done = false;
    hop(to, () => { done = true; });
    if (!done) return false;
    k.pos.copy(to); k.level = st.level; k.ride = null;
    return true;
  }
  if (R.phase === "stop") {
    R.wait -= dt;
    k.pos.copy(seat());
    if (R.exit === R.at.id) { R.phase = "off"; R.t = 0; R.from = k.pos.clone(); }
    else if (R.wait <= 0) { R.phase = "run"; R.at = null; }
    return false;
  }
  // Running: pulled up the lift hill slowly, then as fast as the drop from the top allows, braking into a stop.
  const here = ((R.s % C.L) + C.L) % C.L, p = seat();
  const onLift = C.lift[0] <= C.lift[1] ? here >= C.lift[0] && here < C.lift[1] : here >= C.lift[0] || here < C.lift[1];
  let v = onLift ? 2.6 : Math.min(12, 2.2 + Math.sqrt(2 * 9.8 * Math.max(0, C.top - p.y)) * .75);
  const next = R.stops[0];
  if (next) v = Math.min(v, 1.2 + (next.dist - R.d) * 1.1);
  R.s += v * dt; R.d += v * dt;
  k.pos.copy(seat());
  const t = C.curve.getTangentAt(((R.s % C.L) + C.L) % C.L / C.L);
  if (Math.hypot(t.x, t.z) > .02) k.heading = Math.atan2(-t.x, -t.z);
  R.speed = v;
  if (next && R.d >= next.dist) {
    R.stops.shift(); R.s += next.dist - R.d; R.d = next.dist; R.at = next.st;
    if (next.st.id === R.exit || next.st.id === "main") { R.phase = "off"; R.t = 0; R.from = seat(); }
    else { R.phase = "stop"; R.wait = 3; }
  }
  return false;
}

export function stepRide(THREE, k, dt, levelY) {
  if (k.ride.r.kind === "coaster") return stepCoaster(THREE, k, dt, levelY);
  const R = k.ride, r = R.r;
  R.t += dt;
  const p = Math.min(1, R.t / r.time);
  const land = new THREE.Vector3(r.to.x, levelY(r.to.level), r.to.z);
  const faceAlong = (ax, az) => { if (Math.hypot(ax, az) > .02) k.heading = Math.atan2(-ax, -az); };
  if (p < 1) {
    if (r.kind === "bounce") {
      // Three bounces, each higher than the last, then a leap in an arc to the far spot.
      const T = V3(THREE, r.tramp), leap = r.time - BOUNCES.reduce((s, b) => s + b[0], 0);
      let t = R.t;
      R.frame = "stand"; R.flip = 1;
      if (t < .2 && k.pos.distanceTo(T) > .05) { k.pos.lerp(T, .3); return false; }       // onto the middle first
      for (const [d, h] of BOUNCES) {
        if (t < d) { const u = t / d; k.pos.copy(T); k.pos.y += 4 * h * u * (1 - u); return false; }
        t -= d;
      }
      const u = Math.min(1, t / leap);
      k.pos.copy(T).lerp(land, u); k.pos.y += 4 * 2.2 * u * (1 - u);
      faceAlong(land.x - T.x, land.z - T.z);
      return false;
    }
    if (r.kind === "steps") {
      // A hop from each step up to the next.
      const P = R.pts, n = P.length - 1, f = p * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
      k.pos.copy(P[i]).lerp(P[i + 1], u);
      k.pos.y += Math.sin(u * Math.PI) * .5;
      R.frame = u < .55 ? "back_walk" : "back_stand"; R.flip = i % 2 ? -1 : 1;
      faceAlong(P[n].x - P[0].x, P[n].z - P[0].z);
      return false;
    }
    const s = (EASE[r.kind] || (q => q))(p);
    const at = R.curve.getPointAt(s), tan = R.curve.getTangentAt(s);
    k.pos.copy(at);
    if (r.kind === "zip" || r.kind === "chute") {
      // Swinging from side to side: a little on the wire, more under the umbrella, settling as he arrives.
      const side = new THREE.Vector3(-tan.z, 0, tan.x);
      if (side.lengthSq() > 1e-6) k.pos.addScaledVector(side.normalize(), Math.sin(R.t * (r.kind === "zip" ? 4.5 : 2.6)) * (r.kind === "zip" ? .14 : .5) * (1 - p * .8));
    }
    if (r.kind === "climb" || r.kind === "lift") {
      // Facing the ladder (or the counter), not the way the way turns at its top.
      const a = R.pts[0], b = R.pts[R.pts.length - 1];
      faceAlong(b.x - a.x, b.z - a.z);
      if (r.kind === "climb") {
        // Hand over hand: his back to us, the picture swapping and mirroring in time with the climb.
        const beat = Math.floor(R.t / .2) % 4;
        R.frame = beat % 2 ? "back_walk" : "back_stand"; R.flip = beat === 3 ? -1 : 1;
      } else R.frame = "back_stand";
    } else { faceAlong(tan.x, tan.z); R.frame = "stand"; R.flip = 1; }
    return false;
  }
  // The hop off the end (slides, ziplines), then he stands at the landing spot on his new level.
  const hop = HOP[r.kind] || 0;
  const end = r.kind === "bounce" ? land.clone() : R.curve.getPointAt(1);
  const q = hop ? Math.min(1, (R.t - r.time) / hop) : 1;
  k.pos.copy(end).lerp(land, q);
  k.pos.y += Math.sin(q * Math.PI) * .5;
  R.frame = "stand";
  if (q < 1) return false;
  k.pos.copy(land);
  k.level = r.to.level;
  k.ride = null;
  return true;
}

/* ---------------- sounds, made on the spot ---------------- */
let actx = null;
export function rideSound(kind, muted) {
  if (muted) return;
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime, out = actx.createGain();
    out.connect(actx.destination);
    const noise = (len, type, f0, f1, peak) => {
      // Noise through a filter that sweeps: a whoosh, or the wind.
      const buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
      const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      src.buffer = buf; f.type = type; f.Q.value = 1.2;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .15); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      src.connect(f).connect(g).connect(out); src.start(t);
    };
    const notes = (n, gap, f0, semis, type, peak, len) => {
      for (let i = 0; i < n; i++) {
        const o = actx.createOscillator(), g = actx.createGain(), at = t + i * gap;
        o.type = type; o.frequency.value = f0 * Math.pow(2, i * semis / 12);
        g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + .01); g.gain.exponentialRampToValueAtTime(.0001, at + len);
        o.connect(g).connect(out); o.start(at); o.stop(at + len + .03);
      }
    };
    if (kind === "slide") noise(1.4, "bandpass", 2400, 400, .35);
    else if (kind === "coaster") notes(10, .3, 700, 0, "square", .04, .03);          // the lift chain's clack, clack
    else if (kind === "zip") {
      // The trolley's wheel singing along the wire, higher and higher.
      noise(4, "bandpass", 900, 2600, .22);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(420, t + 3.5);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.04, t + .3); g.gain.exponentialRampToValueAtTime(.0001, t + 3.8);
      o.connect(g).connect(out); o.start(t); o.stop(t + 3.9);
    } else if (kind === "chute") noise(4.5, "lowpass", 700, 250, .25);
    else if (kind === "bounce") {
      // Boing, boing, boing: each a quick swoop up.
      [0, .42, .9].forEach((at, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(160 + i * 40, t + at); o.frequency.exponentialRampToValueAtTime(520 + i * 120, t + at + .22);
        g.gain.setValueAtTime(.0001, t + at); g.gain.exponentialRampToValueAtTime(.3, t + at + .02); g.gain.exponentialRampToValueAtTime(.0001, t + at + .3);
        o.connect(g).connect(out); o.start(t + at); o.stop(t + at + .32);
      });
    } else if (kind === "lift") notes(12, .25, 900, 0, "square", .05, .04);       // the pulley's click, click, click
    else if (kind === "steps") notes(4, .5, 140, 2, "triangle", .3, .16);         // a thump on each pile of books
    else notes(8, .38, 330, 12 / 7, "triangle", .18, .12);                         // climbing: wooden knocks going up the scale
  } catch { /* no sound on this device */ }
}
