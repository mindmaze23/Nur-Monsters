// A monster acts out its monologue: it breathes while it waits, bobs along with its voice while it talks, and at
// the right sentence bows, hops, spins or shakes and throws stars, notes or lava. Shared by AR (ar.html) and the game.
//
// const actor = createActor({ THREE, root, model, clips, voice, analyser, cues, acts, height });
// actor.update(dt) every frame. The script follows voice.currentTime, so restarting the voice restarts the acting.
// actor.setAnalyser(node) hands it the analyser later: browsers start Web Audio only after a touch.
// actor.setVoice(voice, analyser, cues) switches to another recording of the monologue (the one to Emil).
//
// - root: the group the monster stands in; effects are added to it, in its units.
// - model: the loaded scene (gltf.scene). clips: gltf.animations. Models rigged by tools/ar/rig.py carry the
//   moves idle, talk, bow, hop, spin and shake; a model without them gets the same moves by moving it whole.
//   A rig with a mouth also has the bones "jaw" and "lip": the mouth opens and shuts with the voice.
// - voice: the <audio> of the monologue. analyser: a Web Audio AnalyserNode fed by it (optional).
// - cues: when each sentence starts, in seconds (media/ar/cues.js). acts: the monster's script (media/ar/acts.js):
//   [{ at: sentence, after: seconds, move: "bow", fx: "stars", times: 3, every: 0.45 }].
// - height: how tall the monster stands in root's units, so effects come out of its head.

const MOVES = ["bow", "hop", "spin", "shake"];

export function createActor({ THREE, root, model, clips = [], voice, analyser = null, cues = [], acts = [], height = 1 }) {
  const fx = makeEffects(THREE, root, height);
  const rigged = MOVES.every(m => clips.some(c => c.name === m));
  const mixer = rigged ? new THREE.AnimationMixer(model) : null;
  const action = name => mixer.clipAction(clips.find(c => c.name === name));
  let idle, talk, oneShot = null;
  if (rigged) {
    idle = action("idle").play();
    talk = action("talk").play();
    talk.setEffectiveWeight(0);
    mixer.addEventListener("finished", e => {
      if (e.action !== oneShot) return;
      e.action.fadeOut(0.2);
      oneShot = null;
    });
  }

  // The mouth: the jaw drops by its "drop" (set by tools/ar/rig.py) and the lip lifts a third of that.
  const jaw = model.getObjectByName("jaw"), lip = model.getObjectByName("lip");
  const drop = jaw?.userData?.drop || 0;
  const jawY = jaw?.position.y, lipY = lip?.position.y;
  let open = 0;

  // Unrigged models move whole; keep their rest pose to return to.
  const rest = { y: model.position.y, ry: model.rotation.y, rx: model.rotation.x, s: model.scale.clone() };
  let move = null;   // { name, t, length }

  const lengths = { bow: 1.6, hop: 0.8, spin: 1.2, shake: 0.8, breakup: 2.2 };
  function play(name) {
    if (name === "breakup") { move = { name, t: 0, length: lengths.breakup }; fx.burst("cubes", 18, model); return; }
    if (rigged) {
      if (oneShot) oneShot.fadeOut(0.12);
      oneShot = action(name).reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.12).play();
      oneShot.clampWhenFinished = false;
    } else move = { name, t: 0, length: lengths[name] || 1 };
  }

  // The script as a timeline of single events.
  let events = [];
  function script() {
    events = [];
    for (const a of acts) {
      const start = (cues[a.at] ?? 0) + (a.after || 0);
      for (let i = 0; i < (a.times || 1); i++) events.push({ t: start + i * (a.every || 0.5), move: a.move, fx: a.fx });
    }
    events.sort((a, b) => a.t - b.t);
  }
  script();
  let next = 0, lastT = 0;
  // Another recording of the same monologue (the one to Emil): its own voice, analyser and sentence times.
  const setVoice = (v, node, times) => { voice = v; analyser = node ?? null; cues = times || cues; script(); next = 0; lastT = 0; };

  const wave = new Float32Array(1024);
  let level = 0;
  const setAnalyser = node => { analyser = node; };
  function loudness() {
    if (!voice || voice.paused || voice.ended) return 0;
    if (!analyser) return 0.6;
    analyser.getFloatTimeDomainData(wave);
    let sum = 0;
    for (let i = 0; i < wave.length; i++) sum += wave[i] * wave[i];
    return Math.min(1, Math.sqrt(sum / wave.length) * 5);
  }

  function update(dt) {
    // Follow the voice: a restart (or a jump back) replays the script from there.
    const t = voice ? voice.currentTime : 0;
    if (t < lastT - 0.25) next = events.findIndex(e => e.t >= t) === -1 ? events.length : events.findIndex(e => e.t >= t);
    lastT = t;
    while (voice && !voice.paused && next < events.length && events[next].t <= t) {
      const e = events[next++];
      if (e.move) play(e.move);
      if (e.fx) fx.burst(e.fx, 12, model);
    }

    level += (loudness() - level) * Math.min(1, dt * 14);
    if (rigged) {
      talk.setEffectiveWeight(oneShot ? level * 0.3 : level);
      idle.setEffectiveWeight(1);
      mixer.update(dt);
      if (jaw && drop) {
        // Opens fast on a syllable and shuts a little slower, ignoring breath-level noise.
        const want = Math.max(0, Math.min(1, (loudness() - 0.08) * 1.8));
        open += (want - open) * Math.min(1, dt * (want > open ? 30 : 16));
        jaw.position.y = jawY - drop * open;
        lip.position.y = lipY + drop / 3 * open;
      }
    } else {
      // Whole-model talking: a little hop and squash with the voice.
      const k = Math.abs(Math.sin(performance.now() / 110)) * level;
      model.position.y = rest.y + k * height * 0.04;
      model.scale.set(rest.s.x * (1 + k * 0.03), rest.s.y * (1 - k * 0.03), rest.s.z * (1 + k * 0.03));
    }
    if (move) runMove(dt);
    fx.update(dt);
  }

  // Moves done in code: breakup for everyone, and the four moves for models without the rig.
  function runMove(dt) {
    move.t += dt;
    const p = Math.min(1, move.t / move.length), bell = Math.sin(p * Math.PI);
    switch (move.name) {
      case "breakup": {
        // Shrink away into flying cubes, hold, then build back up.
        const s = p < 0.25 ? 1 - p / 0.25 : p < 0.6 ? 0 : (p - 0.6) / 0.4;
        model.scale.copy(rest.s).multiplyScalar(Math.max(0.001, s));
        if (move.t > move.length * 0.6 && !move.back) { move.back = true; fx.gather("cubes", model); }
        break;
      }
      case "bow": model.rotation.x = rest.rx + bell * 0.45; break;
      case "hop": model.position.y = rest.y + bell * height * 0.35; break;
      case "spin": model.rotation.y = rest.ry + p * Math.PI * 2; break;
      case "shake": model.rotation.y = rest.ry + Math.sin(p * Math.PI * 8) * 0.2 * (1 - p); break;
    }
    if (p >= 1) {
      if (move.name === "breakup") model.scale.copy(rest.s);
      model.rotation.x = rest.rx; model.rotation.y = rest.ry;
      move = null;
    }
  }

  return { update, play, setAnalyser, setVoice, burst: (name, n) => fx.burst(name, n || 12, model) };
}

