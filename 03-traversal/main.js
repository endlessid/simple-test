import * as THREE from '../vendor/three.module.js';

// The Flesh — 03 traversal course.
// One tunnel, six stations. The growth looks like raw ox liver, part meat and
// part fungus, and feels like a wet sponge. It never disappears:
//   fire  -> it shrinks back for a while, then swells closed again
//   blade -> the cut closes and it grows back thicker
// so every station is a small timing puzzle solved with fire plus a movement
// verb (squeeze / crouch / climb / jump).
//
// Everything the player, the fireball and the sword touch is a "piece": an
// axis-aligned box whose size follows a station's state. Stations only move
// their boxes; one generic body test does the rest.

// ---------------------------------------------------------------- tunables
const CFG = {
  cell: 2, resW: 400, resH: 250,
  speed: 3.4, squeezeSpeed: 1.2, crouchSpeed: 1.8,
  stand: 1.7, crouch: 0.9, radius: 0.3, squeezeRadius: 0.14,
  step: 0.4, jump: 5.2, gravity: 18, climb: 2.0, reach: 2.2,
  mana: { max: 100, cost: 34, regen: 12 },
  heat: 0.25,           // how far from the impact point a piece still catches the heat
};

// One row of cells along x.  '.' floor  p pit  : high ceiling  h ledge  P start
const ROW = '#P..........pp.....::hhh::#';
const TYPES = { '.': [0, 2.6], P: [0, 2.6], p: [-4, 2.6], ':': [0, 4.9], h: [3, 4.9] };
const C = CFG.cell, Z0 = 2, Z1 = 4, ZC = 3;
const INFO = [
  { cell: 3, name: '1 RECOIL', verb: 'squeeze', hold: 6, gates: [0],
    real: 'A sea anemone or a snail touched: living tissue pulls back from pain.',
    does: 'The burned bulge flattens against its wall for a few seconds. One burn: squeeze past. Both: walk.',
    hd: 'One retract blend shape per bulge; collision swaps between two capsules.' },
  { cell: 6, name: '2 SHRINK', verb: 'crouch', hold: 5,
    real: 'Shrink-wrap, or bacon in a pan: heat makes it contract toward where it is attached.',
    does: 'The curtain bunches up toward the ceiling, leaves a low gap, then sags back down.',
    hd: 'One authored contraction; a single collision box rides the lower edge.' },
  { cell: 9, name: '3 SHRIVEL', verb: 'climb + crawl', hold: 9,
    real: 'A wet sponge wrung out, a mushroom on a grill: it loses its water and collapses.',
    does: 'The mound sinks to half height. Climb on and crawl over before it soaks back up. A second burn sinks it further.',
    hd: 'Two blend-shape stages plus a dry/wet material blend.' },
  { cell: 12, name: '4 TIGHTEN', verb: 'walk + jump', hold: 6,
    real: 'A tendon or squid in heat: slack strands pull taut and stiffen.',
    does: 'The slack strands over the pit pull into a firm bridge, then go slack again. It stops short: jump the rest.',
    hd: 'Cable with a slack parameter; collision switches on when taut.' },
  { cell: 16, name: '5 CLOSES BEHIND', verb: 'timing', hold: 4, gates: [0, 3], both: true,
    real: 'A throat swallowing: it opens ahead and shuts behind.',
    does: 'Two walls. The first closes behind you while you are still burning the second.',
    hd: 'Same recoil pieces as 1; the puzzle is only spacing and hold time.' },
  { cell: 20, name: '6 SWELL', verb: 'climb, twice', hold: 8,
    real: 'A blister, or a marshmallow: heat makes it puff up, and it sags as it cools.',
    does: 'The sac swells into a step up to the ledge, then slowly sinks. Not everything shrinks from fire.',
    hd: 'One inflate blend shape with a moving collision top and a timer.' },
];

let seed = 11;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const spring = (o, dt, k = 70, d = 10) => { o.vel += ((o.t - o.v) * k - o.vel * d) * dt; o.v += o.vel * dt; };
const cellAt = (x, z) => z < Z0 || z >= Z1 ? null : TYPES[ROW[Math.floor(x / C)]] || null;   // [floor, ceiling]

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setSize(CFG.resW, CFG.resH, false);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, CFG.resW / CFG.resH, 0.05, 90);
camera.rotation.order = 'YXZ';
scene.add(camera);

// ---------------------------------------------------------------- textures
function tex(draw, w = 32, h = 32, smooth = false) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'));
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false;
  return t;
}
function noise(g, r, gr, b, v) {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const n = (rnd() - .5) * v;
    g.fillStyle = `rgb(${r + n | 0},${gr + n | 0},${b + n | 0})`; g.fillRect(x, y, 1, 1);
  }
}
const T = {
  wall: tex(g => { noise(g, 104, 96, 88, 36); g.fillStyle = '#3a3532';
    for (let r = 0; r < 4; r++) { g.fillRect(0, r * 8, 32, 1); for (let x = (r % 2) * 8; x < 32; x += 16) g.fillRect(x, r * 8, 1, 8); } }),
  floor: tex(g => { noise(g, 78, 72, 66, 30); g.fillStyle = '#2c2826'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 16, 32, 1); g.fillRect(0, 0, 1, 16); g.fillRect(16, 16, 1, 16); }),
  wood: tex(g => { noise(g, 96, 62, 36, 22); g.fillStyle = 'rgba(40,22,10,.5)'; for (let x = 3; x < 32; x += 7) g.fillRect(x, 0, 1, 32); }),
  // raw ox liver, with pale fungal threads
  flesh: tex(g => { noise(g, 122, 44, 48, 34);
    for (let i = 0; i < 9; i++) { let x = rnd() * 32, y = rnd() * 32; g.fillStyle = i % 3 ? '#541820' : '#c9a89a';
      for (let s = 0; s < 22; s++) { g.fillRect((x + 32) % 32 | 0, (y + 32) % 32 | 0, 1, 1); x += rnd() * 2 - 1; y += rnd() * 2 - .6; } } }),
  white: tex(g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); }),
};

