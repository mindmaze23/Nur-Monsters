/* The home amusement park (docs/superpowers/specs/2026-12-26-home-amusement-park-design.md): high places a brother
   can walk on (platforms), and the rides that take him up to them and down again. Everything is in the giant
   house's own metres (kids/visit.js: the parents' model times GIANT). Adding a ride is a row in RIDES plus, if it is
   a new kind of thing, a builder in BUILD. The rides are drawn in code, bright and blocky like the house. */

// A platform is a flat top a brother walks on. Things standing on it (the marker holder) are found from the house's
// own boxes; flat ones (papers, pencils lying down) are walked over.
export const PLATFORMS = [
  { id: "dining-table", y: 3.74, x0: 7.7, x1: 21.9, z0: 15.6, z1: 21.2 },
  { id: "bunk-top", y: 7.68, x0: 22.58, x1: 27.42, z0: 53.68, z1: 63.36 },
];

// A ride goes from a circle on one level (null = the floor) to a spot on another. `path` is the way the brother
// travels, from the circle to the far end; `land` is where he stands when it is over. `cam` is where the camera
// watches from (theta as in visit.js: the camera sits at sin/cos of it from the brother). `block` is floor the ride
// stands on, which nobody walks through.
export const RIDES = [
  {
    id: "pencil-ladder", kind: "climb", build: "pencilLadder", from: { level: null, x: 4.3, z: 18.4 }, to: { level: "dining-table", x: 9.2, z: 18.4 },
    time: 3.2, cam: { theta: -.75, back: 6, up: 1.6 },
    ladder: { bottom: [5.05, 0, 18.4], top: [7.85, 4.05, 18.4], width: 1.5 },
    block: [[4.9, 17.5, 5.9, 19.3]],
  },
  {
    id: "ruler-slide", kind: "slide", build: "rulerSlide", from: { level: "dining-table", x: 20.3, z: 17.0 }, to: { level: null, x: 29.8, z: 17.0 },
    time: 2.2, cam: { theta: .3, back: 7, up: 2 },
    ruler: { top: [21.5, 3.82, 17.0], bottom: [28.7, .12, 17.0], width: 1.6 },
    block: [[26.4, 16.1, 28.7, 17.9]],
  },
  {
    // The bunk bed's own ladder.
    id: "bunk-ladder", kind: "climb", build: null, from: { level: null, x: 29.9, z: 59.4 }, to: { level: "bunk-top", x: 26.4, z: 59.4 },
    time: 3.6, cam: { theta: Math.PI / 2 + .55, back: 6, up: 1.4 },
    path: [[29.9, 0, 59.4], [29.15, .2, 59.4], [29.05, 3, 59.4], [29.0, 6.4, 59.4], [28.4, 7.95, 59.4], [27.5, 7.72, 59.4], [26.4, 7.68, 59.4]],
  },
  {
    id: "bunk-slide", kind: "slide", build: "spiralSlide", from: { level: "bunk-top", x: 26.3, z: 55.3 }, to: { level: null, x: 23.2, z: 52.0 },
    time: 3.2, cam: { theta: 2.75, back: 7.5, up: 1.6 },
    // Out over the narrow way beside the bed, round to the north and down along the wall to the door's side.
    curve: [[26.3, 7.7, 55.3], [28.3, 7.2, 55.5], [29.6, 6.0, 54.7], [29.95, 4.7, 53.4], [29.1, 3.4, 52.35], [27.5, 2.1, 51.95], [25.9, .85, 52.0], [24.3, .1, 52.0]],
    pole: [29.95, 53.3],
    block: [[29.75, 53.1, 30.15, 53.5]],
  },
];

const V3 = (THREE, a) => new THREE.Vector3(a[0], a[1], a[2]);

