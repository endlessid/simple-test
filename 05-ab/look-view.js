// The Flesh, round 05: look viewer.
//
// One small stage, lit the same way for every look, so the only thing that changes
// between looks is the growth itself. Built for a phone: drag to turn, pinch to zoom,
// two fingers to move. No keyboard and no pointer lock.
//
//   ?look=<id>               the look to open with (liver, pale, shelf)
//   &cam=<front|side|close>  the view to open with
//   &auto=1                  no running loop: time moves only through __look.step(seconds)
//   &hang=1                  also hang one piece under a patch of ceiling (a check of the
//                            third way a piece can rest; not part of the normal stage)
//
// window.__look: ready (a promise), set(id), cam(name), dry(k), agitate(k), step(seconds),
// and two extras for checking: scar(n) and stats().
import * as THREE from '../vendor/three.module.js';
import { METRICS as M } from './metrics.js';

const G = M.prop.grid;                         // growth pieces sit on this grid
const WALL_H = M.ceiling.granary;
const WALL_T = M.wall?.thickness ?? 0.4 * G;
const POST = M.granary.post;

const CFG = {
  looks: ['liver', 'pale', 'shelf'],
  fov: 40,                 // narrower than the game camera, so shapes near the edge are not stretched
  exposure: 1.25,
  pixelRatioMax: 2,
  shadowMap: 2048,

  // the stage
  wallWidth: 5 * G,                                   // the 2.5 m piece of wall
  timber: M.door.frame,                               // section of the wall's sill, studs and top plate
  floorRadius: M.granary.depth,
  single: { w: 0.8 * M.prop.typicalMax, h: 1.5 * G, d: 2 * G, seed: 7 },   // about 1.2 m across
  lip: { h: 4 * G, d: G, bulge: 0.6 * G, seeds: [3, 8] },
  scarsMax: 8,
  scarOnPiece: 0.9 * G,                               // length of the loose scar on the single piece
  threads: [{ w: 3 * G, h: 2 * G, seed: 5 }, { w: 1.5 * G, h: 3 * G, seed: 9 }],
  bulb: 0.32 * G,
  cord: 0.04,

  // Same light for every look. Dim, like a storeroom with the door open:
  // one warm key, one cool fill, one light that throws the shadows.
  lights: {
    key:    { colour: 0xffd2a4, power: 46, from: [-3.6, 2.2, 5.4], to: [-0.5, 0.9, 0.6], angle: 0.52, soft: 0.9 },
    fill:   { sky: 0x8fa3c2, ground: 0x2e2622, power: 0.5 },
    shadow: { colour: 0xfff0dc, power: 150, from: [2.4, 5.6, 4.6], to: [-0.5, 0.5, 0.7], angle: 0.47, soft: 0.75, bias: -0.0006, normalBias: 0.02 },
  },

  // close to the materials of the round's test room, so a look judged here carries over
  colour: { dark: 0x0b0908, floor: 0x6f5a42, daub: 0xb3a688, wood: 0x6e4f33, figure: 0x8e8b86 },

  // views: where the camera looks, from which side, and what has to fit in the frame
  cams: {
    front: { target: [-0.62, 1.2, 0.8], az: 0.0, el: 0.07, fit: [4.5, 3.0] },
    side:  { target: [-0.35, 1.0, 0.7], az: -1.08, el: 0.12, fit: [3.6, 2.7] },
    close: { target: [0.3, 1.05, 0.85], az: 0.42, el: 0.05, dist: M.camera.distanceIndoor },
  },
  orbit: { elMin: -0.05, elMax: 1.35, distMin: M.camera.min, distMax: 16, turn: 0.0065 },
};