// ---------------------------------------------------------------- shaders
const shared = {
  uTime: { value: 0 }, uAmb: { value: .6 },
  uLPos: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  uLCol: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
};
const SNAP = `if (gl_Position.w > 0.) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(200., 125.) + .5) / vec2(200., 125.) * gl_Position.w;`;
const LIGHT = `
  uniform vec4 uLPos[4]; uniform vec3 uLCol[4]; uniform float uAmb;
  vec3 lighting(vec3 wp, vec3 n) {
    if (dot(n, cameraPosition - wp) < 0.) n = -n;
    vec3 acc = vec3(uAmb) * (.7 + .3 * n.y);
    for (int i = 0; i < 4; i++) {
      float r = uLPos[i].w; if (r <= 0.) continue;
      vec3 d = uLPos[i].xyz - wp; float dist = length(d);
      float a = clamp(1. - dist / r, 0., 1.);
      acc += uLCol[i] * a * a * (max(dot(n, d / max(dist, .001)), 0.) * .8 + .2);
    }
    return acc;
  }
  vec3 quant(vec3 c) { float d = fract(dot(floor(gl_FragCoord.xy), vec2(.5, .75))); return floor(c * 31. + d) / 31.; }`;
// uSear: raw -> seared crust.  uWrinkle: static creases.  uPulse: slow living swell.  uEmis: heat glow.
function mat(t, o = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, uTex: { value: t }, uPulse: { value: o.pulse || 0 }, uEmis: { value: o.emis || 0 }, uSear: { value: 0 }, uWrinkle: { value: 0 },
                uTint: { value: new THREE.Color(o.tint ?? 0xffffff) } },
    vertexShader: `uniform float uTime, uPulse, uWrinkle; varying vec2 vUv; varying vec3 vWp, vN;
      void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal);
        wp.xyz += n * (uPulse * sin(uTime * 1.6 + wp.x * 2.1 + wp.y * 3.3 + wp.z * 1.7)
                     + uWrinkle * sin(position.x * 23. + position.y * 17.) * sin(position.z * 19. + position.y * 13.));
        vWp = wp.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * wp; ${SNAP} }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uEmis, uSear; uniform vec3 uTint; varying vec2 vUv; varying vec3 vWp, vN; ${LIGHT}
      void main() { vec3 t = texture2D(uTex, vUv).rgb; t = mix(t, vec3(dot(t, vec3(.4))) * vec3(1.05, .76, .52), uSear);
        vec3 c = t * uTint * lighting(vWp, normalize(vN)) + vec3(1., .45, .1) * uEmis; gl_FragColor = vec4(quant(c), 1.); }`,
  });
}
const M = {
  wall: mat(T.wall), floor: mat(T.floor), ceil: mat(T.wall, { tint: 0x8a8480 }), wood: mat(T.wood),
  flesh: mat(T.flesh, { pulse: 0.02 }), thread: mat(T.white, { tint: 0xc9b8a0 }), steel: mat(T.white, { tint: 0x9aa0a8 }), flame: mat(T.white, { tint: 0x000000, emis: 3 }),
};
const fleshMat = () => mat(T.flesh, { pulse: 0.015 });