/* ---------------- building the rides ---------------- */
export function buildPark({ THREE, scene, texture }) {
  const mat = (hex, kind) => new THREE.MeshStandardMaterial(kind ? { color: 0xffffff, map: texture(hex, kind), roughness: .85 } : { color: hex, roughness: .7 });
  const group = new THREE.Group();
  scene.add(group);
  const add = (mesh, shadow = true) => { mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  // A stick between two points: a box or an n-sided rod, turned to lie along a-b.
  const rod = (a, b, r, m, sides = 6) => {
    const d = b.clone().sub(a), len = d.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, sides), m);
    mesh.position.copy(a).addScaledVector(d, .5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return mesh;
  };
  const CRAYONS = [0xff5a5a, 0xffa53a, 0xffe14d, 0x5ad16b, 0x4fa8ff, 0xb06bff];

  const BUILD = {
    // Two giant pencils leaning on the table, crayons for rungs: erasers on the floor, sharpened tips at the top.
    pencilLadder(r) {
      const B = V3(THREE, r.ladder.bottom), T = V3(THREE, r.ladder.top), d = T.clone().sub(B).normalize();
      const yellow = mat(0xffc83a, "plain"), pink = mat(0xff8fb1), metal = mat(0xc7ccd1), wood = mat(0xf1c98b, "wood"), lead = mat(0x3b3b44);
      for (const side of [-1, 1]) {
        const off = new THREE.Vector3(0, 0, side * r.ladder.width / 2);
        const b = B.clone().add(off), t = T.clone().add(off).addScaledVector(d, .3);
        add(rod(b, b.clone().addScaledVector(d, .35), .22, pink));
        add(rod(b.clone().addScaledVector(d, .35), b.clone().addScaledVector(d, .6), .23, metal, 12));
        add(rod(b.clone().addScaledVector(d, .6), t, .22, yellow));
        const cone = new THREE.Mesh(new THREE.ConeGeometry(.22, .55, 6), wood);
        cone.position.copy(t).addScaledVector(d, .275); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); add(cone);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 6), lead);
        tip.position.copy(t).addScaledVector(d, .55 + .09); tip.quaternion.copy(cone.quaternion); add(tip);
      }
      const len = T.distanceTo(B);
      for (let s = .75, i = 0; s < len - .1; s += .55, i++) {
        const p = B.clone().addScaledVector(d, s);
        add(rod(p.clone().add(new THREE.Vector3(0, 0, -r.ladder.width / 2)), p.clone().add(new THREE.Vector3(0, 0, r.ladder.width / 2)), .09, mat(CRAYONS[i % CRAYONS.length]), 8));
      }
    },
    // A wooden ruler from the table's edge to the floor, with its marks and two red rails.
    rulerSlide(r) {
      const A = V3(THREE, r.ruler.top), Z = V3(THREE, r.ruler.bottom), d = Z.clone().sub(A), len = d.length();
      const c = document.createElement("canvas"); c.width = 256; c.height = 32;
      const g = c.getContext("2d");
      g.fillStyle = "#f4d26a"; g.fillRect(0, 0, 256, 32);
      g.fillStyle = "#3a2a1a";
      for (let i = 0; i <= 64; i++) g.fillRect(i * 4, 0, 1, i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
      const board = new THREE.Mesh(new THREE.BoxGeometry(len, .14, r.ruler.width), [mat(0xe9c35a), mat(0xe9c35a), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }), mat(0xe9c35a), mat(0xe9c35a), mat(0xe9c35a)]);
      board.position.copy(A).addScaledVector(d, .5);
      board.rotation.z = Math.atan2(d.y, d.x);
      add(board);
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, .3, .12), mat(0xff5a5a));
        rail.position.copy(board.position).add(new THREE.Vector3(0, .17, side * (r.ruler.width / 2 - .06)));
        rail.rotation.z = board.rotation.z;
        add(rail);
      }
    },
    // A candy-striped trough along a curve, held up by one pole.
    spiralSlide(r) {
      const curve = new THREE.CatmullRomCurve3(r.curve.map(p => V3(THREE, p)), false, "centripetal");
      const N = 90, half = .7, wall = .38, up = new THREE.Vector3(0, 1, 0);
      const shape = [[-half, wall], [-half, 0], [half, 0], [half, wall]];
      const pos = [], col = [], idx = [];
      const A = new THREE.Color(0xff5a8a), B = new THREE.Color(0xffd23f);
      for (let i = 0; i <= N; i++) {
        const t = i / N, p = curve.getPointAt(t), tan = curve.getTangentAt(t);
        const side = new THREE.Vector3().crossVectors(tan, up).normalize();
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
    },
  };

  // The circle at the start of every ride, with an arrow bobbing over it: up for the ones that climb, down for the rest.
  const ringGeo = new THREE.RingGeometry(.7, .95, 40), arrowGeo = new THREE.ConeGeometry(.32, .6, 4);
  const marks = [];
  const levelY = id => (id ? PLATFORMS.find(p => p.id === id).y : 0);
  for (const r of RIDES) {
    if (r.build) BUILD[r.build](r);
    const y = levelY(r.from.level);
    const goesUp = levelY(r.to.level) > y;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: goesUp ? 0x4fd1ff : 0xff6fa8, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(r.from.x, y + .05, r.from.z);
    ring.userData.ride = r.id;
    const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: goesUp ? 0x4fd1ff : 0xff6fa8 }));
    if (!goesUp) arrow.rotation.x = Math.PI;
    arrow.userData.ride = r.id;
    group.add(ring, arrow);
    marks.push({ r, ring, arrow, y });
  }
  // Invisible lids on the platforms, for taps.
  const picks = PLATFORMS.map(p => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set((p.x0 + p.x1) / 2, p.y + .01, (p.z0 + p.z1) / 2);
    m.userData.level = p.id;
    scene.add(m);
    return m;
  });
  return {
    picks, marks: marks.flatMap(m => [m.ring, m.arrow]),
    update(now) {
      for (const m of marks) {
        m.arrow.position.set(m.r.from.x, m.y + 2.1 + Math.sin(now * 3) * .18, m.r.from.z);
        m.arrow.rotation.y = now * 1.5;
        m.ring.material.opacity = .55 + Math.sin(now * 3) * .3;
      }
    },
  };
}

