// Test: props or marks.
//
// Question    On the first visit, can you find the four things worth looking at without any marker on the growth itself?
// Differs     B adds one subtle mark to the growth at each of the four spots: a pale edge at two, a wet patch that drips at two
// Held equal  the room, the mound (the same twelve pieces from the same seeds), the four man-made things and where they
//             are, the remark at each spot, the count, the blade, the start position, the look, the lighting
import * as THREE from '../../vendor/three.module.js';
import { METRICS as M } from '../metrics.js';

export const id = 'markers';
export const title = 'Props or marks';
export const question = 'On the first visit, can you find the four things worth looking at without any marker on the growth itself?';
// The room's own pitchfork and spare stakes are left out: the only ones in this room are the ones at the mound.
export const room = { kind: 'granary', props: ['sacks', 'barrel'] };

const CFG = {
  centre: [0, -0.75],            // the middle of the chalk ring. Every [x, z] below is measured from it: x east, z south
  startAside: 1.6,               // the figure starts this far west of the door's middle, so it is not between the camera and the mound
  seed: 41,

  // ---- the mound (notes/kit-options.md, section 3): one chest-high piece, five thigh-high, six shin-high. size: [across, high]
  size: {
    chest: [M.prop.typicalMax, M.character.mantle],
    thigh: [2 * M.prop.grid, 2 * M.character.step],
    shin: [M.prop.grid, M.character.step - 0.02],        // 2 cm under one step: the body walks over it, and never uses it as a stair
  },
  chest: [[0, 0]],
  thigh: [[0.65, 0.25], [0.7, -0.55], [-0.2, -0.75], [-0.7, -0.3], [-0.6, 0.3]],
  // in order: over the chalk and round a stake, a toe at the chalk in front, round the pitchfork's foot, under the boards, two at the back
  shin: [[1.0, 0.82], [0.05, 0.93], [1.2, -0.55], [-0.95, 0.8], [-0.9, -0.95], [0.5, -1.15]],
  tall: 2 * M.character.step + 0.05,   // the box of anything that must stop a body standing on a shin-high piece reaches this high

  // ---- the four man-made things
  ring: { radius: 1.25, width: 0.05, bits: 96, wobble: 0.015, skipped: 0.07, colour: 0xe6e1d4 },
  stakes: [160, 197, 128, 86, 20],     // compass bearings on the ring. 128 (in front) and 20 (at the back) are half swallowed; the others stand free
  boards: {
    wide: 0.2, gap: 0.02, thick: 0.03, hole: 0x17110d,   // the floor's own boards are 0.2 wide and run north to south
    // one lifted board each: west edge, the south end that is still down, length, lift and skew in degrees
    each: [[-1.3, 1.62, 0.8, 24, -3], [-1.1, 1.74, 0.95, 31, 2], [-0.9, 1.55, 0.7, 17, 4]],
  },
  // the room's pitchfork again, same sizes. It leans west onto the mound; the twist shows its tines to the entrance
  fork: { foot: [1.15, -0.55], long: 1.6, lean: 0.45, twist: 0.7, shaft: 0.035, bar: [0.2, 0.02], tine: 0.015, spread: 0.09, iron: 0x4a4d52 },
  // old blade scars: each is put where a ray from [x, y, z] along [dx, dy, dz] meets the mound
  scars: [[[-1.05, 0.55, -1.9], [0.1, -0.05, 1]], [[-1.6, 0.6, -1.05], [1, -0.05, 0.25]], [[-0.35, 0.75, -2.4], [0, -0.12, 1]]],
  scarLength: M.prop.grid,

  // ---- the four spots: the same in both variants. at: the thing itself
  reach: 1.3,                    // how near the figure must be for the prompt
  spots: [
    { id: 'stakes', at: [0.7, 1.05], prompt: 'look at the stakes and the chalk', say: 'Stakes and a chalk ring: someone measured it, and it has already grown past the line.' },
    { id: 'pitchfork', at: [1.15, -0.55], prompt: 'look at the pitchfork', say: 'A pitchfork was left leaning on it, and the growth has closed over the lower half.' },
    { id: 'boards', at: [-1.0, 1.25], prompt: 'look at the floorboards', say: 'The floorboards are pushed up from underneath: it came up through the floor.' },
    { id: 'scars', at: [-0.85, -0.95], prompt: 'look at the old scars (the blade works here: left click or Space)', say: 'Old blade scars: each cut has closed into a pale ridge that stands proud.' },
  ],

  // ---- the marks of variant B
  marks: {
    layer: 'spot marks',
    // a pale edge is a row of beads, each [long, proud, wide], long enough to run into the next. round: radius of the collar on a stake
    pale: { colour: 0xcba392, bead: [0.2, 0.008, 0.034], collar: [0.09, 0.008, 0.03], round: 0.06 },
    // patch: half its width. run: one stride of a drop's track, runs: how many. drop: its radius. every: seconds from one drop to the next
    wet: { colour: 0x4f1f1e, patch: 0.1, run: 0.05, runs: 9, drop: 0.014, every: 6 },
    // where each mark goes: a ray from [x, y, z] along [dx, dy, dz], as for the scars
    boards: { from: [-1.02, 0.5, 2.0], toward: [0, -0.03, -1], step: 0.09, count: 6 },   // a row of rays, one step apart, onto the piece behind the lifted ends
    scars: { from: [-0.74, 0.52, -1.9], toward: [0, -0.08, 1] },
    hem: 0.07,                   // height of the pale edge round the foot of the shin-high piece that crossed the chalk
  },

  // ---- close views. Each: where to stand (within reach of the spot), yaw, pitch. The figure is turned a little
  // left of the thing, so that the thing sits just right of the figure on screen
  views: {
    stakes: [[0, 2.05], 0.1, -0.3],
    pitchfork: [[2.0, -1.4], 2.87, -0.12],
    boards: [[-0.3, 2.2], 1.45, -0.3],
    scars: [[-1.2, -2.0], -2.0, -0.25],
  },
};