// ------------------------------------------------------------------ where things stand
// x runs along the wall, z out from it toward the viewer. The wall's face is the plane z = 0.
const X0 = -CFG.wallWidth / 2;
// The stack: prop-sized boxes [left edge, base height, back edge]. The right-hand column is
// the tallest and its flat right side is what one lip of the fold is rooted on.
const STACK = [
  { x: X0,           y: 0,       z: 0,     w: 2 * G,   h: 1.5 * G, d: 2 * G, rest: 'wall',  seed: 21 },
  { x: X0 + 2 * G,   y: 0,       z: 0,     w: 1.5 * G, h: 2 * G,   d: 2 * G, rest: 'wall',  seed: 22 },
  { x: X0 + 2 * G,   y: 2 * G,   z: 0,     w: 1.5 * G, h: 2 * G,   d: 2 * G, rest: 'wall',  seed: 23 },
  { x: X0,           y: 1.5 * G, z: 0,     w: 2 * G,   h: G,       d: G,     rest: 'wall',  seed: 24 },
  { x: X0 + 0.5 * G, y: 2.5 * G, z: 0,     w: 1.5 * G, h: G,       d: G,     rest: 'wall',  seed: 25 },
  { x: X0 + 0.5 * G, y: 0,       z: 2 * G, w: 1.5 * G, h: G,       d: G,     rest: 'floor', seed: 26 },
  { x: X0 + G,       y: 1.5 * G, z: G,     w: G,       h: G,       d: G,     rest: 'floor', seed: 27 },
];
const FOLD = (() => {
  const x = X0 + 3.5 * G, z = 1.5 * G;                 // the stack's right side, mid depth
  const open = 2 * CFG.lip.bulge + M.gap.see;          // wet: lips nearly meet, you can only see through
  return { x, z, open, wet: CFG.lip.bulge, dry: (open - M.gap.squeeze) / 2, postX: x + open + POST / 2 };
})();
const SINGLE = { x: X0 - 1.8 * G, z: 3.4 * G };        // centre of the single piece, left of the wall
const FIGURE = { x: X0, z: 3.9 * G };
const CORDS = [
  [[SINGLE.x + 0.9 * G, 0, SINGLE.z + 0.5 * G], [X0 + 0.6 * G, 0, 5.3 * G], [X0 + 2.1 * G, 0, 5.4 * G], [X0 + 3.3 * G, 0, 4.7 * G]],
  [[X0 + 1.4 * G, 0, 3.0 * G], [X0 + 1.9 * G, 0, 4.2 * G], [X0 + 2.1 * G, 0, 5.4 * G]],
];
const BULB = { x: X0 + 3.6 * G, z: 4.5 * G };

// ------------------------------------------------------------------ renderer and scene
const query = new URLSearchParams(location.search);
const AUTO = query.get('auto') === '1';
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: AUTO, powerPreference: 'high-performance' });
renderer.setPixelRatio(AUTO ? 1 : Math.min(window.devicePixelRatio || 1, CFG.pixelRatioMax));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = CFG.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(CFG.colour.dark);
scene.fog = new THREE.Fog(CFG.colour.dark, 1.2 * CFG.floorRadius, 2.6 * CFG.floorRadius);
const camera = new THREE.PerspectiveCamera(CFG.fov, 1, 0.05, 60);

// a quiet surface: flat colour broken by speckle and, for boards, a seam every `board` metres
function surface(hex, { board = 0, across = false, size = 1, rough = 0.9 } = {}) {
  const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), c = new THREE.Color(hex), img = g.createImageData(n, n);
  let s = 12345 + hex; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const k = 0.86 + 0.28 * rnd();
    img.data[i * 4] = 255 * Math.min(1, c.r * k); img.data[i * 4 + 1] = 255 * Math.min(1, c.g * k); img.data[i * 4 + 2] = 255 * Math.min(1, c.b * k); img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (board) { g.fillStyle = 'rgba(0,0,0,.42)'; const step = n * board / size; for (let p = 0; p < n; p += step) across ? g.fillRect(0, p, n, 1.5) : g.fillRect(p, 0, 1.5, n); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 });
  m.userData.size = size;
  return m;
}
function box(mat, w, h, d, x, y, z, parent = scene) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, pos = geo.attributes.position, nor = geo.attributes.normal, s = mat.userData.size || 1;
  for (let i = 0; i < uv.count; i++) {          // metres, so the grain is the same size on every box
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    const a = nx > 0.5 ? pos.getZ(i) : pos.getX(i), b = ny > 0.5 ? pos.getZ(i) : pos.getY(i);
    uv.setXY(i, a / s, b / s);
  }
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

