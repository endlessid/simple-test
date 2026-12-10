import * as THREE from '../vendor/three.module.js';

// The Flesh — reaction gym. Eight gates, each blocked by flesh built with a
// different technique. Nothing regrows; R resets. Every gate answers the same
// three calls: solid(x,y,z), cut(point, slash, rayDir), burn(point).

// ---------------------------------------------------------------- tunables
const CFG = {
  cell: 2, wallH: 2.6, eye: 1.5, speed: 3.2, body: 0.25, reach: 2.3,
  resW: 400, resH: 250,
  mana: { max: 100, cost: 34, regen: 30 },
  mask: { N: 24, open: 6, burn: 0.6, heatSpread: 3, cool: 0.55,
          fireRadius: 1.1, fireStrength: 1.5, cutHalfWidth: 0.32, cutLength: 1.7, cutStrength: 1.2 },
  lobes: { cutReach: 0.35, cutLength: 1.2, fireRadius: 0.95 },
  tendrils: { cutReach: 0.3, fireRadius: 0.8 },
  valve: { cut: 0.25, fire: 0.5 },
  blob: { R: 2.7, cutR: 0.85, fireR: 1.35, max: 32 },
};

// '#' wall  '.' floor  P player  F gate (types assigned in reading order below)
const MAP = [
  '#################',
  '#...#...#...#...#',
  '#...#...#...#...#',
  '##F###F###F###F##',
  '#...............#',
  '#.......P.......#',
  '##F###F###F###F##',
  '#...#...#...#...#',
  '#...#...#...#...#',
  '#################',
];
const GATES = [
  { type: 'valve', name: '1 VALVE', cost: '$',
    how: 'One number per gate: every hit adds to "open".',
    hd: 'One authored open/close animation plus hit decals.',
    risk: 'No local response: every hit looks the same.' },
  { type: 'tendrils', name: '2 TENDRILS', cost: '$',
    how: 'Each strand stores where it was cut and retracts.',
    hd: 'Skinned or spline strands; a cut swaps in a severed pair.',
    risk: 'Reads as vines, not as one mass. Thin collision.' },
  { type: 'lobes', rows: 1, name: '3 LOBES', cost: '$$',
    how: 'Each chunk has health; dead chunks shrink back to the wall.',
    hd: '12-20 sculpted pieces, each with a baked retract animation.',
    risk: 'Seams between chunks; opening is as coarse as the chunks.' },
  { type: 'lobes', rows: 2, name: '4 LOBES DEEP', cost: '$$',
    how: 'Same as 3, two rows deep: you dig through layer by layer.',
    hd: 'Same pieces instanced in depth.',
    risk: 'Piece count and overdraw grow with thickness.' },
  { type: 'mask', half: 0.1, layers: 3, name: '5 MEMBRANE', cost: '$',
    how: 'Damage is painted into a small texture; the shader opens where painted.',
    hd: 'Damage render target driving opacity mask and vertex offset.',
    risk: 'Paper-thin edge up close: needs a rolled rim or parallax.' },
  { type: 'mask', half: 0.4, layers: 5, name: '6 MASK WALL', cost: '$$',
    how: 'Same painted mask, drawn as stacked shells so the hole has depth.',
    hd: 'Mask + shells or parallax interior; collision read from the mask.',
    risk: 'Shell stepping visible at grazing angles.' },
  { type: 'mask', half: 0.9, layers: 9, name: '7 DEEP PLUG', cost: '$$$',
    how: 'Same mask pushed to 1.8 m thick: every hit still bores straight through.',
    hd: 'Too many shells; wants a real tunnel mesh revealed by the mask.',
    risk: 'Only one hole shape through the whole depth; overdraw.' },
  { type: 'blob', name: '8 BLOB', cost: '$$$',
    how: 'A list of carve spheres dents the mesh; the mound is dug down hit by hit.',
    hd: 'Sphere-mask vertex offset on a dense mesh, or SDF/voxel carve.',
    risk: 'Stretched surface in wounds; needs an inner-meat material.' },
];

const C = CFG.cell, H = CFG.wallH;
const at = (x, z) => (MAP[z] && MAP[z][x]) || '#';
const solidCell = (x, z) => at(x, z) === '#';
const cellOf = v => Math.floor(v / C);
let seed = 7;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ease = k => k * k * (3 - 2 * k);

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setSize(CFG.resW, CFG.resH, false);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, CFG.resW / CFG.resH, 0.05, 60);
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
  flesh: tex(g => { noise(g, 168, 62, 64, 46);
    for (let i = 0; i < 9; i++) { let x = rnd() * 32, y = rnd() * 32; g.fillStyle = i % 3 ? '#6e1620' : '#d89088';
      for (let s = 0; s < 22; s++) { g.fillRect((x + 32) % 32 | 0, (y + 32) % 32 | 0, 1, 1); x += rnd() * 2 - 1; y += rnd() * 2 - .6; } } }),
  white: tex(g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); }),
};