const rad = deg => deg * Math.PI / 180;
const at = ([x, z]) => [CFG.centre[0] + x, CFG.centre[1] + z];                          // from ring-centred to room coordinates
const v3 = ([x, y, z]) => new THREE.Vector3(CFG.centre[0] + x, y, CFG.centre[1] + z);
const compass = (deg, r = CFG.ring.radius) => [r * Math.sin(rad(deg)), -r * Math.cos(rad(deg))];     // a bearing, clockwise from north
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const start = room => ({ at: [-CFG.startAside, room.bounds.z1 - M.camera.distanceIndoor - 0.2], yaw: 0 });
// the room gives every test a `wide` view; these add one close view per spot, standing within reach of it
export const views = Object.fromEntries(Object.entries(CFG.views).map(([name, [from, yaw, pitch]]) => [name, { stand: at(from), yaw, pitch }]));

const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), EAST = new THREE.Vector3(1, 0, 0);
const BALL = new THREE.SphereGeometry(0.5, 10, 6);
const CHALK = new THREE.MeshLambertMaterial({ color: CFG.ring.colour }), HOLE = new THREE.MeshLambertMaterial({ color: CFG.boards.hole });
const IRON = new THREE.MeshLambertMaterial({ color: CFG.fork.iron });
const PALE = new THREE.MeshStandardMaterial({ color: CFG.marks.pale.colour, roughness: 0.55 });
const WET = new THREE.MeshStandardMaterial({ color: CFG.marks.wet.colour, roughness: 0.08 });

// ---------------------------------------------------------------- the mound
// Twelve prop-sized pieces, none over METRICS.prop.typicalMax. All terrain: static, and they shape where you can walk.
function mound({ kit }) {
  const pieces = [];
  for (const [kind, name] of [['chest', 'chest-high piece'], ['thigh', 'thigh-high piece'], ['shin', 'shin-high piece']]) {
    const [across, high] = CFG.size[kind];
    for (const p of CFG[kind]) pieces.push(kit.mass({ at: at(p), size: [across, high, across], seed: CFG.seed + pieces.length, role: 'terrain', layer: 'body', name }));
  }
  return pieces;
}

