import * as THREE from '../vendor/three.module.js';

// ---------------------------------------------------------------- tunables
const CFG = {
  cell: 2, wallH: 2.6, eye: 1.5, radius: 0.3, speed: 3.2,
  resW: 400, resH: 250,
  mana: { max: 100, cost: 34, regen: 3 },
  flesh: {
    N: 24,              // field resolution per blocker (N x N cells)
    regrow: 3.0,        // growth per second next to living flesh
    growFrom: 0.25,     // neighbour density needed before a cell regrows
    burn: 0.6,          // extra flesh eaten per second while a cell is hot
    heatSpread: 3, cool: 0.55,
    charDecay: 0.012,   // how fast a cauterised cell becomes able to regrow
    fireRadius: 1.1, fireStrength: 1.5,
    cutHalfWidth: 0.26, cutLength: 1.7, cutStrength: 1.2,
    passBand: 0.15, passLo: 0.5, passHi: 1.3, passFrac: 0.75,
  },
};

// '#' wall  '.' floor  F flesh blocker  P player  B boy  m flesh mound
// c cheese shelf  b barrel
const MAP = [
  '#################',
  '#..c#c.c###..c###',
  '#.P.#...###...###',
  '#...#c..###b..###',
  '##.###.#####F####',
  '#.......F.......#',
  '##########.####F#',
  '########b..##...#',
  '########...##...#',
  '########c.c##.Bm#',
  '#################',
];
// vigour: thicker, faster-healing flesh. The blade cannot open the door to the boy; fire can
const VIGOUR = { '8,5': 1, '12,4': 1, '15,6': 2.6 };
const LANTERN_BOX = [26, 12, 32, 20]; // boy's room plus its doorway (x0, z0, x1, z1)

const C = CFG.cell, H = CFG.wallH;
const at = (x, z) => (MAP[z] && MAP[z][x]) || '#';
const solid = (x, z) => '#cbm'.includes(at(x, z));
const cellOf = v => Math.floor(v / C);
let seed = 7;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setSize(CFG.resW, CFG.resH, false);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, CFG.resW / CFG.resH, 0.05, 60);
camera.rotation.order = 'YXZ';
scene.add(camera);

// ---------------------------------------------------------------- textures
function tex(draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d'); draw(g);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false;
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
  cheese: tex(g => noise(g, 200, 160, 70, 30)),
  flesh: tex(g => { noise(g, 168, 62, 64, 46);
    for (let i = 0; i < 9; i++) { let x = rnd() * 32, y = rnd() * 32; g.fillStyle = i % 3 ? '#6e1620' : '#d89088';
      for (let s = 0; s < 22; s++) { g.fillRect((x + 32) % 32 | 0, (y + 32) % 32 | 0, 1, 1); x += rnd() * 2 - 1; y += rnd() * 2 - .6; } } }),
  white: tex(g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); }),
};