// ---------------------------------------------------------------- shaders
const shared = {
  uTime: { value: 0 }, uAmb: { value: .05 },
  uLPos: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },   // xyz, radius (0 = off)
  uLCol: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
};
const SNAP = `if (gl_Position.w > 0.) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(200., 125.) + .5) / vec2(200., 125.) * gl_Position.w;`;
const LIGHT = `
  uniform vec4 uLPos[4]; uniform vec3 uLCol[4]; uniform float uAmb;
  vec3 lighting(vec3 wp, vec3 n) {
    if (dot(n, cameraPosition - wp) < 0.) n = -n;
    vec3 acc = vec3(uAmb) * (.75 + .25 * n.y);
    for (int i = 0; i < 4; i++) {
      float r = uLPos[i].w; if (r <= 0.) continue;
      vec3 d = uLPos[i].xyz - wp; float dist = length(d);
      float a = clamp(1. - dist / r, 0., 1.);
      acc += uLCol[i] * a * a * (max(dot(n, d / max(dist, .001)), 0.) * .8 + .2);
    }
    return acc;
  }
  vec3 quant(vec3 c) { float d = fract(dot(floor(gl_FragCoord.xy), vec2(.5, .75))); return floor(c * 31. + d) / 31.; }`;

function mat(t, o = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, uTex: { value: t }, uPulse: { value: o.pulse || 0 }, uEmis: { value: o.emis || 0 }, uTint: { value: new THREE.Color(o.tint ?? 0xffffff) } },
    vertexShader: `uniform float uTime, uPulse; varying vec2 vUv; varying vec3 vWp, vN;
      void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal);
        wp.xyz += n * uPulse * sin(uTime * 1.6 + wp.x * 2.1 + wp.y * 3.3 + wp.z * 1.7);
        vWp = wp.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * wp; ${SNAP} }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uEmis; uniform vec3 uTint; varying vec2 vUv; varying vec3 vWp, vN; ${LIGHT}
      void main() { vec3 c = texture2D(uTex, vUv).rgb * uTint * (lighting(vWp, normalize(vN)) + uEmis); gl_FragColor = vec4(quant(c), 1.); }`,
  });
}
const M = {
  wall: mat(T.wall), floor: mat(T.floor), ceil: mat(T.wall, { tint: 0x8a8480 }), wood: mat(T.wood),
  flesh: mat(T.flesh, { pulse: 0.02 }), steel: mat(T.white, { tint: 0x9aa0a8 }), flame: mat(T.white, { tint: 0xffb050, emis: 3 }),
};
const fleshMat = () => mat(T.flesh, { pulse: 0.015 });   // own tint per piece (char)
const CHAR = 0x54403a;

// ---------------------------------------------------------------- level geometry
const bufs = { wall: {}, floor: {}, ceil: {} };
function quad(name, a, b, c, d, n, vh = 1) {
  const B = bufs[name]; B.pos ??= []; B.nor ??= []; B.uv ??= []; B.idx ??= [];
  const i = B.pos.length / 3;
  for (const p of [a, b, c, d]) { B.pos.push(...p); B.nor.push(...n); }
  B.uv.push(0, 0, 1, 0, 1, vh, 0, vh); B.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
}
const blobGeo = new THREE.IcosahedronGeometry(1, 2);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function add(geo, m, x, y, z, sx, sy, sz, parent = scene) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
}
let start = [0, 0];
const gateCells = [];
MAP.forEach((row, z) => [...row].forEach((ch, x) => {
  if (ch === '#') return;
  const x0 = x * C, x1 = x0 + C, z0 = z * C, z1 = z0 + C, cx = x0 + C / 2, cz = z0 + C / 2;
  quad('floor', [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0]);
  quad('ceil', [x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], [0, -1, 0]);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (at(x + dx, z + dz) !== '#') continue;
    const wx = cx + dx * C / 2, wz = cz + dz * C / 2;
    if (dx) quad('wall', [wx, 0, z0], [wx, 0, z1], [wx, H, z1], [wx, H, z0], [-dx, 0, 0], H / C);
    else quad('wall', [x0, 0, wz], [x1, 0, wz], [x1, H, wz], [x0, H, wz], [0, 0, -dz], H / C);
  }
  if (ch === 'P') start = [cx, cz];
  if (ch === 'F') gateCells.push([x, z]);
}));
for (const name in bufs) {
  const B = bufs[name], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setIndex(B.idx); scene.add(new THREE.Mesh(g, M[name]));
}