// Where a ray first meets the drawn surface of the mound (not its boxes): { at, normal }, or null.
const caster = new THREE.Raycaster();
function meet(pieces, from, toward, far = 4) {
  caster.set(from, toward.clone().normalize()); caster.far = far;
  const hit = caster.intersectObjects(pieces.map(p => p.object), true)[0];
  if (!hit?.face) return null;
  return { at: hit.point, normal: hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize() };
}
const missed = what => console.warn(`markers: no surface found for ${what}; it was left out.`);

// A swing that reaches a piece lands on it. The harness swings level at chest height, which passes over
// a mound this low and "only grazes" it; here the blade is brought down onto the piece it reached.
function landCuts(pieces) {
  for (const p of pieces) {
    const cut = p.cut, [b] = p.boxes;
    p.cut = (where, ray) => {
      if (ray) {
        const o = new THREE.Vector3(ray.o.x, ray.o.y, ray.o.z);
        p.object.updateMatrixWorld(true);
        caster.set(o, new THREE.Vector3(ray.d.x, ray.d.y, ray.d.z).normalize()); caster.far = Infinity;
        if (!caster.intersectObject(p.object, true).length) {
          const d = new THREE.Vector3((b.x0 + b.x1) / 2, b.y0 + (b.y1 - b.y0) * 0.75, (b.z0 + b.z1) / 2).sub(o).normalize();
          ray = { o: ray.o, d: { x: d.x, y: d.y, z: d.z } };
        }
      }
      cut(where, ray);
    };
  }
}

// ---------------------------------------------------------------- the four man-made things
// 1a. The chalk ring: short flat strokes on the floor, with the wobble and the breaks of a line drawn by hand.
// The strokes that were on the lifted boards are gone with them.
function chalkRing({ group }) {
  const R = CFG.ring, B = CFG.boards, r = rng(CFG.seed), ph = [r() * 6.28, r() * 6.28];
  const ring = new THREE.InstancedMesh(new THREE.BoxGeometry(2 * Math.PI * R.radius / R.bits * 1.1, 0.006, R.width), CHALK, R.bits);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const lifted = (x, z) => B.each.some(([x0, south, long]) => x >= x0 && x <= x0 + B.wide && z <= south && z >= south - long);
  let n = 0;
  for (let i = 0; i < R.bits; i++) {
    const a = i / R.bits * Math.PI * 2, far = R.radius + R.wobble * (Math.sin(3 * a + ph[0]) + 0.5 * Math.sin(7 * a + ph[1])), x = Math.sin(a) * far, z = -Math.cos(a) * far;
    if (r() < R.skipped || lifted(x, z)) continue;
    ring.setMatrixAt(n++, m.compose(v3([x, 0.003, z]), q.setFromAxisAngle(UP, -a), one));
  }
  ring.count = n; ring.receiveShadow = true;
  group.add(ring);
}

// 1b. The stakes on the ring. A stake's box is made taller than the stake, so that a body standing on a
// shin-high piece is stopped by it and not lifted onto it.
function stakes({ props }) {
  for (const deg of CFG.stakes) props.stake({ at: at(compass(deg)) }).y1 = CFG.tall;
}

// 2. The pitchfork, half swallowed: its foot is in a shin-high piece, the shaft goes through the shoulder of a
// thigh-high one, the head is free. Returns the line of its shaft from the head down, for the mark in B.
function pitchfork({ props, group }) {
  const F = CFG.fork, g = new THREE.Group(), [x, z] = at(F.foot), h = F.shaft / 2;
  g.add(props.block({ x: [-h, h], y: [0, F.long * 0.8], z: [-h, h], material: 'wood', name: 'pitchfork', solid: false }));
  const iron = (w, tall, deep, px, py) => { const part = new THREE.Mesh(new THREE.BoxGeometry(w, tall, deep), IRON); part.position.set(px, py, 0); part.castShadow = part.receiveShadow = true; g.add(part); };
  iron(F.bar[0], F.bar[1], F.bar[1], 0, F.long * 0.8);
  for (const dx of [-F.spread, 0, F.spread]) iron(F.tine, F.long * 0.2, F.tine, dx, F.long * 0.9);
  g.position.set(x, 0, z); g.rotation.set(0, F.twist, F.lean, 'ZYX');
  group.add(g);
  return { head: new THREE.Vector3(x - Math.sin(F.lean) * F.long, Math.cos(F.lean) * F.long, z), down: new THREE.Vector3(Math.sin(F.lean), -Math.cos(F.lean), 0) };
}