/* ---------------- riding ---------------- */
// The way a ride goes, as a curve: given for a slide, worked out from the ladder for a climb (up its face, a little
// out from the rungs, then over the top and onto the platform).
function rideCurve(THREE, r) {
  let pts;
  if (r.path) pts = r.path;
  else if (r.curve) pts = r.curve.map(p => [p[0], p[1] + .12, p[2]]);
  else if (r.ladder) {
    const B = V3(THREE, r.ladder.bottom), T = V3(THREE, r.ladder.top), d = T.clone().sub(B).normalize();
    const n = new THREE.Vector3(-d.y, d.x, 0).multiplyScalar(.2);    // out of the ladder's face, towards the climber
    const at = s => B.clone().addScaledVector(d, s).add(n);
    const len = T.distanceTo(B), top = r.to;
    pts = [[r.from.x, 0, r.from.z], ...[.3, len * .5, len - .2].map(s => at(s).toArray()), [T.x + .35, T.y + .1, T.z], [top.x, PLATFORMS.find(p => p.id === top.level).y, top.z]];
  } else if (r.ruler) {
    const A = r.ruler.top, Z = r.ruler.bottom;
    pts = [[r.from.x, A[1] - .08, r.from.z], [A[0], A[1] + .1, A[2]], [Z[0] - .2, Z[1] + .2, Z[2]]];
  }
  return new THREE.CatmullRomCurve3(pts.map(p => V3(THREE, p)), false, "centripetal");
}

// Starts a ride for a brother: from wherever he stands (a step from the circle's middle) along the ride's way.
export function startRide(THREE, k, r) {
  const curve = rideCurve(THREE, r);
  const first = curve.points[0];
  if (k.pos.distanceTo(first) > .05) curve.points.unshift(k.pos.clone());
  curve.updateArcLengths();
  k.ride = { r, curve, t: 0, landFrom: null, frame: r.kind === "climb" ? "back_stand" : "stand", flip: 1 };
  k.path = [];
}

// One frame of a ride. Returns true when it is over and the brother stands at its far end.
export function stepRide(THREE, k, dt, levelY) {
  const R = k.ride, r = R.r;
  R.t += dt;
  const hop = r.kind === "slide" ? .35 : 0;           // a slide ends in a little hop off its end
  const p = Math.min(1, R.t / r.time);
  if (p < 1) {
    // Climbing goes at one pace; a slide starts slow and gets faster.
    const s = r.kind === "slide" ? Math.pow(p, 1.7) : p;
    const at = R.curve.getPointAt(s), tan = R.curve.getTangentAt(s);
    k.pos.copy(at);
    if (Math.hypot(tan.x, tan.z) > .05) k.heading = Math.atan2(-tan.x, -tan.z);
    if (r.kind === "climb") {
      // Hand over hand: his back to us, the picture swapping and mirroring in time with the climb.
      const beat = Math.floor(R.t / .2) % 4;
      R.frame = beat % 2 ? "back_walk" : "back_stand"; R.flip = beat === 3 ? -1 : 1;
      // Facing the ladder, not the way the curve turns at its top.
      if (r.ladder || r.path) { const a = R.curve.points[0], b = R.curve.points[R.curve.points.length - 1]; k.heading = Math.atan2(-(b.x - a.x), -(b.z - a.z)); }
    } else { R.frame = "stand"; R.flip = 1; }
    return false;
  }
  // The hop off the end (slides), then he stands at the landing spot on his new level.
  const end = R.curve.getPointAt(1), land = new (end.constructor)(r.to.x, levelY(r.to.level), r.to.z);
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
    if (kind === "slide") {
      // A whoosh: noise through a filter that sweeps down.
      const len = 1.4, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
      const src = actx.createBufferSource(), f = actx.createBiquadFilter();
      src.buffer = buf; f.type = "bandpass"; f.Q.value = 1.2;
      f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(400, t + len);
      out.gain.setValueAtTime(.0001, t); out.gain.exponentialRampToValueAtTime(.35, t + .15); out.gain.exponentialRampToValueAtTime(.0001, t + len);
      src.connect(f).connect(out); src.start(t);
    } else {
      // Climbing: little wooden knocks going up the scale.
      for (let i = 0; i < 8; i++) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "triangle"; o.frequency.value = 330 * Math.pow(2, i / 7);
        g.gain.setValueAtTime(.0001, t + i * .38); g.gain.exponentialRampToValueAtTime(.18, t + i * .38 + .01); g.gain.exponentialRampToValueAtTime(.0001, t + i * .38 + .12);
        o.connect(g).connect(out); o.start(t + i * .38); o.stop(t + i * .38 + .15);
      }
    }
  } catch { /* no sound on this device */ }
}