// ---------------------------------------------------------------- level geometry
const bufs = { wall: {}, floor: {}, ceil: {} };
function quad(name, a, b, c, d, n, uw = 1, vh = 1) {
  const B = bufs[name]; B.pos ??= []; B.nor ??= []; B.uv ??= []; B.idx ??= [];
  const i = B.pos.length / 3;
  for (const p of [a, b, c, d]) { B.pos.push(...p); B.nor.push(...n); }
  B.uv.push(0, 0, uw, 0, uw, vh, 0, vh); B.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
}
const wallX = (x, y0, y1, nx) => quad('wall', [x, y0, Z0], [x, y0, Z1], [x, y1, Z1], [x, y1, Z0], [nx, 0, 0], 1, (y1 - y0) / C);
const blobGeo = new THREE.IcosahedronGeometry(1, 2);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function add(geo, m, x, y, z, sx, sy, sz, parent = scene) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
}
const LEN = ROW.length - 2;
[...ROW].forEach((ch, i) => {
  const t = TYPES[ch]; if (!t) return;
  const [f, c] = t, x0 = i * C, x1 = x0 + C;
  quad('floor', [x0, f, Z0], [x1, f, Z0], [x1, f, Z1], [x0, f, Z1], [0, 1, 0]);
  quad('ceil', [x0, c, Z0], [x1, c, Z0], [x1, c, Z1], [x0, c, Z1], [0, -1, 0]);
  quad('wall', [x0, f, Z0], [x1, f, Z0], [x1, c, Z0], [x0, c, Z0], [0, 0, 1], 1, (c - f) / C);
  quad('wall', [x0, f, Z1], [x1, f, Z1], [x1, c, Z1], [x0, c, Z1], [0, 0, -1], 1, (c - f) / C);
  for (const d of [-1, 1]) {
    const n = TYPES[ROW[i + d]], x = d < 0 ? x0 : x1;
    if (!n) { wallX(x, f, c, -d); continue; }
    if (n[0] > f) wallX(x, f, n[0], -d);          // riser up to a higher floor
    if (n[1] < c) wallX(x, n[1], c, -d);          // drop down to a lower ceiling
  }
  // soil and pale threads near the entrance give way to walls of flesh further in
  const dens = Math.pow(i / LEN, 1.6);
  for (const wz of [Z0, Z1]) for (let k = 0; k < 3; k++) if (rnd() > dens * 1.5) {
    const th = add(boxGeo, M.thread, x0 + rnd() * C, f + rnd() * (c - f), wz, .03, .5 + rnd() * 1.1, .03); th.rotation.z = (rnd() - .5) * 1.6; }
  for (const wz of [Z0, Z1]) for (let k = 0; k < 4; k++) if (rnd() < dens) {
    const r = .2 + rnd() * .45 * (.5 + dens);
    add(blobGeo, M.flesh, x0 + rnd() * C, f + rnd() * (c - f), wz, r, r * (.7 + rnd() * .8), r * .3);
  }
  if (rnd() < dens) add(blobGeo, M.flesh, x0 + rnd() * C, c, ZC + (rnd() - .5) * 1.6, .4 + rnd() * .5, .15 + rnd() * .2, .4 + rnd() * .5);
});
for (const name in bufs) {
  const B = bufs[name], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setIndex(B.idx); scene.add(new THREE.Mesh(g, M[name]));
}
// the core: where it all grows from
const coreX = (ROW.length - 1.6) * C;
const core = add(blobGeo, M.flesh, coreX + .9, 1.9, ZC, 1.3, 2.3, 1.4);
for (let k = 0; k < 7; k++) add(blobGeo, M.flesh, coreX + .3 + rnd() * .5, rnd() * 4.5, Z0 + rnd() * 2, .5 + rnd() * .4, .5 + rnd() * .5, .5 + rnd() * .4);

// ---------------------------------------------------------------- particles (steam, embers, drops)
const PN = 260, pPos = new Float32Array(PN * 3).fill(-99), pCol = new Float32Array(PN * 3), parts = [];
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .06, vertexColors: true })); points.frustumCulled = false; scene.add(points);
let pNext = 0;
function spit(pos, n, col, speed, grav = 6) {
  for (let k = 0; k < n; k++) {
    const i = pNext = (pNext + 1) % PN;
    parts[i] = { v: new THREE.Vector3(rnd() - .5, rnd() * .9, rnd() - .5).multiplyScalar(speed), life: .6 + rnd() * .9, grav, floor: (cellAt(pos.x, pos.z) || [0])[0] };
    pPos.set([pos.x, pos.y, pos.z], i * 3); pCol.set(col, i * 3);
  }
}
function stepParts(dt) {
  for (let i = 0; i < PN; i++) { const p = parts[i]; if (!p) continue;
    p.v.y -= p.grav * dt; p.life -= dt;
    pPos[i * 3] += p.v.x * dt; pPos[i * 3 + 1] += p.v.y * dt; pPos[i * 3 + 2] += p.v.z * dt;
    if (p.life <= 0 || pPos[i * 3 + 1] < p.floor) { parts[i] = null; pPos[i * 3 + 1] = -99; } }
  pGeo.attributes.position.needsUpdate = pGeo.attributes.color.needsUpdate = true;
}
const DROP = [.6, .2, .2], EMBER = [1, .5, .1], STEAM = [.8, .78, .74];

// ---------------------------------------------------------------- pieces + stations
const pieces = [];
class Station {
  constructor(info) {
    this.info = info; this.xc = (info.cell + .5) * C; this.x0 = info.cell * C; this.jig = 0; this.thick = 0; this.own = [];
    this.build(); this.reset(); this.step(0, 0);
  }
  // a box that follows the station's state. body: blocks the player. hit: stops fire and blade.
  piece(o = {}) { const p = { x0: 0, x1: 0, z0: Z0, z1: Z1, y0: 0, y1: 0, body: true, hit: true, st: this, burn: () => {}, ...o }; this.own.push(p); pieces.push(p); return p; }
  // harm makes it grow back thicker: bulkier, and it recovers from fire sooner
  cut(p, at) { this.jig = 1; this.thick = Math.min(3, this.thick + 1); spit(at, 3, DROP, 1.2); thud(); toast('The cut closes. It grows back thicker.'); }
  press() { this.jig = Math.max(this.jig, .35); }                      // pressed, it gives like a sponge
  hot(at) { spit(at, 12, EMBER, 3); spit(at, 10, STEAM, 1.2, -1.5); sizzle(); }
  hold() { return this.info.hold * (1 - .2 * this.thick); }
  fat() { return 1 + .07 * this.thick; }
  wob(t, warn) { return 1 + (this.jig * .06 + (warn ? .03 : 0)) * Math.sin(t * 42); }
  clear() { this.thick = 0; this.reset(); }
}
// one heated value: springs open fast, holds, then swells back slowly (with a quiver as warning)
class Heat {
  constructor() { this.v = 0; this.vel = 0; this.t = 0; this.timer = 0; this.glow = 0; }
  zero() { this.v = this.vel = this.t = this.timer = this.glow = 0; }
  fire(target, hold) { this.t = target; this.timer = hold; this.glow = 1; }
  step(dt) { if (this.timer > 0 && (this.timer -= dt) <= 0) this.t = 0;
    spring(this, dt, this.t ? 60 : 5, this.t ? 9 : 4.5); this.glow = Math.max(0, this.glow - dt * .8); }
  get warn() { return this.timer > 0 && this.timer < 1.5; }
}
const shape = (m, x, y, z, sx, sy, sz) => { m.position.set(x, y, z); m.scale.set(sx, sy, sz); };
const dress = (m, dry, glow) => { m.uniforms.uSear.value = clamp(dry, 0, 1) * .55; m.uniforms.uWrinkle.value = clamp(dry, 0, 1) * .035; m.uniforms.uEmis.value = glow; };