// ---------------------------------------------------------------- particles (hit bursts + wound drips)
const PN = 240, pPos = new Float32Array(PN * 3).fill(-99), pCol = new Float32Array(PN * 3), parts = [];
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .05, vertexColors: true })); points.frustumCulled = false; scene.add(points);
let pNext = 0;
function spit(pos, n, col, speed) {
  for (let k = 0; k < n; k++) {
    const i = pNext = (pNext + 1) % PN;
    parts[i] = { v: new THREE.Vector3(rnd() - .5, rnd() * .8, rnd() - .5).multiplyScalar(speed), life: .6 + rnd() * .8 };
    pPos.set([pos.x, pos.y, pos.z], i * 3); pCol.set(col, i * 3);
  }
}
function stepParts(dt) {
  for (let i = 0; i < PN; i++) { const p = parts[i]; if (!p) continue;
    p.v.y -= 6 * dt; p.life -= dt;
    pPos[i * 3] += p.v.x * dt; pPos[i * 3 + 1] += p.v.y * dt; pPos[i * 3 + 2] += p.v.z * dt;
    if (p.life <= 0 || pPos[i * 3 + 1] < 0) { parts[i] = null; pPos[i * 3 + 1] = -99; } }
  pGeo.attributes.position.needsUpdate = pGeo.attributes.color.needsUpdate = true;
}
const BLOOD = [.5, .03, .04], EMBER = [1, .5, .1];

// ---------------------------------------------------------------- gates
class Gate {
  constructor(cx, cz, info) {
    this.info = info; this.wounds = [];
    this.group = new THREE.Group(); this.group.position.set((cx + .5) * C, 0, (cz + .5) * C);
    scene.add(this.group); this.build(); this.group.updateMatrixWorld(true);
  }
  local(v) { return this.group.worldToLocal(v.clone()); }   // x across the passage, y up, z through it
  wound(p, hot) {                                           // remembered so the wound keeps weeping
    const w = this.group.localToWorld(p.clone()); spit(w, hot ? 14 : 8, hot ? EMBER : BLOOD, hot ? 3 : 2);
    this.wounds.push(w); if (this.wounds.length > 5) this.wounds.shift();
  }
  bodyHit(x, z) {
    for (const y of [.75, 1, 1.3]) {            // anything lower is stepped over
      for (const dx of [-.18, -.09, 0, .09, .18]) if (this.solid(x + dx, y, z)) return true;
      if (this.solid(x, y, z - CFG.body) || this.solid(x, y, z + CFG.body)) return true;
    }
    return false;
  }
  clear() { this.wounds.length = 0; this.reset(); }
}

// --- 1. VALVE: one float -----------------------------------------------------
class Valve extends Gate {
  build() {
    this.open = 0; this.target = 0; this.vel = 0; this.flinch = 0; this.petals = []; this.mats = [];
    const m = this.m = fleshMat();
    for (const [x, y, r] of [[-1, 0, .6], [1, 0, .6], [-1, H, .6], [1, H, .6], [0, H + .1, .55], [-1.1, 1.3, .5], [1.1, 1.3, .5], [-.5, H + .05, .5], [.5, H + .05, .5]])
      add(blobGeo, m, x, y, 0, r, r, .4, this.group);
    for (let i = 0; i < 10; i++) this.petals.push(add(blobGeo, m, 0, 0, 0, 1, 1, 1, this.group));
  }
  reset() { this.open = this.target = this.vel = 0; this.m.uniforms.uTint.value.set(0xffffff); }
  solid(x, y, z) {
    if (Math.abs(z) > .35 || Math.abs(x) > 1 || y < 0 || y > H) return false;
    const o = this.open; if (o < .05) return true;
    return (x / (.9 * o)) ** 2 + ((y - 1.25) / (1.3 * o)) ** 2 > 1;
  }
  cut(p) { this.target = Math.min(1, this.target + CFG.valve.cut); this.flinch = 1; this.wound(p); }
  burn(p) { this.target = Math.min(1, this.target + CFG.valve.fire); this.flinch = 1; this.m.uniforms.uTint.value.lerp(new THREE.Color(CHAR), .35); this.wound(p, true); }
  step(dt, t) {
    this.vel += ((this.target - this.open) * 40 - this.vel * 7) * dt; this.open = Math.max(0, this.open + this.vel * dt);
    this.flinch = Math.max(0, this.flinch - dt * 2);
    const o = this.open;
    this.petals.forEach((m, i) => { const a = (i + .5) / 10 * Math.PI * 2, d = .5 + o * .8;
      const s = .72 * (1 - .45 * o) * (1 + this.flinch * .12 * Math.sin(t * 30 + i) + (o > .05 ? .04 * Math.sin(t * 5 + i * 2) : 0));
      m.position.set(Math.cos(a) * d, 1.25 + Math.sin(a) * d * 1.4, 0); m.scale.set(s, s, .45); });
  }
}