/* ---------------- effects: drawn sprites that burst out of the monster and fall away ---------------- */

const LOOKS = {
  stars: { up: 1.1, spread: 0.9, gravity: 1.4, life: 1.3, size: 0.13, from: "head" },
  sparkles: { up: 0.8, spread: 1.0, gravity: 0.4, life: 1.0, size: 0.1, from: "head" },
  hearts: { up: 0.7, spread: 0.5, gravity: -0.2, life: 1.6, size: 0.12, from: "head" },
  notes: { up: 0.6, spread: 0.6, gravity: -0.3, life: 1.6, size: 0.12, from: "head" },
  bubbles: { up: 0.5, spread: 0.5, gravity: -0.4, life: 1.8, size: 0.1, from: "middle" },
  leaves: { up: 0.6, spread: 1.0, gravity: 0.6, life: 1.8, size: 0.11, from: "head" },
  lava: { up: 1.5, spread: 0.7, gravity: 3.2, life: 1.1, size: 0.1, from: "head" },
  dust: { up: 0.2, spread: 1.2, gravity: -0.1, life: 1.0, size: 0.16, from: "feet" },
  cubes: { up: 0.9, spread: 1.6, gravity: 2.2, life: 1.2, size: 0.09, from: "middle" },
};

function makeEffects(THREE, root, height) {
  const group = new THREE.Group();
  root.add(group);
  const mats = {};
  const material = name => mats[name] ||= new THREE.SpriteMaterial({ map: drawTexture(THREE, name), transparent: true, depthWrite: false });
  let parts = [];

  function origin(look, model) {
    const box = new THREE.Box3().setFromObject(model);
    const local = v => group.worldToLocal(v.clone());
    const top = local(new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2));
    const bottom = local(new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2));
    if (look.from === "feet") return bottom;
    if (look.from === "middle") return bottom.lerp(top, 0.5);
    return bottom.lerp(top, 0.85);
  }

  function burst(name, count, model) {
    const look = LOOKS[name];
    if (!look) return;
    const at = origin(look, model);
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(material(name));
      const a = Math.random() * Math.PI * 2, r = look.spread * height * (0.4 + Math.random() * 0.6);
      s.position.copy(at);
      s.userData = {
        v: new THREE.Vector3(Math.cos(a) * r, look.up * height * (0.6 + Math.random() * 0.8), Math.sin(a) * r * 0.6),
        life: look.life * (0.8 + Math.random() * 0.4), age: 0, g: look.gravity * height, size: look.size * height * (0.7 + Math.random() * 0.6),
        home: at.clone(),
      };
      group.add(s);
      parts.push(s);
    }
  }

  // Send flying pieces back to where they came from (Kubik building himself again).
  function gather(name) {
    for (const s of parts) if (s.material === mats[name]) s.userData.back = true;
  }

  function update(dt) {
    parts = parts.filter(s => {
      const u = s.userData;
      u.age += dt;
      if (u.back) {
        s.position.lerp(u.home, Math.min(1, dt * 6));
        if (s.position.distanceTo(u.home) < height * 0.03) { group.remove(s); return false; }
      } else {
        const cube = s.material === mats.cubes;
        if (cube && u.age > u.life * 0.5) u.v.multiplyScalar(Math.max(0, 1 - dt * 4));   // cubes hang in the air
        else u.v.y -= u.g * dt;
        s.position.addScaledVector(u.v, dt);
        if (u.age > (cube ? u.life * 2.5 : u.life)) { group.remove(s); return false; }
      }
      // Materials are shared, so each piece fades by shrinking: it grows in fast and shrinks out at the end.
      const fade = u.back || s.material === mats.cubes ? 1 : Math.min(1, (u.life - u.age) / (u.life * 0.35));
      s.scale.setScalar(u.size * Math.max(0.05, fade) * Math.min(1, u.age * 8));
      return true;
    });
  }

  return { burst, gather, update };
}