// 1 / 5. RECOIL: a bulge on each wall; the burned one flattens against its wall, then swells back
class Recoil extends Station {
  build() {
    this.sides = [];
    for (const o of this.info.gates) for (const d of [-1, 1]) {
      const gx = this.xc + o, m = fleshMat(), s = { d, gx, m, k: new Heat(), meshes: [0, 1, 2].map(() => add(blobGeo, m, 0, 0, 0, 1, 1, 1)) };
      s.p = this.piece({ x0: gx - .6, x1: gx + .6, y1: 2.6, heat: .001, burn: at => {
        for (const q of this.sides) if (q === s || (this.info.both && q.gx === gx)) q.k.fire(1, this.hold()); this.hot(at); } });
      this.sides.push(s);
    }
  }
  reset() { for (const s of this.sides) s.k.zero(); }
  step(dt, t) {
    this.jig = Math.max(0, this.jig - dt * 3);
    for (const s of this.sides) {
      s.k.step(dt);
      const k = clamp(s.k.v, -.1, 1.15), th = Math.min(.99, .99 - (.49 - .08 * this.thick) * k), wall = s.d < 0 ? Z0 : Z1;
      if (s.d < 0) { s.p.z0 = Z0; s.p.z1 = Z0 + th; } else { s.p.z0 = Z1 - th; s.p.z1 = Z1; }
      dress(s.m, k, s.k.glow);
      // flatter means wider: the volume has to go somewhere
      s.meshes.forEach((m, i) => shape(m, s.gx, .45 + i * .85, wall, (.7 + .25 * k) * this.fat() * this.wob(t, s.k.warn), .6 + .08 * k, th * 1.08));
    }
  }
}

// 2. SHRINK: a hanging curtain that contracts up toward its root
class Shrink extends Station {
  build() {
    this.m = fleshMat(); this.k = new Heat();
    this.meshes = [0, 1, 2, 3, 4].map(() => add(blobGeo, this.m, 0, 0, 0, 1, 1, 1));
    this.p = this.piece({ x0: this.xc - .25, x1: this.xc + .25, y1: 2.6, burn: at => { this.k.fire(1, this.hold()); this.hot(at); } });
  }
  reset() { this.k.zero(); }
  step(dt, t) {
    this.jig = Math.max(0, this.jig - dt * 3); this.k.step(dt);
    const k = clamp(this.k.v, -.05, 1.1), y0 = Math.max(.05, .05 + 1.15 * k); this.p.y0 = y0; dress(this.m, k, this.k.glow);
    this.meshes.forEach((m, i) => { const sway = Math.sin(t * 1.3 + i) * .03 * (1 + k * 2);
      shape(m, this.xc + sway, (y0 + 2.75) / 2, Z0 + .2 + i * .4, (.28 + .16 * k) * this.fat() * this.wob(t, this.k.warn), (2.75 - y0) / 2 * 1.04, .27 + .04 * k); });
  }
}

// 3. SHRIVEL: a mound that collapses in two stages, then soaks back up
const MOUND = [2.3, 1.2, .85];
class Shrivel extends Station {
  build() {
    this.m = fleshMat(); this.k = new Heat();
    this.mesh = add(blobGeo, this.m, 0, 0, 0, 1, 1, 1);
    this.lumps = [0, 1, 2, 3].map(() => add(blobGeo, this.m, 0, 0, 0, 1, 1, 1));
    this.p = this.piece({ x0: this.xc - .7, x1: this.xc + .7, burn: at => { this.k.fire(Math.min(2, Math.round(this.k.t) + 1), this.hold()); this.hot(at); } });
  }
  reset() { this.k.zero(); }
  step(dt, t) {
    this.jig = Math.max(0, this.jig - dt * 3); this.k.step(dt);
    const k = clamp(this.k.v, 0, 2), h = k < 1 ? lerp(MOUND[0], MOUND[1], k) : lerp(MOUND[1], MOUND[2], k - 1);
    this.p.y1 = h; dress(this.m, k / 2 + (k > .2 ? .3 : 0), this.k.glow);
    shape(this.mesh, this.xc, h * .45, ZC, .85 * this.fat() * this.wob(t, this.k.warn), h * .62, 1.15);
    this.lumps.forEach((m, i) => shape(m, this.xc + (i % 2 ? .45 : -.45), h * .3, Z0 + .35 + (i >> 1) * 1.3, .5 * this.fat(), h * .42, .55));
  }
}

