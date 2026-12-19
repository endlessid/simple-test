// The Flesh, round 05: steam, flame, drops and a few sounds. Small on purpose.
import * as THREE from '../vendor/three.module.js';

const CFG = {
  steam: { size: 0.75, count: 120, colour: [0.88, 0.86, 0.82], life: 1.6, alpha: 0.6 },
  spark: { size: 0.16, count: 140 },
  flame: [1, 0.55, 0.15], drop: [0.5, 0.08, 0.08],
};

export function createFx(scene) {
  const dot = document.createElement('canvas'); dot.width = dot.height = 64;
  const g = dot.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const sprite = new THREE.CanvasTexture(dot);

  // A fixed pool of soft dots. Each has a place, a speed, a colour and a life.
  function pool(count, size, blending) {
    const pos = new Float32Array(count * 3).fill(-99), col = new Float32Array(count * 4), live = new Array(count).fill(null);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending }));
    points.frustumCulled = false; scene.add(points);
    let next = 0;
    return {
      emit(p, v, rgb, life, alpha = 1, gravity = 0) {
        const i = next = (next + 1) % count;
        live[i] = { v, life, full: life, alpha, gravity };
        pos.set([p.x, p.y, p.z], i * 3); col.set([...rgb, alpha], i * 4);
      },
      step(dt) {
        for (let i = 0; i < count; i++) {
          const q = live[i]; if (!q) continue;
          q.life -= dt; q.v.y -= q.gravity * dt;
          pos[i * 3] += q.v.x * dt; pos[i * 3 + 1] += q.v.y * dt; pos[i * 3 + 2] += q.v.z * dt;
          col[i * 4 + 3] = q.alpha * Math.max(0, q.life / q.full);
          if (q.life <= 0 || pos[i * 3 + 1] < 0) { live[i] = null; pos[i * 3 + 1] = -99; }
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      },
    };
  }
  const soft = pool(CFG.steam.count, CFG.steam.size, THREE.NormalBlending), sparks = pool(CFG.spark.count, CFG.spark.size, THREE.AdditiveBlending);
  const drops = pool(40, 0.07, THREE.NormalBlending);
  // seeded, so a headless run draws the same puff every time
  let seed = 7;
  const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rnd = (a = 1) => (random() - 0.5) * 2 * a;

  // ---- sound: three or four noises made in code, started by the first click
  let ac = null, noise = null;
  function tone({ freq = 400, to = freq, dur = 0.2, gain = 0.25, pure = false, q = 1 }) {
    if (!ac) return;
    const t = ac.currentTime, out = ac.createGain();
    out.gain.setValueAtTime(gain, t); out.gain.exponentialRampToValueAtTime(0.001, t + dur); out.connect(ac.destination);
    let src;
    if (pure) { src = ac.createOscillator(); src.frequency.setValueAtTime(freq, t); src.frequency.exponentialRampToValueAtTime(to, t + dur); src.connect(out); }
    else { src = ac.createBufferSource(); src.buffer = noise; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); src.connect(f).connect(out); }
    src.start(t); src.stop(t + dur);
  }
  const SOUNDS = {
    fire: () => { tone({ freq: 300, to: 1200, dur: 0.4, q: 0.7 }); tone({ freq: 500, to: 80, dur: 0.6, gain: 0.3, q: 0.6 }); },
    sizzle: () => { tone({ freq: 5000, to: 2500, dur: 1.4, gain: 0.16, q: 0.6 }); tone({ freq: 300, to: 90, dur: 0.5, q: 1 }); },
    swing: () => tone({ freq: 1800, to: 500, dur: 0.18, gain: 0.14, q: 2 }),
    cut: () => { tone({ freq: 140, to: 60, dur: 0.22, gain: 0.35, pure: true }); tone({ freq: 500, to: 200, dur: 0.1, gain: 0.14, q: 2 }); },
  };

  return {
    say: () => {},                       // the harness puts its on-screen message here
    // a puff that hides whatever is changing behind it
    steam(p, n = 12, spread = 0.2) {
      for (let i = 0; i < n; i++) soft.emit({ x: p.x + rnd(spread), y: p.y + rnd(spread * 2.2), z: p.z + rnd(spread) }, { x: rnd(0.25), y: 0.35 + random() * 0.5, z: rnd(0.25) }, CFG.steam.colour, CFG.steam.life * (0.6 + random() * 0.6), CFG.steam.alpha);
    },
    // a short burst from a to b
    flame(a, b) {
      for (let i = 0; i < 46; i++) { const k = random(), s = 0.05 + k * 0.3;
        sparks.emit({ x: a.x + (b.x - a.x) * k + rnd(s), y: a.y + (b.y - a.y) * k + rnd(s), z: a.z + (b.z - a.z) * k + rnd(s) }, { x: (b.x - a.x) * 0.8 + rnd(0.5), y: 0.4 + rnd(0.5), z: (b.z - a.z) * 0.8 + rnd(0.5) }, CFG.flame, 0.25 + random() * 0.3, 0.9); }
    },
    drops(p, n = 5) { for (let i = 0; i < n; i++) drops.emit({ x: p.x, y: p.y, z: p.z }, { x: rnd(0.8), y: random() * 1.2, z: rnd(0.8) }, CFG.drop, 0.9, 1, 7); },
    step(dt) { soft.step(dt); sparks.step(dt); drops.step(dt); },
    sound(name) { SOUNDS[name]?.(); },
    // browsers only allow sound after a click or a key
    wake() {
      if (ac) return;
      try { ac = new AudioContext(); } catch { return; }
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    },
  };
}