// --- 2. TENDRILS: per-strand cut height --------------------------------------
class Tendrils extends Gate {
  build() {
    this.s = [];
    for (let i = 0; i < 19; i++) {
      const m = fleshMat(), z = i % 2 ? .12 : -.12, x = -.93 + i * .103;
      const top = new THREE.Group(), bot = new THREE.Group(); top.position.set(x, H, z); bot.position.set(x, 0, z); this.group.add(top, bot);
      this.s.push({ x, z, m, top, bot, tm: add(cylGeo, m, 0, 0, 0, 1, 1, 1, top), bm: add(cylGeo, m, 0, 0, 0, 1, 1, 1, bot), r: .075 + rnd() * .03 });
    }
    this.reset();
  }
  reset() { for (const s of this.s) { s.top_ = s.tTop = H; s.bot_ = s.tBot = 0; s.cut = false; s.m.uniforms.uTint.value.set(0xffffff); } }
  solid(x, y, z) {
    if (y < 0 || y > H) return false;
    for (const s of this.s) if (Math.abs(z - s.z) < .1 && Math.abs(x - s.x) < .1 && (y > H - s.top_ || y < s.bot_)) return true;
    return false;
  }
  sever(s, y, tTop, tBot) {
    if (y > H - s.top_) { if (!s.cut) s.bot_ = y; s.top_ = H - y; } else if (y < s.bot_) s.bot_ = y; else return;
    s.cut = true; s.tTop = Math.min(s.top_, tTop); s.tBot = Math.min(s.bot_, tBot);
  }
  cut(p, sl) {
    for (const s of this.s) if (Math.abs(s.x - p.x) < CFG.tendrils.cutReach && Math.abs(s.z - p.z) < .2) {
      const y = p.y + (s.x - p.x) * sl.dx * 2; this.sever(s, y, (H - y) * .4 + .1, y * .25); }
    this.wound(p);
  }
  burn(p) {
    for (const s of this.s) { const d = Math.abs(s.x - p.x); if (d > CFG.tendrils.fireRadius) continue;
      this.sever(s, p.y, .2 + d * .3, .08); s.tTop = Math.min(s.tTop, .2 + d * .3); s.tBot = Math.min(s.tBot, .08); s.m.uniforms.uTint.value.set(CHAR); }
    this.wound(p, true);
  }
  step(dt, t) {
    this.s.forEach((s, i) => {
      s.top_ += (s.tTop - s.top_) * Math.min(1, dt * 5); s.bot_ += (s.tBot - s.bot_) * Math.min(1, dt * 7);
      s.tm.scale.set(s.r, s.top_, s.r); s.tm.position.y = -s.top_ / 2; s.bm.scale.set(s.r, Math.max(.001, s.bot_), s.r); s.bm.position.y = s.bot_ / 2;
      s.top.rotation.z = Math.sin(t * (s.cut ? 4 : 1.3) + i) * (s.cut ? .12 : .012); s.top.rotation.x = Math.cos(t * 1.1 + i * 2) * (s.cut ? .08 : .01);
    });
  }
}

// --- 3/4. LOBES: per-chunk health ---------------------------------------------
class Lobes extends Gate {
  build() {
    this.l = []; const rows = this.info.rows, zs = rows === 1 ? [0] : [-.32, .32];
    for (const z of zs) for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) {
      const x = -.75 + i * .5 + (rnd() - .5) * .14, y = .25 + j * .56 + (rnd() - .5) * .1, m = fleshMat();
      const anchor = j === 4 ? [x, H + .1] : [x < 0 ? -1.05 : 1.05, y];
      this.l.push({ x, y, z, r: .4 + rnd() * .08, anchor, m, mesh: add(blobGeo, m, x, y, z, 1, 1, 1, this.group), dead: false, k: 0 });
    }
  }
  reset() { for (const l of this.l) { l.dead = false; l.k = 0; l.m.uniforms.uTint.value.set(0xffffff); } }
  solid(x, y, z) {
    if (Math.abs(x) > 1 || y < 0 || y > H) return false;
    for (const l of this.l) if (!l.dead && Math.abs(z - l.z) < .3 && Math.hypot(x - l.x, y - l.y) < l.r * .8) return true;
    return false;
  }
  cut(p, sl) {
    const L = CFG.lobes.cutLength / 2;
    for (const l of this.l) { if (l.dead || Math.abs(l.z - p.z) > .35) continue;
      const t = Math.max(-L, Math.min(L, (l.x - p.x) * sl.dx + (l.y - p.y) * sl.dy));
      if (Math.hypot(l.x - p.x - sl.dx * t, l.y - p.y - sl.dy * t) < CFG.lobes.cutReach) l.dead = true; }
    this.wound(p);
  }
  burn(p) {
    for (const l of this.l) if (Math.hypot(l.x - p.x, l.y - p.y, (l.z - p.z) * .6) < CFG.lobes.fireRadius) { l.dead = true; l.m.uniforms.uTint.value.set(CHAR); }
    this.wound(p, true);
  }
  step(dt, t) {
    this.l.forEach((l, i) => {
      l.k = Math.min(1, Math.max(0, l.k + (l.dead ? 3 : -9) * dt)); const e = ease(l.k);
      const s = l.r * (1 - .6 * e) * (1 + (l.dead ? .07 * Math.sin(t * 9 + i * 1.7) : 0));
      l.mesh.position.set(l.x + (l.anchor[0] - l.x) * e, l.y + (l.anchor[1] - l.y) * e, l.z); l.mesh.scale.set(s, s, s * .8);
    });
  }
}