// 4. TIGHTEN: slack strands over a pit pull taut into a bridge, then go slack again
class Tighten extends Station {
  build() {
    this.m = fleshMat(); this.k = new Heat(); this.span = 2.7;
    this.strands = [0, 1, 2, 3].map(() => Array.from({ length: 7 }, () => add(boxGeo, this.m, 0, 0, 0, 1, 1, 1)));
    for (const z of [Z0 + .12, Z1 - .12]) add(blobGeo, M.flesh, this.x0 + this.span, -.15, z, .35, .4, .3);
    add(boxGeo, M.flesh, this.x0 + this.span, -.1, ZC, .12, .12, 1.7);
    this.p = this.piece({ x0: this.x0, x1: this.x0 + this.span, z0: ZC - .5, z1: ZC + .5, y1: .02, body: false, burn: at => { this.k.fire(1, this.hold()); this.hot(at); } });
  }
  reset() { this.k.zero(); }
  step(dt, t) {
    this.jig = Math.max(0, this.jig - dt * 3); this.k.step(dt);
    const k = clamp(this.k.v, -.1, 1.08); this.p.body = k > .85; this.p.y0 = -.2 - 1.15 * (1 - clamp(k, 0, 1)); dress(this.m, k, this.k.glow);
    const shake = this.jig * .05 + (this.k.warn ? .03 : 0);
    this.strands.forEach((segs, s) => { const z = ZC - .39 + s * .26, sag = 1.2 * (1 - k) + .04 * Math.sin(t * 2 + s) * (1 - k) + shake * Math.sin(t * 40 + s);
      const y = u => -.08 - sag * 4 * u * (1 - u);
      segs.forEach((m, i) => { const u0 = i / 7, u1 = (i + 1) / 7, dx = this.span / 7, dy = y(u1) - y(u0);
        m.position.set(this.x0 + (u0 + u1) / 2 * this.span, (y(u0) + y(u1)) / 2, z); m.rotation.z = Math.atan2(dy, dx); m.scale.set(Math.hypot(dx, dy) * 1.05, (.09 - .02 * k) * this.fat(), .2 + .05 * k); }); });
  }
}

// 6. SWELL: a sac that puffs up with heat and sags as it cools
class Swell extends Station {
  build() {
    this.m = fleshMat(); this.k = new Heat();
    this.mesh = add(blobGeo, this.m, 0, 0, 0, 1, 1, 1);
    this.p = this.piece({ x0: this.x0 + .8, x1: this.x0 + 2, z0: Z0 + .2, z1: Z1 - .2, burn: at => { this.k.fire(1, this.hold()); this.hot(at); } });
  }
  reset() { this.k.zero(); }
  step(dt, t) {
    this.jig = Math.max(0, this.jig - dt * 3); this.k.step(dt);
    const k = clamp(this.k.v, 0, 1.1), h = .5 + 1.1 * k;
    this.p.y1 = h; this.m.uniforms.uEmis.value = k * .1 + this.k.glow * .3; this.m.uniforms.uTint.value.setRGB(1 + .25 * k, 1 + .2 * k, 1 + .2 * k);
    shape(this.mesh, this.x0 + 1.4, h * .48, ZC, .68 * this.fat() * this.wob(t, this.k.warn), h * .6, .9);
  }
}
const stations = [Recoil, Shrink, Shrivel, Tighten, Recoil, Swell].map((K, i) => new K(INFO[i]));

