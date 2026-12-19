// Look: plain. A neutral stand-in, so the kit can be built and judged before the real looks
// arrive: smooth rounded lumps in one dull red-brown, no surface detail. It is also what the
// kit falls back on for the small parts when another look leaves them out.
// The contract every look follows is in README.md.
import * as THREE from '../../vendor/three.module.js';

export const id = 'plain';
export const title = 'Plain lumps';
export const describe = 'Smooth rounded lumps in one dull red-brown: a neutral stand-in with no surface detail.';

const CFG = {
  wet: 0x84463f, dry: 0xc7ae96, pale: 0xe9dcc8, flushed: 0x55191f,
  shapes: 6,             // different lumps per kind of piece; the seed picks one and mirrors it
  round: 0.68,           // 1 is a ball, lower is boxier
  lumpy: 0.13,           // how far the surface wanders, as a share of the piece
  sag: 0.1,              // how much wider a lump sits at its foot than at its crown
  shade: 0.3,            // how much darker a lump is at its foot
};

const wet = new THREE.Color(CFG.wet), dry = new THREE.Color(CFG.dry), flushed = new THREE.Color(CFG.flushed);
const body = new THREE.MeshStandardMaterial({ color: CFG.wet, roughness: 0.5, vertexColors: true });
const pale = new THREE.MeshStandardMaterial({ color: CFG.pale, roughness: 0.6 });
const glossy = new THREE.MeshStandardMaterial({ color: CFG.pale, roughness: 0.18 });
let mood = 0;

function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const boxy = (v, e = CFG.round) => Math.sign(v) * Math.abs(v) ** e;

// A ball pushed into the unit box (x and z from -0.5 to 0.5, y from 0 to 1) by `fit`,
// with a slow seeded wobble so no two shapes match. Normals are smoothed across the ball's seam.
function lump(seed, fit) {
  const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position, r = rng(seed);
  const wave = [0, 1, 2].map(() => ({ kx: 1 + r() * 2.5, ky: 1 + r() * 2.5, kz: 1 + r() * 2.5, ph: r() * 6.28 }));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 - CFG.lumpy + CFG.lumpy * wave.reduce((n, w) => n + Math.sin(w.kx * x + w.ky * y + w.kz * z + w.ph), 0) / 3;
    const sag = 1 - CFG.sag * (y + 1) / 2;
    p.setXYZ(i, ...fit(boxy(x) * k * sag, boxy(y) * k, boxy(z) * k * sag));
  }
  // darker toward the foot, so stacked lumps read apart
  const shade = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) shade.fill(1 - CFG.shade * (1 - Math.min(1, Math.max(0, p.getY(i)))) ** 2, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  g.computeVertexNormals();
  const n = g.attributes.normal, cols = 17, rows = 11, sum = new THREE.Vector3();
  const blend = ids => { sum.set(0, 0, 0); for (const i of ids) sum.add(new THREE.Vector3().fromBufferAttribute(n, i)); sum.normalize(); for (const i of ids) n.setXYZ(i, sum.x, sum.y, sum.z); };
  for (let row = 1; row < rows - 1; row++) blend([row * cols, row * cols + cols - 1]);
  blend(Array.from({ length: cols }, (_, i) => i)); blend(Array.from({ length: cols }, (_, i) => (rows - 1) * cols + i));
  return g;
}
const FIT = {
  floor: (x, y, z) => [x / 2, (y + 1) / 2, z / 2],
  ceiling: (x, y, z) => [x / 2, (y + 1) / 2, z / 2],
  wall: (x, y, z) => [x / 2, (y + 1) / 2, Math.max(0, z) - 0.5],          // flat back on z = -0.5
  lip: (x, y, z) => [Math.max(0, x), (boxy(y, 0.5) + 1) / 2, z / 2],      // rooted on x = 0, tall and full
};
const shapes = new Map();
const shape = (kind, seed) => { const key = kind + Math.abs(seed) % CFG.shapes; if (!shapes.has(key)) shapes.set(key, lump(key.length * 31 + Math.abs(seed) % CFG.shapes, FIT[kind])); return shapes.get(key); };

export function makeMass({ w, h, d, seed = 1, rest = 'floor' }) {
  const mesh = new THREE.Mesh(shape(rest, seed), body), turn = Math.abs(seed >> 3) % 2;
  mesh.scale.set(w, h, d);
  if (rest !== 'wall' && turn) mesh.scale.x = -w;                // a mirror image: twice the variety for free
  const g = new THREE.Group(); g.add(mesh);
  return g;
}

export function makeLip({ h, d, seed = 1 }) {
  const mat = body.clone(), mesh = new THREE.Mesh(shape('lip', seed), mat), g = new THREE.Group(), ridges = [], r = rng(seed + 5);
  g.add(mesh);
  g.set = (bulge, dryness) => {
    mesh.scale.set(Math.max(0.01, bulge), h * (1 - 0.03 * dryness), d * (1 - 0.08 * dryness));
    mat.color.copy(body.color).lerp(dry, dryness * 0.85); mat.roughness = 0.5 + 0.45 * dryness;
  };
  g.scar = n => {
    while (ridges.length < n) {                                 // a pale ridge across the crest, in the lip's own unit space
      const ridge = new THREE.Mesh(shape('floor', ridges.length + seed), pale);
      ridge.scale.set(0.16, 0.022, 0.62); ridge.position.set(0.9, 0.25 + r() * 0.5, (r() - 0.5) * 0.2); ridge.rotation.x = (r() - 0.5) * 0.9;
      mesh.add(ridge); ridges.push(ridge);
    }
  };
  g.set(0.3, 0);
  return g;
}

// A pale ridge along +x, centred on the origin, half sunk into a surface that faces +y.
export function makeScar({ length, seed = 1 }) {
  const mesh = new THREE.Mesh(shape('floor', seed), pale);
  mesh.scale.set(length, 0.035, 0.07); mesh.position.y = -0.012;
  const g = new THREE.Group(); g.add(mesh);
  return g;
}

// Pale roots over a w by h patch in the x-y plane, facing +z. Origin: the middle of the patch's lower edge.
export function makeThreads({ w, h, seed = 1 }) {
  const g = new THREE.Group(), r = rng(seed);
  for (let i = 0; i < 7; i++) {
    let x = (r() - 0.5) * w * 0.3, y = 0;
    const pts = [new THREE.Vector3(x, y, 0.012)], lean = (r() - 0.5) * w * 0.25, reach = h * (0.5 + r() * 0.5);
    for (let k = 1; k <= 5; k++) { x = Math.max(-w / 2, Math.min(w / 2, x + lean + (r() - 0.5) * w * 0.14)); y = reach * k / 5; pts.push(new THREE.Vector3(x, y, 0.012)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.008 + r() * 0.008, 4), pale));
  }
  return g;
}

export function makeCord({ points, radius = 0.04 }) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 6, radius, 6), body));
  return g;
}

export function makeBulb({ r, seed = 1 }) {
  const mesh = new THREE.Mesh(shape('floor', seed), glossy);
  mesh.scale.set(r * 2, r * 2, r * 2); mesh.position.y = -r;
  const g = new THREE.Group(); g.add(mesh);
  return g;
}

export function setAgitation(k) { mood = k; body.color.copy(wet).lerp(flushed, k * 0.7); }
// A slow glisten that quickens with the mood. Shapes never move.
export function update(dt, t) { body.roughness = 0.5 - 0.1 * Math.sin(t * (0.9 + 3 * mood)); }