// --- 5/6/7. MASK: damage painted into a field ------------------------------------
const K = CFG.mask, N = K.N;
const maskVS = `uniform sampler2D uField; uniform float uK, uHalf, uTime; varying vec2 vUv; varying vec3 vWp, vN;
  void main() { vUv = uv; float g = texture2D(uField, uv).r; vec3 p = position;
    float prof = sin(uv.x * 3.1416) * (.6 + .4 * sin(uv.y * 3.1416));
    p.z = uK * uHalf * (.55 + .45 * prof * g) + sin(uTime * 2. + uv.y * 7. + uv.x * 5. + uK * 2.) * (.01 + .03 * (1. - g));
    vec4 wp = modelMatrix * vec4(p, 1.); vWp = wp.xyz; vN = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
    gl_Position = projectionMatrix * viewMatrix * wp; ${SNAP} }`;
const maskFS = `uniform sampler2D uField, uTex; uniform float uK, uTime; varying vec2 vUv; varying vec3 vWp, vN; ${LIGHT}
  void main() { vec4 f = texture2D(uField, vUv); vec3 t = texture2D(uTex, vUv * vec2(2., 2.6)).rgb;
    float thr = .5 + abs(uK) * (.2 + (t.r - .6) * .5);       // outer skin opens wider than the core
    thr += .035 * sin(uTime * 3. + vUv.y * 21. + vUv.x * 13. + uK * 3.);   // the wound edge keeps working
    if (f.r < thr) discard;
    float rim = smoothstep(thr + .18, thr, f.r);
    vec3 base = mix(vec3(.5, .06, .07) * (.5 + t.r), t, abs(uK));
    base = mix(base, vec3(.05, .04, .04), f.g * .85);
    base = mix(base, vec3(.8, .1, .1), rim * (1. - f.g) * (.5 + .2 * sin(uTime * 4. + vUv.y * 30.)));
    vec3 col = base * lighting(vWp, vN) + vec3(1., .4, .08) * f.b * (.4 + rim);
    gl_FragColor = vec4(quant(col), 1.); }`;
const layerGeo = new THREE.PlaneGeometry(C, H, N, N).translate(0, H / 2, 0);

class Mask extends Gate {
  build() {
    this.half = this.info.half;
    this.g = new Float32Array(N * N); this.tg = new Float32Array(N * N); this.c = new Float32Array(N * N); this.h = new Float32Array(N * N);
    this.data = new Uint8Array(N * N * 4);
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGBAFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    const n = this.info.layers;
    for (let i = 0; i < n; i++) this.group.add(new THREE.Mesh(layerGeo, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexShader: maskVS, fragmentShader: maskFS,
      uniforms: { ...shared, uField: { value: this.tex }, uTex: { value: T.flesh }, uK: { value: -1 + 2 * i / (n - 1) }, uHalf: { value: this.half } },
    })));
    this.reset();
  }
  reset() { this.g.fill(1); this.tg.fill(1); this.c.fill(0); this.h.fill(0); this.cutSide = 1; }
  each(fn) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) fn(i + j * N, (i + .5) / N * C - C / 2, (j + .5) / N * H); }
  solid(x, y, z) {
    if (Math.abs(z) > this.half * .75) return false;
    const i = Math.floor((x + C / 2) / C * N), j = Math.floor(y / H * N);
    return i >= 0 && j >= 0 && i < N && j < N && this.g[i + j * N] >= .5;
  }
  cut(p, sl) {
    const L = K.cutLength / 2;
    this.each((n, cx, cy) => { const t = Math.max(-L, Math.min(L, (cx - p.x) * sl.dx + (cy - p.y) * sl.dy));
      const f = 1 - Math.hypot(cx - p.x - sl.dx * t, cy - p.y - sl.dy * t) / K.cutHalfWidth; if (f > 0) this.tg[n] = Math.max(0, this.tg[n] - K.cutStrength * Math.sqrt(f)); });
    this.wound(p);
  }
  burn(p) {
    this.each((n, cx, cy) => { const f = 1 - Math.hypot(cx - p.x, cy - p.y) / K.fireRadius; if (f <= 0) return;
      this.tg[n] = Math.max(0, this.tg[n] - K.fireStrength * f); this.h[n] = Math.max(this.h[n], f); this.c[n] = Math.max(this.c[n], Math.min(1, f * 2.5)); });
    this.wound(p, true);
  }
  step(dt) {
    const { g, tg, c, h } = this, h0 = h.slice(), d = this.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const n = i + j * N;
      const nh = ((i ? h0[n - 1] : 0) + (i < N - 1 ? h0[n + 1] : 0) + (j < N - 1 ? h0[n + N] : 0) + (j ? h0[n - N] : 0)) / 4;
      h[n] = Math.max(0, h0[n] + (nh - h0[n]) * K.heatSpread * dt - K.cool * dt);
      c[n] = Math.max(c[n], h[n]);
      tg[n] = Math.max(0, tg[n] - h[n] * K.burn * dt);
      g[n] += (tg[n] - g[n]) * Math.min(1, K.open * dt);             // the flesh pulls open rather than popping
      d[n * 4] = g[n] * 255; d[n * 4 + 1] = c[n] * 255; d[n * 4 + 2] = h[n] * 255; d[n * 4 + 3] = 255;
    }
    this.tex.needsUpdate = true;
  }
}