// a sign on the wall before each station
stations.forEach(st => {
  const t = tex(c => { c.fillStyle = '#1a1412'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#d8c8a8'; c.font = 'bold 24px monospace'; c.textBaseline = 'middle'; c.fillText(st.info.name, 8, 34); }, 256, 64, true);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .42), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
  s.position.set(st.x0 - 1.4, 1.75, Z0 + .02); scene.add(s);
});

// ---------------------------------------------------------------- body test
// Can a body of height h and radius r stand at (x, z) with its feet at y?
// Returns the height of the ground under it, or null if it does not fit.
const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
function fits(x, z, y, h, r) {
  let F = -Infinity; const over = [];
  for (const [ax, az] of RING) {
    const sx = x + ax * r, sz = z + az * r, cell = cellAt(sx, sz); if (!cell || cell[0] > y + CFG.step) return null;
    F = Math.max(F, cell[0]);
    for (const p of pieces) { if (!p.body || sx < p.x0 || sx > p.x1 || sz < p.z0 || sz > p.z1) continue;
      if (p.y1 <= y + CFG.step) F = Math.max(F, p.y1); else over.push(p); }
    over.push(cell);
  }
  const feet = Math.max(y, F);
  for (const o of over) if (Array.isArray(o) ? o[1] < feet + h : o.y0 < feet + h) return null;
  return F;
}
const pieceAt = (x, y, z, pad = 0) => pieces.find(p => p.hit && x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad && y > p.y0 - pad && y < p.y1 + pad);

// ---------------------------------------------------------------- view model
const sword = new THREE.Group(); camera.add(sword);
add(boxGeo, M.steel, 0, .32, 0, .05, .6, .015, sword); add(boxGeo, M.wood, 0, 0, 0, .18, .03, .04, sword); add(boxGeo, M.wood, 0, -.08, 0, .035, .14, .035, sword);
const torch = new THREE.Group(); torch.position.set(-.3, -.28, -.5); camera.add(torch);
add(boxGeo, M.wood, 0, 0, 0, .04, .3, .04, torch);
const flame = add(blobGeo, M.flame, 0, .19, 0, .035, .06, .035, torch);

// ---------------------------------------------------------------- audio
let ac, noiseBuf;
function initAudio() {
  if (ac) return;
  try { ac = new AudioContext(); } catch { return; }
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function sfx({ freq = 400, to = freq, dur = .2, gain = .3, tone = 0, q = 1 }) {
  if (!ac) return;
  const t = ac.currentTime, g = ac.createGain();
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); g.connect(ac.destination);
  let src;
  if (tone) { src = ac.createOscillator(); src.frequency.setValueAtTime(freq, t); src.frequency.exponentialRampToValueAtTime(to, t + dur); src.connect(g); }
  else { src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); src.connect(f).connect(g); }
  src.start(t); src.stop(t + dur);
}
const thud = () => { sfx({ freq: 140, to: 60, dur: .22, gain: .4, tone: 1 }); sfx({ freq: 500, to: 200, dur: .1, gain: .15, q: 2 }); };
const sizzle = () => { sfx({ freq: 5000, to: 2500, dur: 1.4, gain: .18, q: .6 }); sfx({ freq: 300, to: 90, dur: .5, gain: .3, q: 1 }); };

// ---------------------------------------------------------------- player + input
const startX = (ROW.indexOf('P') + .5) * C;
const player = { x: startX, z: ZC, y: 0, vy: 0, yaw: -Math.PI / 2, pitch: 0, h: CFG.stand, eye: CFG.stand - .2, crouch: false, squeeze: false, ground: true,
                 mantle: null, safe: [startX, ZC], mana: CFG.mana.max, swing: 9, hit: false, bob: 0, roll: 0, done: false };
const keys = {};
let running = false;
const lock = () => { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} };
const overlay = document.getElementById('overlay'), toastEl = document.getElementById('toast');
let toastT = 0;
function toast(s) { toastEl.textContent = s; toastEl.style.opacity = 1; toastT = 1.6; }
overlay.addEventListener('click', () => { if (player.done) return; initAudio(); running = true; overlay.style.display = 'none'; lock(); });
canvas.addEventListener('click', () => { if (running && !document.pointerLockElement) lock(); });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * .0024; player.pitch = clamp(player.pitch - e.movementY * .0024, -1.3, 1.3); });
addEventListener('mousedown', e => { if (!running || document.pointerLockElement !== canvas) return; e.button === 2 ? castFire() : e.button === 0 && swing(); });
addEventListener('keydown', e => { if (e.code === 'Space') e.preventDefault(); if (keys[e.code]) return; keys[e.code] = true; if (!running) return;
  if (e.code === 'KeyF') castFire(); if (e.code === 'KeyE') swing(); if (e.code === 'Space') jump();
  if (e.code === 'KeyC') player.crouch = !player.crouch;
  if (e.code === 'KeyR') { stations.forEach(s => s.clear()); toast('Flesh reset.'); }
  const n = +e.code.slice(5); if (e.code.startsWith('Digit') && stations[n - 1]) goTo(stations[n - 1].x0 - 2.2); });