// ---------------------------------------------------------------- shaders
// One tiny lighting model for everything: 4 point lights, no shadows, each
// optionally clipped to an XZ box so a static light stays inside its room.
const shared = {
  uTime: { value: 0 },
  uLPos: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },   // xyz, radius (0 = off)
  uLCol: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  uLBox: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(-1e3, -1e3, 1e3, 1e3)) },
};
const SNAP = `if (gl_Position.w > 0.) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(200., 125.) + .5) / vec2(200., 125.) * gl_Position.w;`;
const LIGHT = `
  uniform vec4 uLPos[4]; uniform vec3 uLCol[4]; uniform vec4 uLBox[4];
  vec3 lighting(vec3 wp, vec3 n) {
    if (dot(n, cameraPosition - wp) < 0.) n = -n;
    vec3 acc = vec3(.014, .012, .018);
    for (int i = 0; i < 4; i++) {
      float r = uLPos[i].w; vec4 b = uLBox[i];
      if (r <= 0. || wp.x < b.x || wp.z < b.y || wp.x > b.z || wp.z > b.w) continue;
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
  wall: mat(T.wall), floor: mat(T.floor), ceil: mat(T.wall, { tint: 0x8a8480 }), wood: mat(T.wood), cheese: mat(T.cheese),
  flesh: mat(T.flesh, { pulse: 0.03 }), skin: mat(T.white, { tint: 0xc9a184 }), cloth: mat(T.white, { tint: 0x4a5a48 }),
  steel: mat(T.white, { tint: 0x9aa0a8 }), flame: mat(T.white, { tint: 0xffb050, emis: 3 }), glow: mat(T.white, { tint: 0xffd080, emis: 3 }),
};

// ---------------------------------------------------------------- level geometry
const bufs = { wall: [], floor: [], ceil: [] };
function quad(name, a, b, c, d, n, vh = 1) {
  const B = bufs[name]; B.pos ??= []; B.nor ??= []; B.uv ??= []; B.idx ??= [];
  const i = B.pos.length / 3;
  for (const p of [a, b, c, d]) { B.pos.push(...p); B.nor.push(...n); }
  B.uv.push(0, 0, 1, 0, 1, vh, 0, vh); B.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
}
const sources = [];   // flesh blockers + mound: where the growth comes from
const blobGeo = new THREE.IcosahedronGeometry(1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function add(geo, m, x, y, z, sx, sy, sz, parent = scene) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
}
MAP.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === 'F' || ch === 'm') sources.push([x, z]); }));
const fleshNear = (x, z) => Math.max(0, 1 - Math.min(...sources.map(s => Math.hypot(s[0] - x, s[1] - z))) / 3.5);

let start = [0, 0], boyCell = [0, 0], moundCell = [0, 0];
MAP.forEach((row, z) => [...row].forEach((ch, x) => {
  if (ch === '#') return;
  const x0 = x * C, x1 = x0 + C, z0 = z * C, z1 = z0 + C, cx = x0 + C / 2, cz = z0 + C / 2;
  quad('floor', [x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [0, 1, 0]);
  quad('ceil', [x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], [0, -1, 0]);
  const near = fleshNear(x, z);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (at(x + dx, z + dz) !== '#') continue;
    const wx = cx + dx * C / 2, wz = cz + dz * C / 2;
    if (dx) quad('wall', [wx, 0, z0], [wx, 0, z1], [wx, H, z1], [wx, H, z0], [-dx, 0, 0], H / C);
    else quad('wall', [x0, 0, wz], [x1, 0, wz], [x1, H, wz], [x0, H, wz], [0, 0, -dz], H / C);
    // the growth creeps along the masonry near any living mass
    for (let k = 0; k < 3; k++) if (rnd() < near) {
      const r = .25 + rnd() * .5, off = (rnd() - .5) * C * .8, y = rnd() * H;
      add(blobGeo, M.flesh, wx + (dz ? off : 0), y, wz + (dx ? off : 0), dx ? r * .35 : r, r * (.7 + rnd() * .8), dz ? r * .35 : r);
    }
  }
  if (rnd() < near * .8) add(blobGeo, M.flesh, cx + (rnd() - .5) * C, H, cz + (rnd() - .5) * C, .5 + rnd() * .5, .2 + rnd() * .25, .5 + rnd() * .5);
  if (ch === 'P') start = [cx, cz];
  if (ch === 'B') boyCell = [cx, cz];
  if (ch === 'm') { moundCell = [cx, cz]; }
  if (ch === 'b') add(cylGeo, M.wood, cx, .55, cz, .5, 1.1, .5);
  if (ch === 'c') {
    for (const sy of [.55, 1.25]) {
      add(boxGeo, M.wood, cx, sy, cz, 1.7, .08, 1.1);
      for (let k = -1; k <= 1; k++) if (rnd() < .7) add(cylGeo, M.cheese, cx + k * .55, sy + .14, cz + (rnd() - .5) * .3, .24, .18, .24);
    }
    for (const px of [-.8, .8]) add(boxGeo, M.wood, cx + px, .7, cz, .08, 1.4, 1.1);
  }
}));
for (const name in bufs) {
  const B = bufs[name], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
  g.setIndex(B.idx); scene.add(new THREE.Mesh(g, M[name]));
}

// ---------------------------------------------------------------- the flesh blocker
// The whole reaction lives in one small scalar field per blocker:
//   g = how much flesh is in the cell, c = char (cauterised, cannot regrow), h = heat.
// Weapons only stamp into the field; the field simulates itself (burning, cooling,
// regrowing from neighbouring living flesh); the visuals and the collision both
// read it. Nothing else knows what a sword or a fireball is.
const F = CFG.flesh, N = F.N;
const blockerVS = `uniform sampler2D uField; uniform float uK, uTime, uFlinch; varying vec2 vUv; varying vec3 vWp, vN;
  void main() { vUv = uv; float g = texture2D(uField, uv).r; vec3 p = position;
    float prof = sin(uv.x * 3.1416) * (.6 + .4 * sin(uv.y * 3.1416));
    p.z = uK * (.12 + .3 * prof * g) + sin(uTime * 2. + uv.y * 7. + uv.x * 5. + uK * 2.) * (.012 + .06 * uFlinch);
    vec4 wp = modelMatrix * vec4(p, 1.); vWp = wp.xyz; vN = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
    gl_Position = projectionMatrix * viewMatrix * wp; ${SNAP} }`;
const blockerFS = `uniform sampler2D uField, uTex; uniform float uK; varying vec2 vUv; varying vec3 vWp, vN; ${LIGHT}
  void main() { vec4 f = texture2D(uField, vUv); vec3 t = texture2D(uTex, vUv * vec2(2., 2.6)).rgb;
    float thr = .5 + abs(uK) * (.2 + (t.r - .6) * .5);       // outer skin opens wider than the core
    if (f.r < thr) discard;
    float rim = smoothstep(thr + .18, thr, f.r);
    vec3 base = mix(vec3(.5, .06, .07) * (.5 + t.r), t, abs(uK));   // raw meat inside, skin outside
    base = mix(base, vec3(.05, .04, .04), f.g * .85);                // char
    base = mix(base, vec3(.8, .1, .1), rim * (1. - f.g) * .6);       // wet cut edge
    vec3 col = base * lighting(vWp, vN) + vec3(1., .4, .08) * f.b * (.4 + rim);
    gl_FragColor = vec4(quant(col), 1.); }`;
const layerGeo = new THREE.PlaneGeometry(C, H, N, N).translate(0, H / 2, 0);

class Flesh {
  constructor(cx, cz) {
    this.vigour = VIGOUR[cx + ',' + cz] ?? 1;
    this.g = new Float32Array(N * N).fill(1); this.c = new Float32Array(N * N); this.h = new Float32Array(N * N);
    this.data = new Uint8Array(N * N * 4);
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.flinch = { value: 0 }; this.cutSide = 1;
    this.group = new THREE.Group();
    this.group.position.set((cx + .5) * C, 0, (cz + .5) * C);
    if (at(cx, cz - 1) === '#' && at(cx, cz + 1) === '#') this.group.rotation.y = Math.PI / 2; // passage runs along x
    for (const k of [-1, -.5, 0, .5, 1]) this.group.add(new THREE.Mesh(layerGeo, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexShader: blockerVS, fragmentShader: blockerFS,
      uniforms: { ...shared, uField: { value: this.tex }, uTex: { value: T.flesh }, uK: { value: k }, uFlinch: this.flinch },
    })));
    scene.add(this.group); this.group.updateMatrixWorld(true);
    this.upload();
  }
  local(v) { return this.group.worldToLocal(v.clone()); }      // x: across the passage, y: up, z: through it
  each(fn) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) fn(i + j * N, (i + .5) / N * C - C / 2, (j + .5) / N * H); }
  sample(x, y) {
    const i = Math.floor((x + C / 2) / C * N), j = Math.floor(y / H * N);
    return i < 0 || j < 0 || i >= N || j >= N ? 1 : this.g[i + j * N];
  }
  burn(x, y) {
    this.each((n, cx, cy) => { const f = 1 - Math.hypot(cx - x, cy - y) / F.fireRadius; if (f <= 0) return;
      this.g[n] = Math.max(0, this.g[n] - F.fireStrength * f); this.h[n] = Math.max(this.h[n], f); this.c[n] = Math.max(this.c[n], Math.min(1, f * 2.5)); });
    this.flinch.value = 1;
  }
  cut(x, y) {
    const a = .2 * (this.cutSide = -this.cutSide), dx = Math.sin(a), dy = Math.cos(a), L = F.cutLength / 2;
    this.each((n, cx, cy) => { const t = Math.max(-L, Math.min(L, (cx - x) * dx + (cy - y) * dy));
      const f = 1 - Math.hypot(cx - x - dx * t, cy - y - dy * t) / F.cutHalfWidth; if (f <= 0) return;
      this.g[n] = Math.max(0, this.g[n] - F.cutStrength / this.vigour * Math.sqrt(f)); });
    this.flinch.value = .7;
  }
  passable(x) {
    let open = 0, all = 0;
    this.each((n, cx, cy) => { if (Math.abs(cx - x) > F.passBand || cy < F.passLo || cy > F.passHi) return; all++; if (this.g[n] < .5) open++; });
    return open / all >= F.passFrac;
  }
  step(dt) {
    const { g, c, h } = this, g0 = g.slice(), h0 = h.slice();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const n = i + j * N;
      // walls and ceiling count as living flesh (it grows in from the masonry); the floor does not
      const l = i ? n - 1 : -1, r = i < N - 1 ? n + 1 : -1, u = j < N - 1 ? n + N : -1, d = j ? n - N : n;
      const ng = ((l < 0 ? 1 : g0[l]) + (r < 0 ? 1 : g0[r]) + (u < 0 ? 1 : g0[u]) + g0[d]) / 4;
      const nh = ((l < 0 ? 0 : h0[l]) + (r < 0 ? 0 : h0[r]) + (u < 0 ? 0 : h0[u]) + h0[d]) / 4;
      h[n] = Math.max(0, h0[n] + (nh - h0[n]) * F.heatSpread * dt - F.cool * dt);
      c[n] = Math.max(h[n], c[n] - F.charDecay * this.vigour * dt);
      let v = g0[n] - h[n] * F.burn * dt;
      if (ng > F.growFrom) v += F.regrow * this.vigour * (ng - F.growFrom) / (1 - F.growFrom) * (1 - c[n]) ** 2 * dt;
      g[n] = Math.min(1, Math.max(0, v));
    }
    this.flinch.value = Math.max(0, this.flinch.value - dt * 1.5);
    this.upload();
  }
  upload() {
    for (let n = 0; n < N * N; n++) { this.data[n * 4] = this.g[n] * 255; this.data[n * 4 + 1] = this.c[n] * 255; this.data[n * 4 + 2] = this.h[n] * 255; this.data[n * 4 + 3] = 255; }
    this.tex.needsUpdate = true;
  }
}
const blockers = [];
MAP.forEach((row, z) => [...row].forEach((ch, x) => { if (ch === 'F') blockers.push(new Flesh(x, z)); }));

// ---------------------------------------------------------------- boy, mound, lantern
const mound = add(blobGeo, M.flesh, moundCell[0], .8, moundCell[1], 1.0, 1.3, 1.0);
const boy = new THREE.Group(); boy.position.set(boyCell[0] + .1, 0, boyCell[1]); scene.add(boy);
boy.rotation.y = Math.atan2(moundCell[0] - boyCell[0], moundCell[1] - boyCell[1]);
add(boxGeo, M.cloth, 0, .62, 0, .34, .55, .2, boy); add(boxGeo, M.cloth, -.09, .18, 0, .13, .36, .15, boy); add(boxGeo, M.cloth, .09, .18, 0, .13, .36, .15, boy);
add(boxGeo, M.skin, 0, 1.03, 0, .22, .22, .22, boy);
const arm = new THREE.Group(); arm.position.set(.22, .85, 0); boy.add(arm);
add(boxGeo, M.skin, 0, -.2, 0, .09, .42, .09, arm); add(boxGeo, M.steel, 0, -.42, .16, .03, .14, .3, arm);
const lanternPos = new THREE.Vector3(boyCell[0] - .5, .15, boyCell[1] - .7);
add(boxGeo, M.glow, lanternPos.x, .15, lanternPos.z, .16, .26, .16); add(boxGeo, M.steel, lanternPos.x, .31, lanternPos.z, .2, .05, .2);
shared.uLPos.value[1].set(lanternPos.x, .45, lanternPos.z, 7);
shared.uLBox.value[1].set(...LANTERN_BOX);

// ---------------------------------------------------------------- player view model
const sword = new THREE.Group(); camera.add(sword);
add(boxGeo, M.steel, 0, .32, 0, .05, .6, .015, sword); add(boxGeo, M.wood, 0, 0, 0, .18, .03, .04, sword); add(boxGeo, M.wood, 0, -.08, 0, .035, .14, .035, sword);
const torch = new THREE.Group(); torch.position.set(-.3, -.28, -.5); camera.add(torch);
add(boxGeo, M.wood, 0, 0, 0, .04, .3, .04, torch);
const flame = add(blobGeo, M.flame, 0, .19, 0, .035, .06, .035, torch);

// ---------------------------------------------------------------- audio
let ac, noiseBuf;
function initAudio() {
  if (ac) return; ac = new AudioContext();
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function sfx({ freq = 400, to = freq, dur = .2, gain = .3, pan = 0, tone = 0, q = 1 }) {
  if (!ac || gain < .003) return;
  const t = ac.currentTime, g = ac.createGain(), p = ac.createStereoPanner();
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); p.pan.value = pan; g.connect(p).connect(ac.destination);
  let src;
  if (tone) { src = ac.createOscillator(); src.frequency.setValueAtTime(freq, t); src.frequency.exponentialRampToValueAtTime(to, t + dur); src.connect(g); }
  else { src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); src.connect(f).connect(g); }
  src.start(t); src.stop(t + dur);
}
const squelch = gain => { sfx({ freq: 900, to: 150, dur: .35, gain, q: 3 }); sfx({ freq: 120, to: 50, dur: .3, gain: gain * .8, tone: 1 }); };
function heard(pos, near) {     // distance gain + stereo pan for a world-space sound
  const dx = pos.x - player.x, dz = pos.z - player.z, d = Math.hypot(dx, dz);
  return { gain: near / (1 + d / 3), pan: Math.max(-1, Math.min(1, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / (d + 1))) };
}

// ---------------------------------------------------------------- player + input
const player = { x: start[0], z: start[1], yaw: Math.PI, pitch: 0, mana: CFG.mana.max, torch: true, swing: 9, hit: false, bob: 0, won: false };
const keys = {};
let running = false;
const lock = () => { try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {} };
const overlay = document.getElementById('overlay');
overlay.addEventListener('click', () => { if (player.won) return; initAudio(); running = true; overlay.style.display = 'none'; lock(); });
canvas.addEventListener('click', () => { if (running && !document.pointerLockElement) lock(); });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * .0024; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - e.movementY * .0024)); });
addEventListener('mousedown', e => { if (!running || document.pointerLockElement !== canvas) return; e.button === 2 ? castFire() : e.button === 0 && swing(); });
addEventListener('keydown', e => { keys[e.code] = true; if (!running) return;
  if (e.code === 'KeyF') castFire(); if (e.code === 'Space') swing(); if (e.code === 'KeyT') player.torch = !player.torch; });
addEventListener('keyup', e => keys[e.code] = false);

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
function swing() { if (player.swing < .45) return; player.swing = 0; player.hit = false; sfx({ freq: 1800, to: 500, dur: .18, gain: .15, q: 2 }); }
function swordHit() {
  camera.getWorldDirection(fwd);
  for (const b of blockers) {
    const o = b.local(camera.position), d = b.local(tmp.copy(camera.position).add(fwd)).sub(o);
    const t = -o.z / d.z; if (!(t > 0 && t < 2.2)) continue;
    const x = o.x + d.x * t, y = o.y + d.y * t; if (Math.abs(x) > C / 2 || y < 0 || y > H) continue;
    b.cut(x, y); squelch(.35); return;
  }
}
const fireballs = [];
let flash = 0; const flashPos = new THREE.Vector3();
function castFire() {
  if (player.mana < CFG.mana.cost) return; player.mana -= CFG.mana.cost;
  camera.getWorldDirection(fwd);
  const mesh = add(blobGeo, M.flame, 0, 0, 0, .13, .13, .13);
  mesh.position.copy(camera.position).addScaledVector(fwd, .5).y -= .25;
  fireballs.push({ mesh, vel: fwd.clone().multiplyScalar(11) });
  sfx({ freq: 300, to: 1200, dur: .4, gain: .25, q: .7 });
}
function explode(fb, pos) {
  scene.remove(fb.mesh); fireballs.splice(fireballs.indexOf(fb), 1);
  flash = 1; flashPos.copy(pos); sfx({ freq: 500, to: 80, dur: .6, gain: .4, q: .6 });
}
function stepFire(dt) {
  for (const fb of [...fireballs]) {
    const p0 = fb.mesh.position.clone(), p1 = fb.mesh.position.addScaledVector(fb.vel, dt);
    let done = false;
    for (const b of blockers) {
      const a = b.local(p0), c = b.local(p1); if (a.z * c.z > 0) continue;
      const t = a.z / (a.z - c.z), x = a.x + (c.x - a.x) * t, y = a.y + (c.y - a.y) * t;
      if (Math.abs(x) > C / 2 || y < 0 || y > H || b.sample(x, y) < .5) continue;    // flies through an open hole
      b.burn(x, y); squelch(.4); explode(fb, p0); done = true; break;
    }
    if (!done && (p1.y < 0 || p1.y > H || solid(cellOf(p1.x), cellOf(p1.z)))) explode(fb, p0);
  }
}

function blockedAt(x, z) {
  const r = CFG.radius;
  return solid(cellOf(x - r), cellOf(z - r)) || solid(cellOf(x + r), cellOf(z - r)) || solid(cellOf(x - r), cellOf(z + r)) || solid(cellOf(x + r), cellOf(z + r));
}
function movePlayer(dt) {
  const turn = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0); player.yaw += turn * 2 * dt;
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const len = Math.hypot(f, s) || 1; f /= len; s /= len;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw), sp = CFG.speed * dt;
  const ox = player.x, oz = player.z;
  let nx = ox + (-sin * f + cos * s) * sp, nz = oz + (-cos * f - sin * s) * sp;
  if (blockedAt(nx, oz)) nx = ox; if (blockedAt(nx, nz)) nz = oz;
  // flesh: a soft wall you can only cross where the field has opened at your position
  for (const b of blockers) {
    const o = b.local(tmp.set(ox, 0, oz)), n = b.local(tmp.set(nx, 0, nz));
    if (Math.abs(n.x) > C / 2 || Math.abs(n.z) >= CFG.radius || b.passable(n.x)) continue;
    n.z = (o.z < 0 ? -1 : 1) * CFG.radius; b.group.localToWorld(n); nx = n.x; nz = n.z;
  }
  if (f || s) player.bob += dt * 9;
  player.x = nx; player.z = nz;
}

// ---------------------------------------------------------------- main loop
const manaBar = document.querySelector('#mana i');
let last = performance.now(), time = 0, simAcc = 0, lastPhase = 0, beat = 0;
function tick(dt) {
  time += dt; shared.uTime.value = time;
  if (running && !player.won) {
    movePlayer(dt);
    player.mana = Math.min(CFG.mana.max, player.mana + CFG.mana.regen * dt);
    player.swing += dt;
    if (!player.hit && player.swing > .12) { player.hit = true; swordHit(); }
    stepFire(dt);
  }
  simAcc += dt; while (simAcc > 1 / 30) { simAcc -= 1 / 30; for (const b of blockers) b.step(1 / 30); }

  camera.position.set(player.x, CFG.eye + Math.sin(player.bob) * .03, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0); camera.updateMatrixWorld();

  // view model
  const s = Math.min(1, player.swing / .3), sw = s < 1 ? Math.sin(s * Math.PI) : 0;
  sword.position.set(.3 - sw * .25, -.32 + sw * .1, -.55 - sw * .15); sword.rotation.set(-.3 - sw * 1.1, 0, -.25 + (s < 1 ? (s - .5) * 2.2 : 0));
  torch.visible = player.torch; flame.scale.y = .06 + Math.sin(time * 23) * .015;

  // lights: 0 torch, 1 lantern (static), 2 fireball in flight, 3 impact flash
  const fl = .9 + Math.sin(time * 17) * .05 + Math.sin(time * 7.3) * .05;
  shared.uLPos.value[0].set(player.x, CFG.eye + .1, player.z, player.torch ? 8 : 0); shared.uLCol.value[0].set(1.15 * fl, .7 * fl, .36 * fl);
  shared.uLCol.value[1].set(1.1, .8, .45).multiplyScalar(.95 + Math.sin(time * 11) * .04);
  const fb = fireballs[fireballs.length - 1];
  if (fb) shared.uLPos.value[2].set(fb.mesh.position.x, fb.mesh.position.y, fb.mesh.position.z, 6); else shared.uLPos.value[2].w = 0;
  shared.uLCol.value[2].set(1.4, .6, .2);
  flash = Math.max(0, flash - dt * 2.5);
  shared.uLPos.value[3].set(flashPos.x, flashPos.y, flashPos.z, flash * 9); shared.uLCol.value[3].set(2, .9, .3);

  // the boy hacks at the mound; the sound leads you to him
  const phase = (time % 1.3) / 1.3;
  arm.rotation.x = phase < .8 ? -2.4 * (phase / .8) : -2.4 + 2.9 * ((phase - .8) / .1 > 1 ? 1 : (phase - .8) / .1);
  if (lastPhase < .9 && phase >= .9 && !player.won) {
    const a = heard(boy.position, .8); sfx({ freq: 500, to: 120, dur: .12, gain: a.gain, pan: a.pan, q: 1.5 }); sfx({ freq: 110, to: 45, dur: .16, gain: a.gain, pan: a.pan, tone: 1 });
    mound.userData.jig = 1;
  }
  lastPhase = phase;
  const jig = mound.userData.jig = Math.max(0, (mound.userData.jig || 0) - dt * 3);
  mound.scale.set(1 + jig * .08, 1.3 - jig * .12, 1 + jig * .08);

  // heartbeat grows near living flesh
  beat += dt;
  if (beat > 1.15 && running) { beat = 0; const d = Math.min(...blockers.map(b => Math.hypot(b.group.position.x - player.x, b.group.position.z - player.z)));
    const gn = Math.max(0, 1 - d / 9) * .5; sfx({ freq: 55, to: 38, dur: .22, gain: gn, tone: 1 }); setTimeout(() => sfx({ freq: 48, to: 34, dur: .25, gain: gn * .7, tone: 1 }), 230); }

  if (!player.won && Math.hypot(boy.position.x - player.x, boy.position.z - player.z) < 2.2) {
    player.won = true; document.exitPointerLock?.();
    document.getElementById('msg').textContent = 'You found the boy. He does not stop hacking.';
    overlay.lastElementChild.textContent = 'End of demo'; overlay.style.display = 'flex';
  }
  manaBar.style.width = player.mana / CFG.mana.max * 100 + '%';
  renderer.render(scene, camera);
}
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; tick(dt); requestAnimationFrame(frame); }
requestAnimationFrame(frame);

window.G = { CFG, player, blockers, tick, castFire, swing, camera };   // console access for tuning