// --- 8. BLOB: carve spheres -------------------------------------------------------
const B = CFG.blob;
const blobVS = `uniform vec4 uCarve[${B.max}]; uniform float uChar[${B.max}]; uniform float uR, uTime; varying vec3 vWp, vN, vU; varying float vW, vC;
  void main() { vec3 u = normalize(position); float rho = uR * (1. + .03 * sin(uTime * 1.5 + u.x * 5. + u.y * 4.)); vec3 n = u; vW = 0.; vC = 0.;
    for (int i = 0; i < ${B.max}; i++) { vec4 c = uCarve[i]; if (c.w <= 0.) continue;
      float b = dot(u, c.xyz), disc = b * b - dot(c.xyz, c.xyz) + c.w * c.w; if (disc <= 0.) continue;
      float s = sqrt(disc); if (rho > b - s && rho < b + s + .15) { rho = max(b - s, .02); n = normalize(c.xyz - rho * u); vW = 1.; vC = max(vC, uChar[i]); } }
    rho += vW * .015 * sin(uTime * 6. + u.x * 30. + u.y * 25.);
    vec4 wp = modelMatrix * vec4(u * rho, 1.); vWp = wp.xyz; vN = normalize(mat3(modelMatrix) * n); vU = u;
    gl_Position = projectionMatrix * viewMatrix * wp; ${SNAP} }`;
const blobFS = `uniform sampler2D uTex; uniform float uTime; varying vec3 vWp, vN, vU; varying float vW, vC; ${LIGHT}
  void main() { vec3 t = texture2D(uTex, vU.xy * 1.5 + vU.z).rgb;
    vec3 base = mix(t, vec3(.55, .07, .08) * (.5 + t.r) * (1. + .15 * sin(uTime * 4. + vU.y * 30.)), vW);
    base = mix(base, vec3(.06, .045, .04), vC * .85);
    gl_FragColor = vec4(quant(base * lighting(vWp, normalize(vN))), 1.); }`;
const CY = -.4, SZ = .5;   // a mound: centre under the floor, squashed along the passage
class Blob extends Gate {
  build() {
    this.carve = Array.from({ length: B.max }, () => new THREE.Vector4()); this.char = new Array(B.max).fill(0); this.n = 0;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: blobVS, fragmentShader: blobFS,
      uniforms: { ...shared, uTex: { value: T.flesh }, uR: { value: B.R }, uCarve: { value: this.carve }, uChar: { value: this.char } } });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 12), m); mesh.position.y = CY; mesh.scale.z = SZ; mesh.frustumCulled = false; this.group.add(mesh);
  }
  reset() { for (const c of this.carve) c.set(0, 0, 0, 0); this.char.fill(0); this.n = 0; }
  rho(ux, uy, uz) {                         // same rule as the vertex shader, so collision matches the picture
    let rho = B.R;
    for (let i = 0; i < this.n; i++) { const c = this.carve[i], b = ux * c.x + uy * c.y + uz * c.z, disc = b * b - (c.x * c.x + c.y * c.y + c.z * c.z) + c.w * c.w;
      if (disc <= 0) continue; const s = Math.sqrt(disc); if (rho > b - s && rho < b + s + .15) rho = Math.max(b - s, .02); }
    return rho;
  }
  solid(x, y, z) {
    if (Math.abs(x) > 1 || y < 0) return false;
    y -= CY; z /= SZ; const d = Math.hypot(x, y, z); return d < B.R && d < this.rho(x / d, y / d, z / d);
  }
  dig(p, r, char) { if (this.n >= B.max) return; this.carve[this.n].set(p.x, p.y - CY, p.z / SZ, r); this.char[this.n++] = char; }
  cut(p, sl, rd) { this.dig(p.clone().addScaledVector(rd, .12), B.cutR, 0); this.wound(p); }
  burn(p) { this.dig(p, B.fireR, 1); this.wound(p, true); }
  step() {}
}

const TYPES = { valve: Valve, tendrils: Tendrils, lobes: Lobes, mask: Mask, blob: Blob };
const gates = gateCells.map(([x, z], i) => new TYPES[GATES[i].type](x, z, GATES[i]));