// Small drawings in the site's style: warm colours, a dark brown outline, a soft highlight.
function drawTexture(THREE, name) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  g.lineJoin = "round";
  g.lineWidth = 4;
  g.strokeStyle = "#6b4a2e";
  const star = (points, outer, inner, fill) => {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer, a = -Math.PI / 2 + i * Math.PI / points;
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.closePath(); g.fillStyle = fill; g.fill(); g.stroke();
  };
  switch (name) {
    case "stars": star(5, 28, 12, "#ffd36b"); break;
    case "sparkles": star(4, 28, 7, "#fff3c4"); break;
    case "hearts":
      g.beginPath(); g.moveTo(32, 54);
      g.bezierCurveTo(6, 36, 10, 10, 32, 22); g.bezierCurveTo(54, 10, 58, 36, 32, 54);
      g.fillStyle = "#ff7fa8"; g.fill(); g.stroke(); break;
    case "notes":
      g.fillStyle = "#4a3468";
      g.beginPath(); g.ellipse(24, 46, 10, 8, -0.4, 0, Math.PI * 2); g.fill();
      g.fillRect(31, 12, 5, 34); g.fillRect(31, 12, 18, 6); break;
    case "bubbles":
      g.strokeStyle = "#7fc8f0"; g.lineWidth = 5;
      g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#ffffffcc"; g.beginPath(); g.arc(23, 22, 6, 0, Math.PI * 2); g.fill(); break;
    case "leaves":
      g.beginPath(); g.ellipse(32, 32, 26, 13, -0.7, 0, Math.PI * 2);
      g.fillStyle = "#7cbf5a"; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(14, 48); g.lineTo(50, 16); g.stroke(); break;
    case "lava":
      g.beginPath(); g.moveTo(32, 6);
      g.bezierCurveTo(50, 30, 52, 56, 32, 58); g.bezierCurveTo(12, 56, 14, 30, 32, 6);
      g.fillStyle = "#ff5f7e"; g.fill(); g.stroke();
      g.fillStyle = "#ffd0d8"; g.beginPath(); g.arc(26, 40, 5, 0, Math.PI * 2); g.fill(); break;
    case "dust": {
      const r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      r.addColorStop(0, "#f3e9d2ee"); r.addColorStop(1, "#f3e9d200");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); break;
    }
    case "cubes":
      g.fillStyle = "#2e5bd8"; g.fillRect(10, 10, 44, 44); g.strokeRect(10, 10, 44, 44);
      g.fillStyle = "#5f86ee"; g.fillRect(14, 14, 36, 10);
      g.fillStyle = "#d84a6a"; g.beginPath(); g.arc(24, 38, 5, 0, Math.PI * 2); g.arc(40, 38, 5, 0, Math.PI * 2); g.fill(); break;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