const MAT = {
  floor: surface(CFG.colour.floor, { board: M.prop.gridFine ?? G / 2, size: 1 }),
  daub: surface(CFG.colour.daub, { size: 0.6, rough: 0.95 }),
  wood: surface(CFG.colour.wood, { board: 0.08, size: 0.5, rough: 0.85 }),
  figure: new THREE.MeshStandardMaterial({ color: CFG.colour.figure, roughness: 0.92, metalness: 0 }),
};

function buildStage() {
  const R = CFG.floorRadius, floor = new THREE.Mesh(new THREE.CircleGeometry(2.6 * R, 48), MAT.floor);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const uv = floor.geometry.attributes.uv, p = floor.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
  scene.add(floor);

  // a timber-framed panel of daub wall, its face on z = 0
  const t = CFG.timber, W = CFG.wallWidth, zc = -WALL_T / 2;
  box(MAT.daub, W - 2 * t, WALL_H - 2 * t, WALL_T * 0.8, 0, t, zc);
  box(MAT.wood, W, t, WALL_T, 0, 0, zc); box(MAT.wood, W, t, WALL_T, 0, WALL_H - t, zc);
  box(MAT.wood, t, WALL_H - 2 * t, WALL_T, X0 + t / 2, t, zc); box(MAT.wood, t, WALL_H - 2 * t, WALL_T, -X0 - t / 2, t, zc);
  // the timber post the fold closes against
  box(MAT.wood, POST, WALL_H, POST, FOLD.postX, 0, FOLD.z);

  if (query.get('hang') === '1') box(MAT.wood, 3 * G, 0.1 * G, 2 * G, FOLD.postX - 0.5 * G, WALL_H, G);
}