// 3. The lifted floorboards: each is a box in the room's plank material, tipped up about the end that is still
// down, over the dark gap it left. Nobody walks into them: one box, for the body only, covers the lot.
function boards({ props, group, world }) {
  const B = CFG.boards, edge = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  for (const [x, south, long, lift, skew] of B.each) {
    const [wx, wz] = at([x, south]), half = (B.wide - B.gap) / 2;
    const gap = new THREE.Mesh(new THREE.BoxGeometry(B.wide, 0.004, long), HOLE);
    gap.position.set(wx + B.wide / 2, 0.002, wz - long / 2); gap.receiveShadow = true; group.add(gap);
    const hinge = new THREE.Group();
    hinge.add(props.block({ x: [-half, half], y: [0, B.thick], z: [-long, 0], material: 'planks', name: 'lifted floorboard', solid: false }));
    hinge.position.set(wx + B.wide / 2, 0, wz); hinge.rotation.set(rad(lift), rad(skew), 0, 'YXZ');
    group.add(hinge);
    edge.x0 = Math.min(edge.x0, wx); edge.x1 = Math.max(edge.x1, wx + B.wide);
    edge.z0 = Math.min(edge.z0, wz - long * Math.cos(rad(lift))); edge.z1 = Math.max(edge.z1, wz);
  }
  world.add({ ...edge, y0: 0, y1: CFG.tall, kind: 'prop', name: 'lifted floorboards', cam: false, hit: false });
}

// 4. The old blade scars: records, on the marks layer, like every scar the kit makes. They are in both variants.
function oldScars({ kit }, pieces) {
  CFG.scars.forEach(([from, toward], i) => {
    const hit = meet(pieces, v3(from), new THREE.Vector3(...toward));
    if (!hit) return missed(`old scar ${i + 1}`);
    kit.scar({ at: hit.at.toArray(), normal: hit.normal.toArray(), length: CFG.scarLength, seed: CFG.seed + i, role: 'record', layer: 'marks', name: 'old blade scar' });
  });
}

// ---------------------------------------------------------------- the spots and the count
// The harness has no line that stays on screen, so the count gets a small one of its own. It goes when the variant does.
function tally({ group }) {
  document.getElementById('markers-count')?.remove();
  const line = Object.assign(document.createElement('div'), { id: 'markers-count' });
  line.style.cssText = 'position:absolute;left:16px;bottom:12px;font-size:15px;text-shadow:0 1px 3px #000;pointer-events:none';
  (document.getElementById('hud') || document.body).append(line);
  const watch = () => group.parent ? requestAnimationFrame(watch) : line.remove();
  requestAnimationFrame(watch);
  return text => { line.textContent = text; };
}
function spots(ctx) {
  const found = new Set(), all = CFG.spots.length, show = tally(ctx);
  const count = () => show(found.size < all ? `Found ${found.size} of ${all}` : `Found ${all} of ${all}: that is every one of them.`);
  for (const s of CFG.spots) ctx.spot({ at: at(s.at), radius: CFG.reach, prompt: s.prompt, say: s.say, use() { found.add(s.id); count(); } });
  count();
}

// What both variants share: everything except the marks.
function shared(ctx) {
  const pieces = mound(ctx);
  ctx.group.updateMatrixWorld(true);
  chalkRing(ctx); stakes(ctx); boards(ctx);
  const fork = pitchfork(ctx);
  oldScars(ctx, pieces); landCuts(pieces); spots(ctx);
  return { pieces, fork };
}

