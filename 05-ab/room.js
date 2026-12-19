// The Flesh, round 05: the two rooms, their props and the stand-in figure.
//
// Every room size comes from METRICS. One call to block() makes both the mesh you see
// and the box you bump into, so the two cannot drift apart.
import * as THREE from '../vendor/three.module.js';
import { METRICS as M } from './metrics.js';

const CFG = {
  tile: 1,                   // one texture repeat covers this many metres
  leaf: 0.06,                // thickness of a door leaf
  rail: 1.2,                 // height of the rail that runs round the granary walls
  brace: 0.7,                // how far a knee brace reaches along post and beam
  frameDepth: 0.5,           // a cellar door frame, measured along the passage
  frames: 3,                 // door frames along the cellar unless a test asks otherwise
  probe: 1,                  // height at which measure() probes widths
  grid: 1,                   // spacing of the floor grid (G)
  // man-made props, real-world sizes: they are the scale references
  sack: { w: 0.75, h: 0.26, d: 0.45 },
  barrel: { r: 0.32, h: 0.9 },
  pitchfork: { h: 1.6, lean: 0.2 },
  stake: { w: 0.07, h: 0.65 },
  colour: { planks: 0x9a7a55, deck: 0x6f5a42, daub: 0xcbbf9f, wood: 0x6e4f33, door: 0x5a4028, brick: 0x9a6a55, stone: 0x8a8378,
            sack: 0xb9a57c, hoop: 0x2e2a26, iron: 0x4a4d52, skin: 0xd9b08c, hair: 0x3a2a20, adult: 0x4f6d8a, child: 0xb08a3e, legs: 0x3a3a40 },
};