// a plain standing figure, every proportion a fraction of the character's height
function buildFigure() {
  const H = M.character.height, g = new THREE.Group(), mat = MAT.figure;
  const part = (geo, x, y, z = 0, sx = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, 1, sz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const leg = 0.5 * H, hip = 0.09 * H;
  for (const s of [-1, 1]) {
    part(new THREE.CapsuleGeometry(0.047 * H, leg - 0.094 * H, 4, 10), s * 0.055 * H, leg / 2);
    part(new THREE.CapsuleGeometry(0.032 * H, 0.31 * H, 4, 8), s * 0.142 * H, 0.63 * H).rotation.z = s * 0.07;
  }
  part(new THREE.CapsuleGeometry(hip, 0.2 * H, 6, 14), 0, 0.655 * H, 0, 1.25, 0.82);
  part(new THREE.CapsuleGeometry(0.035 * H, 0.03 * H, 4, 8), 0, 0.86 * H);
  part(new THREE.SphereGeometry(0.066 * H, 16, 12), 0, H - 0.066 * H, 0, 0.92, 1.02);
  g.position.set(FIGURE.x, 0, FIGURE.z); g.rotation.y = 0.5;
  scene.add(g);
}

function buildLights() {
  const L = CFG.lights;
  const spot = (o, shadow) => {
    const s = new THREE.SpotLight(o.colour, o.power, 0, o.angle, o.soft, 2);
    s.position.set(...o.from); s.target.position.set(...o.to); scene.add(s, s.target);
    if (shadow) {
      s.castShadow = true; s.shadow.mapSize.set(CFG.shadowMap, CFG.shadowMap);
      s.shadow.camera.near = 1.5; s.shadow.camera.far = 16; s.shadow.bias = o.bias; s.shadow.normalBias = o.normalBias; s.shadow.radius = 2.5;
    }
    return s;
  };
  spot(L.key, false);
  scene.add(new THREE.HemisphereLight(L.fill.sky, L.fill.ground, L.fill.power));
  spot(L.shadow, true);
}

// ------------------------------------------------------------------ the look on stage
const looks = {};                    // id -> module
let look = null, lookId = '', group = null, lips = [], time = 0;
const state = { dry: 0, agit: 0, scars: 0 };

function place(obj, x, y, z, parent) { obj.position.set(x, y, z); parent.add(obj); return obj; }
function shadows(obj) { obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return obj; }

function buildLook(mod) {
  const g = new THREE.Group();
  // the single piece
  const S = CFG.single;
  const single = place(shadows(mod.makeMass({ w: S.w, h: S.h, d: S.d, seed: S.seed, rest: 'floor' })), SINGLE.x, 0, SINGLE.z, g);
  single.name = 'single';
  // the stack
  for (const b of STACK) place(shadows(mod.makeMass({ w: b.w, h: b.h, d: b.d, seed: b.seed, rest: b.rest })), b.x + b.w / 2, b.y, b.z + b.d / 2, g).name = 'stack';
  // the fold: one lip rooted on the stack, the other on the post, facing each other
  lips = CFG.lip.seeds.map(seed => shadows(mod.makeLip({ h: CFG.lip.h, d: CFG.lip.d, seed })));
  place(lips[0], FOLD.x, 0, FOLD.z, g).name = 'lip';
  place(lips[1], FOLD.x + FOLD.open, 0, FOLD.z, g).name = 'lip'; lips[1].rotation.y = Math.PI;
  // the smaller parts, where the look has them
  if (mod.makeThreads) {
    const [a, b] = CFG.threads;
    place(shadows(mod.makeThreads({ w: a.w, h: a.h, seed: a.seed })), X0 + a.w / 2, 3.5 * G, 0, g).name = 'threads';
    place(shadows(mod.makeThreads({ w: b.w, h: b.h, seed: b.seed })), -X0 - b.w / 2, CFG.timber, 0, g).name = 'threads';
  }
  if (mod.makeCord) for (const pts of CORDS) place(shadows(mod.makeCord({ points: pts.map(p => [p[0], CFG.cord * 0.85, p[2]]), radius: CFG.cord })), 0, 0, 0, g).name = 'cord';
  if (mod.makeBulb) {
    place(shadows(mod.makeBulb({ r: CFG.bulb, seed: 4 })), BULB.x, CFG.bulb * 0.55, BULB.z, g).name = 'bulb';
    place(shadows(mod.makeBulb({ r: CFG.bulb * 0.55, seed: 6 })), BULB.x - 0.7 * G, CFG.bulb * 0.28, BULB.z + 0.5 * G, g).name = 'bulb';
  }
  if (query.get('hang') === '1') place(shadows(mod.makeMass({ w: 1.5 * G, h: 1.5 * G, d: G, seed: 31, rest: 'ceiling' })), FOLD.postX - 0.5 * G, WALL_H - 1.5 * G, G, g).name = 'hanging';
  scene.add(g);
  // a loose scar laid on top of the single piece, tilted to follow the skin it lies on
  if (mod.makeScar) {
    g.updateMatrixWorld(true);
    const len = CFG.scarOnPiece, yaw = 0.5, ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const at = t => new THREE.Vector3(SINGLE.x + 0.05 + (t - 0.5) * len * Math.cos(yaw), S.h + 1, SINGLE.z + 0.1 - (t - 0.5) * len * Math.sin(yaw));
    const top = t => { ray.set(at(t), down); const hit = ray.intersectObject(single, true)[0]; return hit ? hit.point.y : S.h; };
    const y0 = top(0.08), y1 = top(0.92), ym = top(0.5);
    const scar = shadows(mod.makeScar({ length: len, seed: 2 }));
    const a = at(0); scar.position.set(a.x, Math.max((y0 + y1) / 2, ym) - (y1 - y0) / 2, a.z);
    scar.rotation.order = 'YZX'; scar.rotation.y = yaw; scar.rotation.z = Math.atan2(y1 - y0, len * 0.84);
    scar.name = 'scar'; g.add(scar);
  }
  return g;
}

function applyFold() {
  const b = FOLD.wet + (FOLD.dry - FOLD.wet) * state.dry;
  lips.forEach((lip, i) => { lip.set(b, state.dry); lip.scar(i === 0 ? Math.ceil(state.scars / 2) : Math.floor(state.scars / 2)); });
}

function setLook(id) {
  const mod = looks[id];
  if (!mod) throw new Error(`no look called "${id}"`);
  if (group) { scene.remove(group); group.traverse(o => o.geometry && o.geometry.dispose()); }
  look = mod; lookId = id;
  group = buildLook(mod);
  applyFold();
  mod.setAgitation?.(state.agit);
  mod.update?.(0, time);
  document.getElementById('title').textContent = mod.title;
  document.getElementById('desc').textContent = mod.describe;
  for (const b of document.querySelectorAll('#looks button')) b.setAttribute('aria-pressed', String(b.dataset.look === id));
}

// ------------------------------------------------------------------ camera: turn, zoom, move
const orbit = { az: 0, el: 0.1, dist: 6, target: new THREE.Vector3(), preset: '' };
function fitDistance(c) {
  if (c.dist) return c.dist;
  const t = Math.tan(THREE.MathUtils.degToRad(CFG.fov) / 2);
  return Math.max(c.fit[1] / 2 / t, c.fit[0] / 2 / (t * camera.aspect));
}
function setCam(name) {
  const c = CFG.cams[name];
  if (!c) throw new Error(`no view called "${name}"`);
  orbit.az = c.az; orbit.el = c.el; orbit.target.set(...c.target); orbit.dist = fitDistance(c); orbit.preset = name;
  for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', String(b.dataset.cam === name));
}
function moved() { if (orbit.preset) { orbit.preset = ''; for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', 'false'); } }
function placeCamera() {
  const o = CFG.orbit;
  orbit.el = THREE.MathUtils.clamp(orbit.el, o.elMin, o.elMax);
  orbit.dist = THREE.MathUtils.clamp(orbit.dist, o.distMin, o.distMax);
  orbit.target.x = THREE.MathUtils.clamp(orbit.target.x, X0 - 4 * G, -X0 + 2 * G);
  orbit.target.y = THREE.MathUtils.clamp(orbit.target.y, 0.1, WALL_H);
  orbit.target.z = THREE.MathUtils.clamp(orbit.target.z, -G, 7 * G);
  const ce = Math.cos(orbit.el);
  camera.position.set(orbit.target.x + orbit.dist * Math.sin(orbit.az) * ce, orbit.target.y + orbit.dist * Math.sin(orbit.el), orbit.target.z + orbit.dist * Math.cos(orbit.az) * ce);
  camera.lookAt(orbit.target);
}
function pan(dx, dy) {
  const k = 2 * orbit.dist * Math.tan(THREE.MathUtils.degToRad(CFG.fov) / 2) / canvas.clientHeight;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  orbit.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
}
const touches = new Map();
let pinch = null;
const pinchNow = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  pinch = touches.size === 2 ? pinchNow() : null;
  document.getElementById('hint').classList.add('gone');
});
canvas.addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (touches.size === 1) {
    if (e.buttons & 2 || e.shiftKey) pan(dx, dy);
    else { orbit.az -= dx * CFG.orbit.turn; orbit.el += dy * CFG.orbit.turn; }
  } else if (touches.size === 2 && pinch) {
    const now = pinchNow();
    if (now.d > 1 && pinch.d > 1) orbit.dist *= pinch.d / now.d;
    pan(now.x - pinch.x, now.y - pinch.y); pinch = now;
  }
  moved(); draw();
});
const lift = e => { touches.delete(e.pointerId); pinch = touches.size === 2 ? pinchNow() : null; };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', e => { e.preventDefault(); orbit.dist *= Math.exp(e.deltaY * 0.0012); moved(); draw(); document.getElementById('hint').classList.add('gone'); }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ------------------------------------------------------------------ frames
function resize() {
  const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (orbit.preset) orbit.dist = fitDistance(CFG.cams[orbit.preset]);
}
function render() { placeCamera(); renderer.render(scene, camera); }
function draw() { if (AUTO) render(); }          // with a running loop the next frame picks the change up
function advance(dt) { time += dt; look?.update?.(dt, time); }
let last = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  advance(dt); render();
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ controls on screen
function buildControls() {
  const row = document.getElementById('looks');
  for (const id of CFG.looks) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.look = id;
    b.textContent = looks[id] ? looks[id].title : `${id} (missing)`; b.disabled = !looks[id];
    b.addEventListener('click', () => { setLook(id); draw(); });
    row.append(b);
  }
  const views = document.getElementById('views');
  for (const name of Object.keys(CFG.cams)) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.cam = name; b.textContent = name[0].toUpperCase() + name.slice(1);
    b.addEventListener('click', () => { setCam(name); draw(); });
    views.append(b);
  }
  document.getElementById('dry').addEventListener('input', e => { state.dry = +e.target.value; applyFold(); draw(); });
  document.getElementById('agit').addEventListener('input', e => { state.agit = +e.target.value; look?.setAgitation?.(state.agit); draw(); });
  document.getElementById('scar').addEventListener('click', () => setScars(state.scars + 1));
  document.getElementById('clear').addEventListener('click', () => setScars(0));
}
function setScars(n) {
  state.scars = Math.max(0, Math.min(CFG.scarsMax, Math.round(n)));
  applyFold();
  document.getElementById('scar').textContent = state.scars ? `Add a scar (${state.scars}${state.scars === CFG.scarsMax ? ', full' : ''})` : 'Add a scar';
  draw();
}