// ---------------------------------------------------------------- the marks of variant B
// A flattened ball lying on the skin: y is the way the skin faces, x runs along `along`. size: [long, proud, wide].
function bead(material, hit, along, [long, proud, wide]) {
  const y = hit.normal;
  let x = along.clone().addScaledVector(y, -along.dot(y));
  if (x.lengthSq() < 1e-8) x = new THREE.Vector3().crossVectors(y, Math.abs(y.y) < 0.9 ? UP : EAST);
  x.normalize();
  const mesh = new THREE.Mesh(BALL, material);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
  mesh.position.copy(hit.at); mesh.scale.set(long, proud * 2, wide);
  return mesh;
}
// A pale edge: soft pale beads end to end along a line of points on the skin. closed: the line is a ring.
function paleEdge(hits, size, closed = false) {
  const g = new THREE.Group(), n = hits.length;
  hits.forEach((h, i) => {
    const a = hits[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = hits[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    g.add(bead(PALE, h, b.at.clone().sub(a.at), size));
  });
  return g;
}
// A wet patch that weeps: a dark glossy blotch, the track a drop takes down the skin from it, and two drops
// that swell on the patch, run down the track and fall, one every few seconds.
function weeping(pieces, hit, seed) {
  const W = CFG.marks.wet, g = new THREE.Group(), r = rng(seed);
  const downhill = h => DOWN.clone().addScaledVector(h.normal, h.normal.y);             // straight down, kept on the skin
  const track = [hit];
  for (let i = 0, h = hit; i < W.runs; i++) {
    const d = downhill(h);
    if (d.lengthSq() < 1e-4) break;                                                     // level skin: nowhere to run
    const next = meet(pieces, h.at.clone().addScaledVector(d.normalize(), W.run).addScaledVector(h.normal, 0.1), h.normal.clone().negate(), 0.25);
    if (!next) break;                                                                   // the skin turns under: the drop falls from here
    track.push(h = next);
  }
  const first = downhill(hit), along = first.lengthSq() < 1e-4 ? EAST : first;
  g.add(bead(WET, hit, along, [W.patch * 2.4, 0.016, W.patch * 1.7]));
  if (track[1]) g.add(bead(WET, track[1], along, [W.patch * 1.5, 0.012, W.patch * (0.9 + 0.4 * r())]));
  for (let i = 2; i < track.length; i++) g.add(bead(WET, track[i], track[i].at.clone().sub(track[i - 1].at), [W.run * 1.6, 0.006, 0.016 + 0.01 * r()]));
  const last = track[track.length - 1], off = last.at.clone().addScaledVector(last.normal, 0.03);
  const floor = meet(pieces, off, DOWN, 3)?.at.y ?? 0;
  g.add(bead(WET, { at: new THREE.Vector3(off.x, floor + 0.001, off.z), normal: UP }, EAST, [0.07, 0.003, 0.055]));       // where the drops land
  const drops = [0, 1].map(() => { const drop = new THREE.Mesh(BALL, WET); drop.scale.setScalar(0); g.add(drop); return drop; });
  const p = new THREE.Vector3(), n = track.length - 1;
  const present = t => drops.forEach((drop, i) => {
    const k = ((t + seed) / W.every + i / drops.length) % 1;                            // one drop's life, 0 .. 1
    let size = 1;
    if (k < 0.2) { p.copy(hit.at).addScaledVector(hit.normal, W.drop); size = k / 0.2; }                                    // it swells on the patch
    else if (k < 0.8) {                                                                                                     // it runs down the track, gathering speed
      const u = ((k - 0.2) / 0.6) ** 2 * n, a = track[Math.min(n, Math.floor(u))], b = track[Math.min(n, Math.floor(u) + 1)];
      p.copy(a.at).lerp(b.at, u % 1).addScaledVector(a.normal, W.drop);
    } else {                                                                                                                // it falls and is gone
      p.copy(last.at).addScaledVector(last.normal, W.drop); p.y -= 4.9 * ((k - 0.8) * W.every) ** 2;
      if (p.y < floor) size = 0;
    }
    drop.position.copy(p); drop.scale.setScalar(2 * W.drop * size);
  });
  present(0);
  return { object: g, present };
}

// The marks are dressing, not record. A record is written by something that happened and can be read back as
// that: a cut closes into a scar. These are placed by hand to draw the eye. Nothing the player or the farmer did
// made them, they never change, and calling them records would promise one wherever the growth meets timber or
// iron, in every room. They get a layer of their own, so the layer view (L) shows exactly what B adds.
function marks({ kit }, pieces, fork) {
  const K = CFG.marks, add = (type, name, object, own = {}) => kit.part({ type, role: 'dressing', layer: K.layer, name, object, ...own });
  const ring = (centre, across, y0) => Array.from({ length: 8 }, (_, i) => meet(pieces, v3([centre[0] + Math.cos(i * Math.PI / 4) * across, y0, centre[1] + Math.sin(i * Math.PI / 4) * across]), DOWN)).filter(Boolean);

  // 1 stakes: a pale collar where the stake comes out of the piece that swallowed it, and a pale edge round
  // that piece's foot on its outer side, where it lies past the chalk
  const stake = compass(CFG.stakes[2]), lump = CFG.shin[0], out = Math.atan2(lump[0], -lump[1]), edge = new THREE.Group();
  const collar = ring(stake, K.pale.round, 1.5);
  const hem = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => {
    const a = out + i * rad(18), from = v3([lump[0] + Math.sin(a) * 0.7, K.hem, lump[1] - Math.cos(a) * 0.7]);
    return meet(pieces, from, v3([lump[0], K.hem, lump[1]]).sub(from), 1);
  }).filter(Boolean);
  if (collar.length > 2) edge.add(paleEdge(collar, K.pale.collar, true));
  if (hem.length > 2) edge.add(paleEdge(hem, K.pale.bead));
  if (edge.children.length) add('pale edge', 'pale edge where it crossed the chalk', edge); else missed('the pale edge at the stakes');

  // 2 pitchfork: it weeps where the shaft goes in, a little downhill of the shaft
  const entry = meet(pieces, fork.head, fork.down, CFG.fork.long);
  if (entry) {
    const slope = DOWN.clone().addScaledVector(entry.normal, entry.normal.y), below = slope.lengthSq() < 1e-4 ? null
      : meet(pieces, entry.at.clone().addScaledVector(slope.normalize(), 0.08).addScaledVector(entry.normal, 0.1), entry.normal.clone().negate(), 0.3);
    const w = weeping(pieces, below || entry, 3);
    add('weeping patch', 'wet patch where the pitchfork goes in', w.object, { present: w.present });
  } else missed('the wet patch at the pitchfork');

  // 3 boards: a pale edge on the piece behind the lifted ends, where they press into it
  const press = Array.from({ length: K.boards.count }, (_, i) => meet(pieces, v3([K.boards.from[0] + i * K.boards.step, K.boards.from[1], K.boards.from[2]]), new THREE.Vector3(...K.boards.toward))).filter(Boolean);
  if (press.length > 2) add('pale edge', 'pale edge where the boards press in', paleEdge(press, K.pale.bead)); else missed('the pale edge at the boards');

  // 4 scars: it weeps under the old scars
  const sore = meet(pieces, v3(K.scars.from), new THREE.Vector3(...K.scars.toward));
  if (sore) { const w = weeping(pieces, sore, 7); add('weeping patch', 'wet patch under the old scars', w.object, { present: w.present }); } else missed('the wet patch at the scars');
}

export const variants = [
  {
    key: 'A', name: 'Props only',
    differs: 'Nothing on the growth marks a spot: the man-made things it has disturbed are the only cues.',
    build(ctx) { shared(ctx); },
  },
  {
    key: 'B', name: 'Marked growth',
    differs: 'The same things in the same places, and at each spot a subtle mark on the growth itself: a pale edge, or a wet patch that drips.',
    build(ctx) { const { pieces, fork } = shared(ctx); marks(ctx, pieces, fork); },
  },
];