addEventListener('keyup', e => keys[e.code] = false);
function goTo(x) { Object.assign(player, { x, z: ZC, y: (cellAt(x, ZC) || [0])[0], vy: 0, yaw: -Math.PI / 2, pitch: 0, mantle: null, crouch: false }); }

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
function swing() { if (player.swing < .45) return; player.swing = 0; player.hit = false; sfx({ freq: 1800, to: 500, dur: .18, gain: .15, q: 2 }); }
function swordHit() {
  camera.getWorldDirection(fwd);
  for (let t = .15; t < CFG.reach; t += .05) { tmp.copy(camera.position).addScaledVector(fwd, t); const p = pieceAt(tmp.x, tmp.y, tmp.z, .06); if (p) return p.st.cut(p, tmp.clone()); }
}
const fireballs = [];
let flash = 0; const flashPos = new THREE.Vector3();
function ignite(at, direct) {          // heat reaches the piece that was hit and anything right next to it
  flash = 1; flashPos.copy(at); sfx({ freq: 500, to: 80, dur: .6, gain: .4, q: .6 });
  for (const p of pieces) { if (!p.hit) continue;
    const d = Math.hypot(Math.max(p.x0 - at.x, 0, at.x - p.x1), Math.max(p.y0 - at.y, 0, at.y - p.y1), Math.max(p.z0 - at.z, 0, at.z - p.z1));
    if (p === direct || d < (p.heat || CFG.heat)) p.burn(at.clone()); }
}
function castFire() {
  if (player.mana < CFG.mana.cost) return toast('Not enough mana yet.'); player.mana -= CFG.mana.cost;
  camera.getWorldDirection(fwd); sfx({ freq: 300, to: 1200, dur: .4, gain: .25, q: .7 });
  for (let t = .1; t <= .55; t += .05) { tmp.copy(camera.position).addScaledVector(fwd, t); const p = pieceAt(tmp.x, tmp.y, tmp.z, .08); if (p) return ignite(tmp.clone(), p); }
  const mesh = add(blobGeo, M.flame, 0, 0, 0, .13, .13, .13);
  mesh.position.copy(camera.position).addScaledVector(fwd, .5).y -= .2;
  fireballs.push({ mesh, vel: fwd.clone().multiplyScalar(12) });
}
function stepFire(dt) {
  for (const fb of [...fireballs]) {
    const p0 = fb.mesh.position.clone(), p1 = fb.mesh.position.addScaledVector(fb.vel, dt), cell = cellAt(p1.x, p1.z);
    const p = pieceAt(p1.x, p1.y, p1.z, .08) || pieceAt((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2, .08);
    if (!p && cell && p1.y > cell[0] && p1.y < cell[1]) continue;
    scene.remove(fb.mesh); fireballs.splice(fireballs.indexOf(fb), 1); ignite(p ? p1 : p0, p);
  }
}

function jump() {
  if (player.mantle || !player.ground) return;
  // climb: is there a ledge ahead, higher than a step and within reach?
  const dx = -Math.sin(player.yaw), dz = -Math.cos(player.yaw);
  for (const d of [.5, .75, 1]) {
    const ax = player.x + dx * d, az = player.z + dz * d, cell = cellAt(ax, az); if (!cell) continue;
    const tops = [cell[0], ...pieces.filter(p => p.body && ax > p.x0 && ax < p.x1 && az > p.z0 && az < p.z1).map(p => p.y1)].sort((a, b) => a - b);
    for (const top of tops) { if (top <= player.y + CFG.step || top - player.y > CFG.climb) continue;
      for (const [h, cr] of [[CFG.stand, false], [CFG.crouch, true]]) if (fits(ax, az, top, h, CFG.squeezeRadius) !== null) {
        player.mantle = { t: 0, x0: player.x, z0: player.z, y0: player.y, x1: ax, z1: az, y1: top }; player.crouch = cr || player.crouch; return; } }
  }
  player.vy = CFG.jump; player.ground = false;
}
function movePlayer(dt) {
  const P = player;
  if (P.mantle) { const m = P.mantle; m.t += dt / .5; const k = Math.min(1, m.t), up = Math.min(1, k / .6), fw = clamp((k - .5) / .5, 0, 1);
    P.y = lerp(m.y0, m.y1, up); P.x = lerp(m.x0, m.x1, fw); P.z = lerp(m.z0, m.z1, fw); P.vy = 0; if (k >= 1) P.mantle = null; return; }
  // the flesh swelled back into you: it shoves you out along the tunnel, it never crushes
  if (fits(P.x, P.z, P.y, P.h, CFG.squeezeRadius) === null) {
    for (let d = .1; d < 3; d += .1) { const dir = [-1, 1].find(s => fits(P.x + s * d, P.z, P.y, P.h, CFG.squeezeRadius) !== null);
      if (dir) { P.x += dir * Math.min(d, 6 * dt); break; } }
  }
  const wantCrouch = P.crouch || keys.ShiftLeft || keys.ShiftRight;
  if (wantCrouch) P.h = CFG.crouch; else if (P.h < CFG.stand && fits(P.x, P.z, P.y, CFG.stand, P.squeeze ? CFG.squeezeRadius : CFG.radius) !== null) P.h = CFG.stand;
  const turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); P.yaw += turn * 2 * dt;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const len = Math.hypot(f, s) || 1; f /= len; s /= len;
  const sin = Math.sin(P.yaw), cos = Math.cos(P.yaw);
  const sp = (P.squeeze ? CFG.squeezeSpeed : P.h < CFG.stand ? CFG.crouchSpeed : CFG.speed) * dt;
  let mx = (-sin * f + cos * s) * sp, mz = (-cos * f - sin * s) * sp;
  if (Math.abs(mx) < 1e-5) mx = 0; if (Math.abs(mz) < 1e-5) mz = 0;
  // try full width first; if that fails, try sideways-on (squeeze)
  const tryMove = r => { let ok = false;
    if (mx && fits(P.x + mx, P.z, P.y, P.h, r) !== null) { P.x += mx; ok = true; }
    if (mz && fits(P.x, P.z + mz, P.y, P.h, r) !== null) { P.z += mz; ok = true; }
    if (!ok && (mx || mz)) for (const off of [.12, -.12, .25, -.25, .4, -.4]) {      // forward is blocked: slide toward a gap beside you
      const l = Math.hypot(mx, mz), qx = -mz / l * off, qz = mx / l * off;
      if (fits(P.x + mx + qx, P.z + mz + qz, P.y, P.h, r) === null) continue;
      const sx = Math.sign(off) * -mz / l * sp, sz = Math.sign(off) * mx / l * sp;
      if (fits(P.x + sx, P.z + sz, P.y, P.h, r) !== null) { P.x += sx; P.z += sz; ok = true; } break; }
    return ok; };
  if (f || s) {
    const bx = P.x, bz = P.z;
    if (P.squeeze && fits(P.x, P.z, P.y, P.h, CFG.radius) !== null) P.squeeze = false;
    if (!tryMove(P.squeeze ? CFG.squeezeRadius : CFG.radius) && !P.squeeze) {
      // only turn sideways when there really is a gap ahead, not for every wall you bump
      const l = Math.hypot(mx, mz) || 1; let gap = false;
      for (const off of [0, .12, -.12, .25, -.25, .4, -.4]) gap = gap || fits(P.x + mx / l * .5 - mz / l * off, P.z + mz / l * .5 + mx / l * off, P.y, P.h, CFG.squeezeRadius) !== null;
      if (gap && tryMove(CFG.squeezeRadius)) P.squeeze = true;
    }
    if (P.x === bx && P.z === bz) { const l = Math.hypot(mx, mz) || 1; pieceAt(P.x + mx / l * .5, P.y + 1, P.z + mz / l * .5)?.st.press(); }
    P.bob += dt * (P.squeeze ? 5 : 9);
  }
  // vertical
  const r = P.squeeze ? CFG.squeezeRadius : CFG.radius, F = fits(P.x, P.z, P.y, P.h, r) ?? fits(P.x, P.z, P.y, P.h, CFG.squeezeRadius) ?? P.y;
  P.vy -= CFG.gravity * dt; const ny = P.y + P.vy * dt;
  if (P.vy > 0 && fits(P.x, P.z, ny, P.h, r) === null) P.vy = 0;
  else if (ny <= F) { P.y = F; P.vy = 0; P.ground = true; } else { P.y = ny; P.ground = ny - F < .02; }
  const cell = cellAt(P.x, P.z);
  if (P.ground && cell && Math.abs(P.y - cell[0]) < .01 && cell[0] >= 0) P.safe = [P.x, P.z, P.y];
  if (P.y < -2.5) { [P.x, P.z, P.y] = P.safe; P.x -= .4; P.vy = 0; toast('You fell.'); }
}