// ------------------------------------------------------------------ start
const ready = (async () => {
  buildStage(); buildFigure(); buildLights();
  const loaded = await Promise.allSettled(CFG.looks.map(id => import(`./looks/${id}.js`)));
  loaded.forEach((r, i) => { if (r.status === 'fulfilled') looks[CFG.looks[i]] = r.value; else console.error(`look "${CFG.looks[i]}" failed to load:`, r.reason); });
  buildControls();
  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  resize();
  const want = query.get('look');
  setLook(looks[want] ? want : CFG.looks.find(id => looks[id]));
  setCam(CFG.cams[query.get('cam')] ? query.get('cam') : 'front');
  render();
  if (!AUTO) requestAnimationFrame(t => { last = t; loop(t); });
})();

const tris = o => { let n = 0; o.traverse(m => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return Math.round(n); };
window.__look = {
  ready,
  set: async id => { await ready; setLook(id); draw(); },
  cam: async name => { await ready; setCam(name); draw(); },
  dry: async k => { await ready; state.dry = Math.max(0, Math.min(1, +k)); document.getElementById('dry').value = state.dry; applyFold(); draw(); },
  agitate: async k => { await ready; state.agit = Math.max(0, Math.min(1, +k)); document.getElementById('agit').value = state.agit; look?.setAgitation?.(state.agit); draw(); },
  // move time on by this many seconds, then render one frame
  step: async (seconds = 0) => { await ready; for (let left = Math.max(0, +seconds); left > 1e-6; left -= 1 / 30) advance(Math.min(1 / 30, left)); render(); },
  scar: async n => { await ready; setScars(n); },
  // triangles per kind of part, for the budget
  stats: () => { const out = { look: lookId }; group?.children.forEach(o => { (out[o.name] ??= []).push(tris(o)); }); return out; },
};