// a sign on the hall wall beside each gate
gates.forEach((g, i) => {
  const [x, z] = gateCells[i], hall = z < 4 ? 1 : -1;
  const t = tex(c => { c.fillStyle = '#1a1412'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#d8c8a8'; c.font = 'bold 30px monospace'; c.textBaseline = 'middle';
    c.fillText(g.info.name, 8, 34); c.fillStyle = '#d2622a'; c.textAlign = 'right'; c.fillText(g.info.cost, 250, 34); }, 256, 64, true);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .42), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
  s.position.set((x + 1.5) * C, 1.7, (z + .5 + hall * .5) * C + hall * .02); if (hall < 0) s.rotation.y = Math.PI; scene.add(s);
});

// ---------------------------------------------------------------- player view model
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
const squelch = gain => { sfx({ freq: 900, to: 150, dur: .35, gain, q: 3 }); sfx({ freq: 120, to: 50, dur: .3, gain: gain * .8, tone: 1 }); };

// ---------------------------------------------------------------- player + input
const player = { x: start[0], z: start[1], yaw: 0, pitch: 0, mana: CFG.mana.max, torch: true, swing: 9, hit: false, bob: 0, side: 1 };
const keys = {};
let running = false;
const lock = () => { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} };
const overlay = document.getElementById('overlay');
overlay.addEventListener('click', () => { initAudio(); running = true; overlay.style.display = 'none'; lock(); });
canvas.addEventListener('click', () => { if (running && !document.pointerLockElement) lock(); });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * .0024; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - e.movementY * .0024)); });
addEventListener('mousedown', e => { if (!running || document.pointerLockElement !== canvas) return; e.button === 2 ? castFire() : e.button === 0 && swing(); });
addEventListener('keydown', e => { keys[e.code] = true; if (!running) return;
  if (e.code === 'KeyF') castFire(); if (e.code === 'Space') swing(); if (e.code === 'KeyT') player.torch = !player.torch;
  if (e.code === 'KeyL') shared.uAmb.value = shared.uAmb.value > .5 ? .05 : .85;
  if (e.code === 'KeyR') for (const g of gates) if (Math.hypot(g.group.position.x - player.x, g.group.position.z - player.z) > 1.8) g.clear(); });
addEventListener('keyup', e => keys[e.code] = false);

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
function swing() { if (player.swing < .45) return; player.swing = 0; player.hit = false; sfx({ freq: 1800, to: 500, dur: .18, gain: .15, q: 2 }); }
function swordHit() {
  camera.getWorldDirection(fwd);
  let best = null;
  for (const g of gates) {
    const o = g.local(camera.position), d = g.local(tmp.copy(camera.position).add(fwd)).sub(o);
    if (Math.abs(o.x) > 3 || Math.abs(o.z) > 4) continue;
    for (let t = .15; t < CFG.reach && (!best || t < best.t); t += .05) {
      const p = o.clone().addScaledVector(d, t); if (g.solid(p.x, p.y, p.z)) { best = { g, t, p, d }; break; } }
  }
  if (!best) return;
  const a = .2 * (player.side = -player.side);
  best.g.cut(best.p, { dx: Math.sin(a), dy: Math.cos(a) }, best.d); squelch(.35);
}
const fireballs = [];
let flash = 0; const flashPos = new THREE.Vector3();
function castFire() {
  if (player.mana < CFG.mana.cost) return; player.mana -= CFG.mana.cost;
  camera.getWorldDirection(fwd);
  sfx({ freq: 300, to: 1200, dur: .4, gain: .25, q: .7 });
  for (const g of gates) for (let t = .1; t <= .55; t += .05) {      // point-blank: burn what is right in front of you
    const p = g.local(tmp.copy(camera.position).addScaledVector(fwd, t));
    if (g.solid(p.x, p.y, p.z)) { g.burn(p); squelch(.4); flash = 1; flashPos.copy(camera.position).addScaledVector(fwd, t); return; } }
  const mesh = add(blobGeo, M.flame, 0, 0, 0, .13, .13, .13);
  mesh.position.copy(camera.position).addScaledVector(fwd, .5).y -= .25;
  fireballs.push({ mesh, vel: fwd.clone().multiplyScalar(11) });
}
function explode(fb, pos) {
  scene.remove(fb.mesh); fireballs.splice(fireballs.indexOf(fb), 1);
  flash = 1; flashPos.copy(pos); sfx({ freq: 500, to: 80, dur: .6, gain: .4, q: .6 });
}
function stepFire(dt) {
  for (const fb of [...fireballs]) {
    const p0 = fb.mesh.position.clone(), p1 = fb.mesh.position.addScaledVector(fb.vel, dt);
    let done = false;
    for (const g of gates) {
      for (const k of [.5, 1]) { const p = g.local(tmp.lerpVectors(p0, p1, k));
        if (g.solid(p.x, p.y, p.z)) { g.burn(p); squelch(.4); explode(fb, p0); done = true; break; } }
      if (done) break;
    }
    if (!done && (p1.y < 0 || p1.y > H || solidCell(cellOf(p1.x), cellOf(p1.z)))) explode(fb, p0);
  }
}