// ---------------------------------------------------------------- textures and materials
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// A small grey texture drawn in code; the material's colour tints it.
function texture(seed, draw, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) { const v = r() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${r() * .05})`; g.fillRect(r() * size, r() * size, 2 + r() * 10, 2 + r() * 10); }
  draw(g, size, r);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const line = (g, x0, y0, x1, y1, style, w = 1) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
const TEX = {
  // five boards to the metre, running up the texture
  planks: texture(1, (g, s, r) => { for (let i = 0; i < 5; i++) { const x = i * s / 5; g.fillStyle = `rgba(0,0,0,${r() * .14})`; g.fillRect(x, 0, s / 5, s);
    for (let k = 0; k < 9; k++) line(g, x + r() * s / 5, 0, x + r() * s / 5, s, 'rgba(60,40,20,.10)');
    line(g, x, 0, x, s, 'rgba(20,12,6,.75)', 3); } }),
  grain: texture(2, (g, s, r) => { for (let k = 0; k < 60; k++) { const x = r() * s; line(g, x, 0, x + (r() - .5) * 8, s, `rgba(30,18,8,${.05 + r() * .12})`, 1 + r() * 2); } }),
  daub: texture(3, (g, s, r) => { for (let k = 0; k < 40; k++) { const v = r() < .5 ? 70 : 255; g.fillStyle = `rgba(${v},${v},${v},${r() * .06})`; g.beginPath(); g.arc(r() * s, r() * s, 8 + r() * 30, 0, 7); g.fill(); } }),
  // four bricks by eight courses to the metre
  brick: texture(4, (g, s, r) => { const bw = s / 4, bh = s / 8;
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const x = i * bw + (j % 2) * bw / 2; g.fillStyle = `rgba(${r() < .5 ? 0 : 120},20,0,${r() * .22})`; g.fillRect(x, j * bh, bw, bh);
      g.strokeStyle = 'rgba(225,215,200,.85)'; g.lineWidth = 3; g.strokeRect(x, j * bh, bw, bh); } }),
  flags: texture(5, (g, s, r) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { g.fillStyle = `rgba(0,0,0,${r() * .16})`; g.fillRect(i * s / 2, j * s / 2, s / 2, s / 2);
    g.strokeStyle = 'rgba(25,22,20,.7)'; g.lineWidth = 4; g.strokeRect(i * s / 2, j * s / 2, s / 2, s / 2); } }),
};
const lit = (color, map) => new THREE.MeshLambertMaterial(map ? { color, map } : { color });
const MAT = {
  planks: lit(CFG.colour.planks, TEX.planks), deck: lit(CFG.colour.deck, TEX.planks), daub: lit(CFG.colour.daub, TEX.daub),
  wood: lit(CFG.colour.wood, TEX.grain), door: lit(CFG.colour.door, TEX.planks), brick: lit(CFG.colour.brick, TEX.brick),
  vault: lit(0x7a5546, TEX.brick), stone: lit(CFG.colour.stone, TEX.flags), sack: lit(CFG.colour.sack, TEX.daub),
  hoop: lit(CFG.colour.hoop), iron: lit(CFG.colour.iron), skin: lit(CFG.colour.skin), hair: lit(CFG.colour.hair), legs: lit(CFG.colour.legs),
  adult: lit(CFG.colour.adult), child: lit(CFG.colour.child), steel: lit(0xc8ccd2),
};

// ---------------------------------------------------------------- building blocks
// A box geometry whose texture keeps the same size in metres on every face.
function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];          // +x -x +y -y +z -z
  for (let i = 0; i < uv.count; i++) { const [a, b] = faces[i >> 2]; uv.setXY(i, uv.getX(i) * a / CFG.tile, uv.getY(i) * b / CFG.tile); }
  return g;
}
const shade = (mesh, cast = true) => { mesh.castShadow = cast; mesh.receiveShadow = true; return mesh; };

// The mesh and the collision box, from the same six numbers. `to` is { group, world, keep }.
// tags.solid = false makes it look only; tags.cast = false stops it throwing a shadow.
function block(to, mat, x0, x1, y0, y1, z0, z1, tags = {}) {
  const { solid = true, cast = true, parent = to.group, ...rest } = tags;
  const mesh = shade(new THREE.Mesh(boxGeo(x1 - x0, y1 - y0, z1 - z0), mat), cast);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  parent.add(mesh);
  if (solid) to.world.add({ x0, x1, y0, y1, z0, z1, keep: to.keep, ...rest });
  return mesh;
}

// A wall on one side of the floor, built outward from its inner face, with an optional door.
// The wall is its own group so it can be hidden when the camera looks in from outside.
function wall(room, side, mat, door = null) {
  const { x0, x1, z0, z1 } = room.bounds, H = room.height, t = M.wall.thickness;
  const alongX = side === 'north' || side === 'south', sign = side === 'south' || side === 'east' ? 1 : -1;
  const face = side === 'south' ? z1 : side === 'north' ? z0 : side === 'east' ? x1 : x0;
  const [u0, u1] = alongX ? [x0 - t, x1 + t] : [z0, z1];
  const group = new THREE.Group();
  group.userData.inner = { axis: alongX ? 'z' : 'x', face, sign };
  room.group.add(group); room.walls[side] = group;
  // u runs along the wall, n is the depth outward from the inner face (negative: into the room)
  const put = (m, ua, ub, ya, yb, na, nb, tags = {}) => {
    const a = face + sign * na, b = face + sign * nb, lo = Math.min(a, b), hi = Math.max(a, b);
    const all = { kind: 'wall', name: `${side} wall`, cast: false, parent: group, ...tags };
    return alongX ? block(room, m, ua, ub, ya, yb, lo, hi, all) : block(room, m, lo, hi, ya, yb, ua, ub, all);
  };
  if (!door) { put(mat, u0, u1, 0, H, 0, t); return { put, group }; }
  const w = M.door.width, h = M.door.height, a = door.at - w / 2, b = door.at + w / 2, c = M.door.frame;
  put(mat, u0, a, 0, H, 0, t); put(mat, b, u1, 0, H, 0, t); put(mat, a, b, h, H, 0, t);
  put(MAT.door, a, b, 0, h, (t - CFG.leaf) / 2, (t + CFG.leaf) / 2, { kind: 'door', name: door.name });
  for (const [ua, ub, ya, yb] of [[a - c, a, 0, h + c], [b, b + c, 0, h + c], [a, b, h, h + c]]) put(MAT.wood, ua, ub, ya, yb, -0.03, 0, { solid: false });
  room.doors[door.name] = alongX ? { name: door.name, x: door.at, z: face + sign * t / 2, across: 'x', side } : { name: door.name, x: face + sign * t / 2, z: door.at, across: 'z', side };
  return { put, group };
}

function begin(kind, world, bounds, height, floorMat, ceilingMat) {
  const group = new THREE.Group(), t = M.wall.thickness;
  const room = { kind, world, group, keep: true, bounds, height, walls: {}, doors: {}, posts: [], frames: [], views: {} };
  world.bounds = bounds;
  const { x0, x1, z0, z1 } = bounds;
  block(room, floorMat, x0 - t, x1 + t, -t, 0, z0 - t, z1 + t, { kind: 'floor', name: 'floor', cast: false });
  room.ceiling = block(room, ceilingMat, x0 - t, x1 + t, height, height + t, z0 - t, z1 + t, { kind: 'ceiling', name: 'ceiling', cast: false });
  // Hide whatever stands between an outside camera and the room: a doll's-house cut.
  room.cut = cam => {
    room.ceiling.visible = cam.y < height;
    for (const w of Object.values(room.walls)) { const { axis, face, sign } = w.userData.inner; w.visible = (cam[axis] - face) * sign < 0; }
  };
  return room;
}

// Sizes read back from the built boxes, not from METRICS, so a tester can compare the two.
function measurer(room) {
  const { world } = room, r = n => Math.round(n * 1000) / 1000, y = CFG.probe;
  const of = (...kinds) => b => kinds.includes(b.kind);
  const len = (axis, p, only, range) => { const [a, b] = world.span(axis, p, range, only); return r(b - a); };
  const opening = (x, z, across) => ({ width: len(across, { x, y, z }, of('wall', 'frame')), height: len('y', { x, y, z }, of('wall', 'frame', 'floor', 'ceiling')) });
  return {
    width: (z = 0.6) => len('x', { x: 0, y, z }, of('wall')),
    depth: () => len('z', { x: room.bounds.x0 + 0.05, y, z: 0.6 }, of('wall')),
    ceiling: (x = 0, z = 0.6) => len('y', { x, y, z }, of('floor', 'ceiling')),
    under: (kind, x, z) => len('y', { x, y, z }, of('floor', 'ceiling', kind)),
    door: name => { const d = room.doors[name]; return opening(d.x, d.z, d.across); },
    opening, r,
  };
}

// ---------------------------------------------------------------- the granary
// A timber-post storeroom: entrance in the south wall, back door in the north wall,
// two posts across the middle carrying a tie beam. options.props: false, or a list of
// names from 'sacks', 'barrel', 'pitchfork', 'stakes'. options.width, depth and ceiling
// replace the METRICS sizes, for a test that is about the room itself.
export function granary(world, options = {}) {
  const W = options.width ?? M.granary.width, D = options.depth ?? M.granary.depth, H = options.ceiling ?? M.ceiling.granary, p = M.granary.post, s = M.granary.postSpacing;
  const room = begin('granary', world, { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2 }, H, MAT.planks, MAT.deck);
  const { x0, x1, z0, z1 } = room.bounds;
  const walls = { south: wall(room, 'south', MAT.daub, { at: 0, name: 'entrance' }), north: wall(room, 'north', MAT.daub, { at: 0, name: 'back door' }),
                  east: wall(room, 'east', MAT.daub), west: wall(room, 'west', MAT.daub) };
  const beams = [];
  for (let z = 0; z < D / 2 - p; z += s) for (const zz of z ? [z, -z] : [0]) beams.push(zz);
  for (const z of beams) {
    block(room, MAT.wood, x0, x1, H - p, H, z - p / 2, z + p / 2, { kind: 'beam', name: 'tie beam' });
    for (const side of ['east', 'west']) walls[side].put(MAT.wood, z - p / 2, z + p / 2, 0, H - p, -p / 2, 0, { kind: 'stud', name: 'wall post', cast: true });
  }
  for (const [side, w] of Object.entries(walls)) {                         // the timber frame showing in the daub
    const [a, b] = side === 'north' || side === 'south' ? [x0, x1] : [z0, z1], gap = room.doors[side === 'south' ? 'entrance' : 'back door'];
    const runs = side === 'north' || side === 'south' ? [[a, gap.x - M.door.width / 2 - M.door.frame], [gap.x + M.door.width / 2 + M.door.frame, b]] : [[a, b]];
    for (const [ua, ub] of runs) w.put(MAT.wood, ua, ub, CFG.rail, CFG.rail + p / 2, -0.03, 0, { solid: false });
  }
  for (const [i, x] of [-s / 2, s / 2].entries()) {
    const name = i ? 'east post' : 'west post';
    block(room, MAT.wood, x - p / 2, x + p / 2, 0, H - p, -p / 2, p / 2, { kind: 'post', name });
    room.posts.push({ name, x, z: 0, size: p, x0: x - p / 2, x1: x + p / 2, z0: -p / 2, z1: p / 2 });
    for (const dir of [-1, 1]) {                                           // knee braces, above head height
      const b = shade(new THREE.Mesh(boxGeo(CFG.brace * Math.SQRT2, p * 0.5, p * 0.5), MAT.wood));
      b.position.set(x + dir * (p / 2 + CFG.brace / 2), H - p - CFG.brace / 2, 0); b.rotation.z = dir * Math.PI / 4;
      room.group.add(b);
    }
  }
  const props = makeProps(room), want = options.props === false ? [] : options.props || ['sacks', 'barrel', 'pitchfork', 'stakes'];
  if (want.includes('sacks')) props.sacks({ at: [x0 + CFG.sack.d / 2 + 0.08, z1 - 1.3] });
  if (want.includes('barrel')) props.barrel({ at: [x1 - CFG.barrel.r - 0.12, z1 - CFG.barrel.r - 0.15] });
  if (want.includes('pitchfork')) props.pitchfork({ at: [-M.door.width / 2 - 0.7, z1 - 0.04] });
  if (want.includes('stakes')) for (const dz of [0.7, 1.25, 1.8]) props.stake({ at: [x1 - 0.3, z1 - 1.2 - dz] });

  const m = measurer(room);
  room.measure = () => ({ room: 'granary', width: m.width(), depth: m.depth(), ceiling: m.ceiling(), underBeam: m.under('beam', 0.6, 0),
    door: m.door('entrance'), backDoor: m.door('back door'),
    postSpacing: m.r(room.posts[1].x - room.posts[0].x), post: m.r(world.boxes.find(b => b.kind === 'post').x1 - world.boxes.find(b => b.kind === 'post').x0) });
  room.start = { at: [0, z1 - M.camera.distanceIndoor - 0.4], yaw: 0 };
  room.views.wide = { from: [0.62, 0.72, 0.78], fov: 38 };
  guides(room);
  return room;
}

// ---------------------------------------------------------------- the cellar
// A brick passage running north from its entrance, with door frames along it.
// options.frames: how many frames, or a list of z positions. options.width, length and
// ceiling replace the METRICS sizes, for a test that is about the room itself.
export function cellar(world, options = {}) {
  const W = options.width ?? M.cellar.width, L = options.length ?? M.cellar.length, H = options.ceiling ?? M.ceiling.cellar, dw = M.door.width, dh = M.door.height, f = CFG.frameDepth;
  const room = begin('cellar', world, { x0: -W / 2, x1: W / 2, z0: -L / 2, z1: L / 2 }, H, MAT.stone, MAT.vault);
  const { x0, x1, z0, z1 } = room.bounds;
  wall(room, 'south', MAT.brick, { at: 0, name: 'entrance' }); wall(room, 'north', MAT.brick); wall(room, 'east', MAT.brick); wall(room, 'west', MAT.brick);
  const n = options.frames ?? CFG.frames, at = Array.isArray(n) ? n : Array.from({ length: n }, (_, i) => z1 - (i + 1) * L / (n + 1));
  for (const [i, z] of at.entries()) {
    const tags = { kind: 'frame', name: `door frame ${i + 1}` };
    block(room, MAT.stone, x0, -dw / 2, 0, H, z - f / 2, z + f / 2, tags);
    block(room, MAT.stone, dw / 2, x1, 0, H, z - f / 2, z + f / 2, tags);
    block(room, MAT.stone, -dw / 2, dw / 2, dh, H, z - f / 2, z + f / 2, tags);
    room.frames.push({ name: tags.name, x: 0, z, depth: f, x0: -dw / 2, x1: dw / 2, z0: z - f / 2, z1: z + f / 2 });
  }
  const m = measurer(room), clear = (at[0] ?? z0) + (z1 - (at[0] ?? z0)) / 2;        // a spot between the entrance and the first frame
  room.measure = () => ({ room: 'cellar', width: m.width(clear), length: m.depth(), ceiling: m.ceiling(0, clear), door: m.door('entrance'),
    frames: room.frames.map(fr => ({ z: m.r(fr.z), ...m.opening(fr.x, fr.z, 'x') })) });
  room.start = { at: [0, z1 - M.camera.distanceIndoor - 0.4], yaw: 0 };
  room.views.wide = { from: [1, 0.8, 0.3], fov: 38 };
  guides(room);
  return room;
}

export const ROOMS = { granary, cellar };

// ---------------------------------------------------------------- props
// Man-made things of known size. `to` is { group, world, keep }: a room, or a variant's content.
export function makeProps(to) {
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); to.group.add(shade(mesh)); return mesh; };
  const solid = (name, x, z, w, h, d, y0 = 0, tags = {}) => to.world.add({ x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, z0: z - d / 2, z1: z + d / 2, kind: 'prop', name, keep: to.keep, ...tags });
  const props = {
    // one grain sack lying flat; turn: true lays it along x instead of z
    sack({ at: [x, z], y = 0, turn = false }) {
      const { w, h, d } = CFG.sack, m = add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6), MAT.sack), x, y + h / 2, z);
      m.scale.set(turn ? w : d, h, turn ? d : w);
      return solid('sack', x, z, turn ? w : d, h, turn ? d : w, y);
    },
    // five sacks heaped against a wall that runs along z
    sacks({ at: [x, z] }) {
      const { w, h, d } = CFG.sack;
      props.sack({ at: [x, z - w / 2 - 0.02] }); props.sack({ at: [x, z + w / 2 + 0.02] }); props.sack({ at: [x + d + 0.02, z + 0.1] });
      props.sack({ at: [x + 0.02, z], y: h * 0.85 }); props.sack({ at: [x + 0.04, z + 0.05], y: h * 1.7 });
    },
    barrel({ at: [x, z] }) {
      const { r, h } = CFG.barrel;
      add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, h, 14), MAT.wood), x, h / 2, z);
      add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h * 0.5, 14), MAT.wood), x, h / 2, z);
      for (const k of [0.2, 0.8]) add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.05, 14), MAT.hoop), x, h * k, z);
      return solid('barrel', x, z, r * 2, h, r * 2);
    },
    // leans against the wall behind it (toward +z)
    pitchfork({ at: [x, z] }) {
      const { h, lean } = CFG.pitchfork, g = new THREE.Group();
      const shaft = new THREE.Mesh(boxGeo(0.035, h * 0.8, 0.035), MAT.wood); shaft.position.y = h * 0.4; g.add(shade(shaft));
      const bar = new THREE.Mesh(boxGeo(0.2, 0.02, 0.02), MAT.iron); bar.position.y = h * 0.8; g.add(shade(bar));
      for (const dx of [-0.09, 0, 0.09]) { const tine = new THREE.Mesh(boxGeo(0.015, h * 0.2, 0.015), MAT.iron); tine.position.set(dx, h * 0.9, 0); g.add(shade(tine)); }
      g.position.set(x, 0, z - Math.sin(lean) * h); g.rotation.x = lean; to.group.add(g);
      return solid('pitchfork', x, z - Math.sin(lean) * h / 2, 0.22, h * Math.cos(lean), Math.sin(lean) * h, 0, { cam: false });
    },
    // any other man-made box: a lintel, a board, a crate. material: 'wood', 'stone', 'brick' or 'planks'
    block({ x: [x0, x1], y: [y0, y1], z: [z0, z1], material = 'wood', name = 'block', solid: isSolid = true }) {
      return block(to, MAT[material], x0, x1, y0, y1, z0, z1, { kind: 'prop', name, solid: isSolid });
    },
    stake({ at: [x, z] }) {
      const { w, h } = CFG.stake;
      add(new THREE.Mesh(boxGeo(w, h, w), MAT.wood), x, h / 2, z);
      return solid('stake', x, z, w, h, w, 0, { cam: false });
    },
  };
  return props;
}

// ---------------------------------------------------------------- the figure
// A stand-in person. Every proportion is a fraction of the height it is given, so the
// figure is the ruler: change METRICS and it changes with them. It faces -z.
const BODY = { hip: 0.48, shoulder: 0.81, chest: 0.25, depth: 0.13, limb: 0.085, arm: 0.36, head: 0.066 };
export function makeFigure(spec = M.character, tunic = MAT.adult) {
  const h = spec.height, B = BODY, hip = B.hip * h, upper = h - hip, torso = (B.shoulder - B.hip) * h, root = new THREE.Group();
  const box = (parent, mat, w, hh, d, x, y, z) => { const m = shade(new THREE.Mesh(boxGeo(w, hh, d), mat)); m.position.set(x, y, z); parent.add(m); return m; };
  // a limb hangs from its pivot
  const limb = (parent, mat, len, x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g); box(g, mat, B.limb * h, len, B.limb * h, 0, -len / 2, 0); return g; };
  const legs = [-1, 1].map(s => limb(root, MAT.legs, hip, s * B.chest * h * 0.26, hip));
  const chest = new THREE.Group(); root.add(chest);
  box(chest, tunic, B.chest * h, torso, B.depth * h, 0, torso / 2, 0);
  box(chest, tunic, B.chest * h * 1.04, hip * 0.3, B.depth * h * 1.1, 0, -hip * 0.12, 0);                  // skirt of the tunic
  const arms = [-1, 1].map(s => limb(chest, tunic, B.arm * h, s * (B.chest + B.limb) * h / 2, torso - 0.02));
  const headY = upper - B.head * h;
  const ball = (mat, r, y, z) => { const m = shade(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat)); m.position.set(0, y, z); chest.add(m); };
  ball(MAT.skin, B.head * h, headY, 0); ball(MAT.hair, B.head * h * 1.08, headY + B.head * h * 0.2, B.head * h * 0.25);
  box(chest, MAT.skin, 0.02 * h, 0.03 * h, 0.02 * h, 0, headY, -B.head * h);                               // a nose, so you can tell which way it faces
  const blade = box(arms[1], MAT.steel, 0.03, 0.75, 0.012, 0, -B.arm * h - 0.3, 0); blade.visible = false;
  const fig = {
    group: root, height: h,
    // stride is the walk phase; walk, crouch, squeeze, swing and cast each run from 0 to 1
    pose({ stride = 0, walk = 0, crouch = 0, squeeze = 0, swing = 0, cast = 0 } = {}) {
      const lean = 0.7 * crouch, drop = (h - (spec.crouch ?? h)) * crouch;
      const leg = hip - Math.max(0, drop - upper * (1 - Math.cos(lean))), sw = Math.sin(stride) * walk * (1 - 0.6 * squeeze);
      legs.forEach((l, i) => { l.position.y = leg; l.scale.y = leg / hip; l.rotation.x = (i ? -1 : 1) * sw * 0.6; });
      chest.position.y = leg; chest.rotation.x = -lean;
      arms[0].rotation.set(cast ? 1.5 * cast : -sw * 0.5, 0, -0.06);
      arms[1].rotation.set(swing ? 2.6 - swing * 2.0 : sw * 0.5, 0, 0.06);
      blade.visible = swing > 0;
    },
  };
  fig.pose();
  return fig;
}

// A person standing still, for scale: who is 'adult' or 'child'.
export function standIn(to, who, { at: [x, z], yaw = 0 }) {
  const spec = who === 'child' ? M.child : M.character, fig = makeFigure(spec, who === 'child' ? MAT.child : MAT.adult), r = spec.radius;
  fig.group.position.set(x, 0, z); fig.group.rotation.y = yaw; to.group.add(fig.group);
  to.world.add({ x0: x - r, x1: x + r, y0: 0, y1: spec.height, z0: z - r, z1: z + r, kind: 'figure', name: who === 'child' ? 'the boy' : 'a person', keep: to.keep, cam: false });
  return fig;
}

// ---------------------------------------------------------------- guides (G)
// A one-metre grid on the floor and a striped rod beside each door: one band per half metre.
function guides(room) {
  const g = new THREE.Group(), { x0, x1, z0, z1 } = room.bounds, pts = [], s = CFG.grid;
  for (let x = Math.ceil(x0 / s) * s; x <= x1; x += s) pts.push(x, 0.012, z0, x, 0.012, z1);
  for (let z = Math.ceil(z0 / s) * s; z <= z1; z += s) pts.push(x0, 0.012, z, x1, 0.012, z);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })));
  const band = [new THREE.MeshBasicMaterial({ color: 0xf4f0e6 }), new THREE.MeshBasicMaterial({ color: 0xc0392b })];
  for (const d of Object.values(room.doors)) {
    const inward = d.side === 'south' || d.side === 'east' ? -1 : 1, off = M.door.width / 2 + M.door.frame + 0.12;
    const [x, z] = d.across === 'x' ? [d.x + off, d.z + inward * (M.wall.thickness / 2 + 0.06)] : [d.x + inward * (M.wall.thickness / 2 + 0.06), d.z + off];
    for (let y = 0, i = 0; y < room.height - 1e-6; y += s / 2, i++) {
      const top = Math.min(room.height, y + s / 2), m = new THREE.Mesh(new THREE.BoxGeometry(0.07, top - y, 0.07), band[i % 2]);
      m.position.set(x, (y + top) / 2, z); g.add(m);
      if (i % 2 && top - y === s / 2) g.add(label(`${top} m`, x + (d.across === 'x' ? 0.3 : 0), top, z + (d.across === 'x' ? 0 : 0.3)));
    }
  }
  g.visible = false; room.guides = g; room.group.add(g);
}
function label(text, x, y, z) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const k = c.getContext('2d'); k.font = 'bold 40px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
  k.lineWidth = 8; k.strokeStyle = '#000'; k.strokeText(text, 64, 32); k.fillStyle = '#fff'; k.fillText(text, 64, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(0.44, 0.22, 1); s.position.set(x, y, z);
  return s;
}