// ---------------------------------------------------------------- main loop
const manaBar = document.querySelector('#mana i'), infoEl = document.getElementById('info');
let last = performance.now(), time = 0, shown = null;
function tick(dt) {
  time += dt; shared.uTime.value = time;
  if (running && !player.done) {
    movePlayer(dt);
    player.mana = Math.min(CFG.mana.max, player.mana + CFG.mana.regen * dt);
    player.swing += dt;
    if (!player.hit && player.swing > .12) { player.hit = true; swordHit(); }
    stepFire(dt);
  }
  for (const st of stations) st.step(dt, time);
  stepParts(dt);
  core.scale.y = 2.3 + .08 * Math.sin(time * 1.2);
  if (toastT > 0 && (toastT -= dt) <= 0) toastEl.style.opacity = 0;

  const near = stations.find(st => player.x > st.x0 - 5 && player.x < st.x0 + 3) || null;
  if (near !== shown) { shown = near; const i = near?.info;
    infoEl.innerHTML = i ? `<b>${i.name}</b> &nbsp;→ ${i.verb}<br>Like: ${i.real}<br>Fire: ${i.does}<br>HD build: ${i.hd}` : ''; }
  if (!player.done && player.x > coreX - 1.6 && player.y < .1) { player.done = true; document.exitPointerLock?.();
    document.getElementById('msg').textContent = 'You reached the core.'; overlay.lastElementChild.textContent = 'End of course — reload to run it again'; overlay.style.display = 'flex'; }

  player.eye += (player.h - .2 - player.eye) * Math.min(1, dt * 12);
  player.roll += ((player.squeeze ? .14 : 0) - player.roll) * Math.min(1, dt * 8);
  camera.position.set(player.x, player.y + player.eye + Math.sin(player.bob) * .03, player.z);
  camera.rotation.set(player.pitch, player.yaw, player.roll); camera.updateMatrixWorld();

  const s = Math.min(1, player.swing / .3), sw = s < 1 ? Math.sin(s * Math.PI) : 0;
  sword.position.set(.3 - sw * .25, -.32 + sw * .1, -.55 - sw * .15); sword.rotation.set(-.3 - sw * 1.1, 0, -.25 + (s < 1 ? (s - .5) * 2.2 : 0));
  flame.scale.y = .06 + Math.sin(time * 23) * .015;

  // lights: 0 torch, 2 fireball in flight, 3 impact flash
  const fl = .9 + Math.sin(time * 17) * .05 + Math.sin(time * 7.3) * .05;
  shared.uLPos.value[0].set(player.x, player.y + player.eye, player.z, 8); shared.uLCol.value[0].set(.55 * fl, .34 * fl, .18 * fl);
  const fb = fireballs[fireballs.length - 1];
  if (fb) shared.uLPos.value[2].set(fb.mesh.position.x, fb.mesh.position.y, fb.mesh.position.z, 6); else shared.uLPos.value[2].w = 0;
  shared.uLCol.value[2].set(1.2, .5, .15);
  flash = Math.max(0, flash - dt * 2.5);
  shared.uLPos.value[3].set(flashPos.x, flashPos.y, flashPos.z, flash * 9); shared.uLCol.value[3].set(1.6, .7, .25);

  manaBar.style.width = player.mana / CFG.mana.max * 100 + '%';
  renderer.render(scene, camera);
}
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; tick(dt); requestAnimationFrame(frame); }
requestAnimationFrame(frame);

window.G = { CFG, player, stations, pieces, tick, castFire, swing, jump, goTo, fits, camera, renderer, keys };   // console access for tuning