function blockedAt(x, z) {
  const r = .3;
  return solidCell(cellOf(x - r), cellOf(z - r)) || solidCell(cellOf(x + r), cellOf(z - r)) || solidCell(cellOf(x - r), cellOf(z + r)) || solidCell(cellOf(x + r), cellOf(z + r));
}
function movePlayer(dt) {
  const turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); player.yaw += turn * 2 * dt;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const len = Math.hypot(f, s) || 1; f /= len; s /= len;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw), sp = CFG.speed * dt;
  const ox = player.x, oz = player.z;
  let nx = ox + (-sin * f + cos * s) * sp, nz = oz + (-cos * f - sin * s) * sp;
  if (blockedAt(nx, oz)) nx = ox; if (blockedAt(nx, nz)) nz = oz;
  // flesh: the body is tested against the same solid() the weapons and the picture use
  for (const g of gates) {
    const o = g.local(tmp.set(ox, 0, oz)), n = g.local(tmp.set(nx, 0, nz));
    if (Math.abs(n.x) > 2 || Math.abs(n.z) > 2.5 || !g.bodyHit(n.x, n.z)) continue;
    if (!g.bodyHit(n.x, o.z)) n.z = o.z; else if (!g.bodyHit(o.x, n.z)) n.x = o.x; else n.copy(o);
    g.group.localToWorld(n); nx = n.x; nz = n.z;
  }
  if (f || s) player.bob += dt * 9;
  player.x = nx; player.z = nz;
}

// ---------------------------------------------------------------- main loop
const manaBar = document.querySelector('#mana i'), infoEl = document.getElementById('info');
let last = performance.now(), time = 0, shown = null;
function tick(dt) {
  time += dt; shared.uTime.value = time;
  if (running) {
    movePlayer(dt);
    player.mana = Math.min(CFG.mana.max, player.mana + CFG.mana.regen * dt);
    player.swing += dt;
    if (!player.hit && player.swing > .12) { player.hit = true; swordHit(); }
    stepFire(dt);
  }
  let near = null, nd = 5;
  for (const g of gates) {
    g.step(dt, time);
    for (const w of g.wounds) if (rnd() < dt * 1.2) spit(w, 1, BLOOD, .4);
    const gx = g.group.position.x - player.x, gz = g.group.position.z - player.z, d = Math.hypot(gx, gz);
    if (d < nd && -Math.sin(player.yaw) * gx - Math.cos(player.yaw) * gz > 0) { nd = d; near = g; }   // nearest gate you are facing
  }
  stepParts(dt);
  if (near !== shown) { shown = near; const i = near?.info;
    infoEl.innerHTML = i ? `<b>${i.name}</b> &nbsp;cost ${i.cost}<br>How: ${i.how}<br>HD build: ${i.hd}<br>Watch for: ${i.risk}` : ''; }

  camera.position.set(player.x, CFG.eye + Math.sin(player.bob) * .03, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0); camera.updateMatrixWorld();

  const s = Math.min(1, player.swing / .3), sw = s < 1 ? Math.sin(s * Math.PI) : 0;
  sword.position.set(.3 - sw * .25, -.32 + sw * .1, -.55 - sw * .15); sword.rotation.set(-.3 - sw * 1.1, 0, -.25 + (s < 1 ? (s - .5) * 2.2 : 0));
  torch.visible = player.torch; flame.scale.y = .06 + Math.sin(time * 23) * .015;

  // lights: 0 torch, 2 fireball in flight, 3 impact flash
  const fl = .9 + Math.sin(time * 17) * .05 + Math.sin(time * 7.3) * .05;
  shared.uLPos.value[0].set(player.x, CFG.eye + .1, player.z, player.torch ? 9 : 0); shared.uLCol.value[0].set(1.15 * fl, .7 * fl, .36 * fl);
  const fb = fireballs[fireballs.length - 1];
  if (fb) shared.uLPos.value[2].set(fb.mesh.position.x, fb.mesh.position.y, fb.mesh.position.z, 6); else shared.uLPos.value[2].w = 0;
  shared.uLCol.value[2].set(1.4, .6, .2);
  flash = Math.max(0, flash - dt * 2.5);
  shared.uLPos.value[3].set(flashPos.x, flashPos.y, flashPos.z, flash * 9); shared.uLCol.value[3].set(2, .9, .3);

  manaBar.style.width = player.mana / CFG.mana.max * 100 + '%';
  renderer.render(scene, camera);
}
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; tick(dt); requestAnimationFrame(frame); }
requestAnimationFrame(frame);

window.G = { CFG, player, gates, tick, castFire, swing, camera, shared, renderer, scene };   // console access for tuning
