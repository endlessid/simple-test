// Test: five kinds of part, or three.
//
// Question    Does the growth need five kinds of part, or do three read just as well?
// Differs     the kit, as written up in notes/kit-options.md: which kinds of part open the seam,
//             keep the record of harm and dress the room
// Held equal  the room, the start, the look, the lighting, the mass that makes the barrier (same
//             places, same seeds), and the seam at the east post: how wide it is at rest and burnt,
//             how long it stays open and how many cuts seal it are the harness fold's own in all three
import * as THREE from '../../vendor/three.module.js';
import { METRICS as M } from '../metrics.js';

export const id = 'kit';
export const title = 'Five kinds of part, or three';
export const question = 'Does the growth need five kinds of part, or do three read just as well?';
export const room = 'granary';

const CFG = {
  // the lumps every kit shares (kit notes, section 3), as [across, high]: shin-high, thigh-high, chest-high
  lump: { S: [M.prop.grid, M.character.step], M: [2 * M.prop.grid, 2 * M.character.step], L: [M.prop.typicalMax, M.character.mantle] },
  sink: 0.2,                                   // a lump in a stack sits this far into the one below
  // the "divided" layout (kit notes, section 5). The notes put the entrance at -z; here it is at +z, so every z is mirrored.
  stacks: [-3.0, -1.75, -0.5, 3.0],            // stacks on the post line; a fifth stands against the east face of the east post
  small: { x: [-3.0, -2.0, -1.0, 2.5, 3.25], z: 1.0 },       // small lumps at the foot of the wall, on both sides
  plugs: { x: [-2.375, -1.125], y: [0, 0.9] },               // small lumps inside the joints between stacks, where light showed
  cheek: { west: 0.225, east: 0.375, piece: 0.7 },           // a pile behind the west side of the seam, measured from the frame's west edge
  seam: { depth: 0.8, height: M.prop.max },    // the opening beside the east post: how far you squeeze, how tall it is
  brow: [0.5, 1.25],                           // thigh-high lumps over the opening (A and C)
  cutsToSeal: 3,                               // the harness fold's own number, stated because a block that swaps must know its sizes ahead
  // dressing on the entrance side
  fans: { x: [-2.5, -1.0, 2.5], z: [1.0, 2.5], w: M.prop.typicalMax },
  cords: [[[-1.75, 0.75], [-1.25, 2.0]], [[2.25, 0.75], [1.75, 2.0]]], cord: 0.05, bulb: 0.125,
  standIns: [[-1.5, 1.5], [-1.25, 2.25], [2.0, 1.5], [1.75, 2.25]],     // C: small lumps where the cords would run
  // the record
  oldCuts: { at: [[-1.9, 0.9, 0.3], [-1.6, 1.4, -0.25]], length: 0.5 }, // x, height and tilt of two old cuts on the front of the second stack
  band: { wide: 0.08, lift: 0.01, every: 0.04, from: 0.25 },            // B: a flat band. lift keeps it clear of skin that breathes
  ridge: { wide: 0.1 },                                                 // C: a rigid strip; half of it stands proud
  sealed: { inset: 0.15, share: 0.9 },         // the mark up a seam that has scarred shut: how far from the post, how much of the height
  pale: 0xe9dcc8,                              // scar colour when the look has no scar of its own to copy
  view: { west: 0.83, back: 1.15, turn: -0.2 },                // the close view: where the figure stands from the seam, and how far it turns east
};
const [Sw, Sh] = CFG.lump.S, [Mw, Mh] = CFG.lump.M, [Lw, Lh] = CFG.lump.L, RISE = Lh - CFG.sink;
const TIERS = [[Lw, Lh, 0], [Lw, Lh, RISE], [Mw, Mh, 2 * RISE]];      // a stack: across, high and base height of its three lumps

// Where things stand, worked out from the room. All three variants use it.
function plan(room) {
  const post = room.posts[1];                                           // the east post: the seam is on its west face
  return { post, front: Lw / 2, frame: { x: [post.x0 - M.door.width, post.x0], z: [-CFG.seam.depth / 2, CFG.seam.depth / 2] } };
}

export const start = room => ({ at: [0, room.bounds.z1 - M.camera.distanceIndoor - 0.2], yaw: 0 });
export const views = {
  // close on the seam; the figure stands west of it and turns toward it, so that it hides neither kind of slit
  fold: room => { const p = plan(room), v = CFG.view; return { stand: [(p.frame.x[0] + p.frame.x[1]) / 2 - v.west, p.front + v.back], yaw: v.turn }; },
  // the entrance side from above the door: threads, cords and bulbs, or what stands in for them
  dressing: room => ({ eye: [0, room.height - 0.5, room.bounds.z1 - 0.3], look: [0, 0, 1.3], fov: M.camera.fov }),
};

// ---------------------------------------------------------------- small tools
const UP = new THREE.Vector3(0, 1, 0), caster = new THREE.Raycaster();
const vec = v => Array.isArray(v) ? new THREE.Vector3(...v) : new THREE.Vector3(v.x, v.y, v.z);
const spin = seed => Math.abs(seed ?? 1) * 2.399963 % Math.PI;         // the tilt of a new scar: the same cut always gets the same one

// Where a ray meets what is drawn (not its box), and which way that surface faces.
function meet(objects, from, dir, far = 10) {
  for (const o of objects) o.updateWorldMatrix(true, true);
  caster.set(vec(from), vec(dir).normalize()); caster.far = far;
  const hit = caster.intersectObjects(objects, true).find(h => h.face);
  if (!hit) return null;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (normal.dot(caster.ray.direction) > 0) normal.negate();
  return { at: hit.point.toArray(), normal: normal.toArray(), object: hit.object };
}

// ---------------------------------------------------------------- skin states (B and C)
// A look gives a lip a burnt state and a plain lump none. Kits B and C need one, so it is made here
// from what the look already has. skin(kit, object) returns set(k): 0 as the look made it .. 1 burnt pale.
const BURNT = new WeakMap(), PALE = new WeakMap();
function burnt(look) {                                                  // what this look's lip looks like fully burnt
  if (!BURNT.has(look)) {
    const lip = look.makeLip({ h: 1, d: 1, seed: 1 }); let m = null;
    lip.set(0.3, 1); lip.traverse(o => { m ??= o.isMesh ? o.material : null; });
    BURNT.set(look, { colour: m.color.clone(), roughness: m.roughness });
  }
  return BURNT.get(look);
}
function skin(kit, object) {
  const sets = [];
  object.traverse(o => {
    if (!o.isMesh) return;
    if (o.geometry.attributes.aA) {            // a look built on looks/_shared.js: every vertex carries how dry it is, and the surface reads it
      const dry = (o.geometry = o.geometry.clone()).attributes.aA; let last = 0;
      sets.push(k => { if (k === last) return; last = k; for (let i = 0; i < dry.count; i++) dry.setW(i, k); dry.needsUpdate = true; });
    } else if (o.material.color) {             // any other look: the lump gets its own copy of the material, blended toward that look's burnt lip
      const shared = o.material, mine = o.userData.own = o.material = shared.clone(), to = burnt(kit.look);
      sets.push(k => { mine.color.copy(shared.color).lerp(to.colour, k); if (to.roughness !== undefined) mine.roughness = shared.roughness + (to.roughness - shared.roughness) * k; });
    }
  });
  return k => { for (const set of sets) set(k); };
}
// The pale of a scar in this look, for the two kinds of record this file draws itself.
function pale(look) {
  if (!PALE.has(look)) {
    const colour = new THREE.Color(CFG.pale);
    look.makeScar?.({ length: 0.5, seed: 1 })?.traverse(o => {
      if (!o.isMesh) return;
      const c = o.geometry.attributes.color;
      if (o.material.vertexColors && c) { const sum = [0, 0, 0]; for (let i = 0; i < c.count; i++) { sum[0] += c.getX(i); sum[1] += c.getY(i); sum[2] += c.getZ(i); } colour.setRGB(sum[0] / c.count, sum[1] / c.count, sum[2] / c.count); }
      else if (o.material.color) colour.copy(o.material.color);
    });
    PALE.set(look, { band: new THREE.MeshStandardMaterial({ color: colour, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
                     ridge: new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 }) });
  }
  return PALE.get(look);
}

// ---------------------------------------------------------------- the record, three ways
// A uses the kit's own raised scar. spec is what kit.scar takes: { at, normal, length, angle, seed }.

// B: a flat pale band on the skin. A strip is laid onto what is drawn, point by point, so it has no
// relief of its own. hosts: what it lies on. follow: a group whose stretch it shares (the stack that shrinks).
function band(kit, hosts, { at, normal, length, angle, seed, reach = 2 * CFG.band.from }, follow = null) {
  const N = vec(normal).normalize(), a = angle ?? spin(seed), q = new THREE.Quaternion().setFromUnitVectors(UP, N);
  const u = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).applyQuaternion(q), v = new THREE.Vector3().crossVectors(N, u);
  const n = Math.max(2, Math.round(length / CFG.band.every)), P = [], I = [], into = N.clone().negate();
  let last = null;
  for (let i = 0; i <= n; i++) {
    const row = [-1, 1].map(side => {
      const hit = meet(hosts, vec(at).addScaledVector(N, CFG.band.from).addScaledVector(u, (i / n - 0.5) * length).addScaledVector(v, side * CFG.band.wide / 2), into, reach);
      return hit && vec(hit.at).addScaledVector(N, CFG.band.lift);
    });
    if (!row[0] || !row[1]) { last = null; continue; }                  // off the edge of the lump: the band stops, and may go on further along
    const k = P.length / 3;
    for (const p of row) { if (follow) follow.worldToLocal(p); P.push(p.x, p.y, p.z); }
    if (last !== null) I.push(last, last + 1, k, last + 1, k + 1, k);
    last = k;
  }
  if (!I.length) return null;
  const geometry = new THREE.BufferGeometry(), object = new THREE.Group();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geometry.setIndex(I); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, pale(kit.look).band); object.add(mesh);
  if (follow) { object.position.copy(follow.position); object.scale.copy(follow.scale); }
  const part = kit.part({ type: 'band', role: 'record', layer: 'marks', name: 'flat scar band', object });
  mesh.castShadow = false;
  return part;
}

// C: a rigid pale strip, straight, half sunk into the surface. It does not follow the surface.
function ridge(kit, { at, normal, length, angle, seed }) {
  const r = CFG.ridge.wide / 2, bar = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, length - 2 * r), 4, 10), pale(kit.look).ridge);
  const turn = new THREE.Group(), object = new THREE.Group();
  bar.rotation.z = Math.PI / 2; turn.rotation.y = angle ?? spin(seed); turn.add(bar); object.add(turn);
  object.quaternion.setFromUnitVectors(UP, vec(normal).normalize()); object.position.copy(vec(at));
  return kit.part({ type: 'ridge', role: 'record', layer: 'marks', name: 'scar ridge', object });
}

// The harness leaves a raised scar where a blade meets a static piece. B and C keep their record another
// way, so the piece's own cut runs as it is (same limit, same effects, same words) and only the scar it
// would add is drawn by `record` instead.
function recordsAs(kit, part, record) {
  const cut = part.cut;
  part.cut = (at, ray) => {
    const scar = kit.scar;
    kit.scar = spec => record(ray && vec(spec.normal).dot(vec(ray.d)) > 0 ? { ...spec, normal: spec.normal.map(v => -v) } : spec, [part.object]);
    try { cut(at, ray); } finally { kit.scar = scar; }
  };
}

// ---------------------------------------------------------------- what all three share
// The barrier: five stacks across the room on the post line, small lumps at its foot, and the goal behind it.
// record: how this kit draws a cut on a static piece (none: the kit's own raised scar).
function barrier(ctx, record = null) {
  const { kit, room, spot } = ctx, p = plan(room), B = room.bounds;
  const lump = spec => { const part = kit.mass(spec); if (record) recordsAs(kit, part, record); return part; };
  // A stack is two chest-high lumps and a thigh-high one, each sunk into the one below. It stands free at x, or
  // has a flat back on a wall or on the post: back = { at: that face, side: which way it lies, reach: how far the stack comes out }.
  const stack = (seed, x, back = null) => TIERS.map(([w, h, y], i) => {
    const out = back && Math.min(w, back.reach);
    return lump(back ? { at: [back.at + (back.side === 'west' ? 1 : -1) * out / 2, 0], y, size: [w, h, out], rest: 'wall', against: back.side, seed: seed + i, name: 'lump in a stack' }
                     : { at: [x, 0], y, size: [w, h, w], seed: seed + i, name: 'lump in a stack' });
  });
  const [a, b, c, d] = CFG.stacks;
  stack(11, null, { at: B.x0, side: 'west', reach: a + Lw / 2 - B.x0 });            // the notes run the end stacks into the walls: these stop at them
  const second = stack(21, b);
  stack(31, c);
  stack(41, null, { at: p.post.x1, side: 'west', reach: Lw });                       // flat against the east face of the post, so no second slit shows there
  stack(51, null, { at: B.x1, side: 'east', reach: B.x1 - (d - Lw / 2) });
  CFG.small.x.forEach((x, i) => [1, -1].forEach((s, j) => lump({ at: [x, s * CFG.small.z], size: [Sw, Sh, Sw], seed: 61 + 2 * i + j, name: 'small lump' })));
  CFG.plugs.x.forEach((x, i) => CFG.plugs.y.forEach((y, j) => lump({ at: [x, 0], y, size: [Sw, Sh, Sw], seed: 75 + 2 * i + j, name: 'small lump plugging a joint' })));
  // whatever closes the seam is rooted on its west side in a pile, as the harness asks of a fold; it stops short of the way through
  const cheek = kit.pile({ x: [p.frame.x[0] - CFG.cheek.west, p.frame.x[0] + CFG.cheek.east], z: p.frame.z, height: CFG.seam.height, piece: CFG.cheek.piece, taper: 0, seed: 85, name: 'pile behind the seam' });
  if (record) for (const part of cheek) recordsAs(kit, part, record);
  spot({ at: [0, B.z0 + 0.9], prompt: 'try the back door', say: 'The back door. You got through.' });
  return { p, lump, second };
}
// Two lumps over the opening (A and C; in B the stack itself reaches up).
const brow = lump => CFG.brow.forEach((x, i) => lump({ at: [x, 0], y: CFG.seam.height, size: [Mw, Mh, Mw], seed: 101 + i, name: 'lump over the opening' }));
// Threads and cords on the entrance side (A and B).
function strands({ kit }) {
  const F = CFG.fans;
  F.x.forEach((x, i) => {
    const fan = kit.threads({ at: [x, 0.004, F.z[0]], w: F.w, h: F.z[1] - F.z[0], seed: 91 + i, name: 'threads on the floor' });
    fan.object.rotation.set(-Math.PI / 2, 0, Math.PI);                  // the kit lays floor threads northward; these run south, from the mass toward the entrance
  });
  for (const [[ax, az], [bx, bz]] of CFG.cords)
    kit.cord({ points: [[ax, CFG.cord, az - 0.1], [(ax + bx) / 2 + 0.15 * Math.sign(ax), CFG.cord, (az + bz) / 2], [bx, CFG.cord, bz]], radius: CFG.cord, name: 'cord on the floor' });
}
// Two old cuts on the front of the second stack, drawn the way this kit keeps its record.
function oldCuts(p, stack, make) {
  const hosts = stack.map(part => part.object);
  CFG.oldCuts.at.forEach(([x, y, angle], i) => {
    const hit = meet(hosts, [x, y, p.front + 1], [0, 0, -1]);
    if (hit) make({ at: hit.at, normal: hit.normal, length: CFG.oldCuts.length, angle, seed: 3 + i }, hosts);
  });
}

// A look may draw a lip that stops short of the reach it is given (the plain one does, by about a tenth), which
// would draw the slit of A wider than its boxes and wider than B's and C's. So each lip of the fold is
// measured once and asked for that much more: all three slits draw as wide as their boxes say.
function fitLips(fold) {
  for (const lip of fold.object.children) {
    const set = lip.set;
    set(1, 0); lip.updateWorldMatrix(true, true);
    const drawn = new THREE.Box3().setFromObject(lip, true).applyMatrix4(lip.matrixWorld.clone().invert()).max.x;
    if (drawn > 0.5) lip.set = (reach, dry) => set(reach / drawn, dry);
  }
  fold.present(0);
  return fold;
}

// ---------------------------------------------------------------- the seam without a fold part (B and C)
// B and C have no fold part, but their seam must keep the harness fold's own widths and timing. So a
// harness fold is built and kept out of the room: not drawn, not solid, not counted. It is burnt, cut
// and stepped like any fold, and the part that is drawn reads its numbers from it.
function harnessFold({ kit, world }, p) {
  const seen = { reach: 1, dry: 0 };
  const fold = kit.fold({ x: p.frame.x, z: p.frame.z, height: CFG.seam.height, cutsToSeal: CFG.cutsToSeal, name: 'the clock of the seam' });
  kit.parts.splice(kit.parts.indexOf(fold), 1); kit.folds.splice(kit.folds.indexOf(fold), 1);
  for (const b of fold.boxes) world.boxes.splice(world.boxes.indexOf(b), 1);
  fold.object.removeFromParent();
  for (const lip of fold.object.children) { lip.set = (reach, dry) => { seen.reach = reach; seen.dry = dry; }; lip.scar = () => {}; }
  const drawnAt = t => { fold.present(t); return seen.reach; };         // how far the harness would draw a lip reaching at time t
  return {
    get width() { return fold.width; }, get state() { return fold.state; }, get cuts() { return fold.cuts; }, get sealed() { return fold.sealed; },
    left: () => 1 - fold.cuts / CFG.cutsToSeal,                         // how much of its opening the cuts have left it
    burn: () => fold.burn(), cut: at => fold.cut(at), step: dt => fold.step(dt),
    // how dry the harness would draw its lips now, and how far their quiver moves an edge, in metres
    look(t) { const still = drawnAt(0); return { wobble: drawnAt(t) - still, dry: seen.dry }; },
    // true while the harness fold quivers: just before it starts to close, and while it soaks back
    get closing() { return fold.jig === 0 && drawnAt(Math.PI / 80) > drawnAt(0) * (1 + 1e-6); },
  };
}

// In B and C the seam opens against the bare post, and the post is thinner than what closes the seam. In front
// of the post and behind it that leaves a pocket exactly one body wide (the opening plus the post, up to the
// next stack): too tight to walk into, too wide for the harness to call a squeeze, and its middle is not on the
// way through. A body pressed at it is drawn to that middle and never finds the opening. So the post's west face
// is carried on, unseen, as far as the closing part is deep: the way through is then one straight slot with a
// flat mouth on both sides, like the one between the two lips of A, and a body pressed near it slides in.
// The body and the camera stop at it; fire and the blade pass it. It is no part and is not counted; it joins the
// closing part's boxes only so that it leaves the room when that part is hidden.
// Returns the part's own boxes, the ones that move.
function postLine({ world }, p, part, depth) {
  const own = [...part.boxes];
  for (const [z0, z1] of [[-depth / 2, p.post.z0], [p.post.z1, depth / 2]])
    part.boxes.push(world.add({ x0: p.post.x0, x1: p.post.x1, y0: 0, y1: CFG.seam.height, z0, z1, hit: false, kind: 'guide', name: 'the line of the east post, unseen' }));
  return own;
}

// B: an ordinary stack beside the bare post. Burnt, its lumps shrink back from the post and pale; then
// they swell back. Its boxes are the lumps as drawn: each lump is fitted to its box across the seam.
function shrinkingStack(ctx, p) {
  const { kit } = ctx, tick = harnessFold(ctx, p), rest = p.post.x0 - M.gap.see, top = 2 * RISE + Mh;
  const east = () => p.post.x0 - tick.width;                            // its east face now
  const group = new THREE.Group(), marks = [];
  const lumps = TIERS.map(([w, h, y], i) => {
    const body = kit.look.makeMass({ w, h, d: w, seed: 71 + i, rest: 'floor' }), holder = new THREE.Group(), drawn = new THREE.Box3().setFromObject(body);
    body.position.x -= drawn.min.x; holder.add(body); holder.position.set(rest - w, y, 0); group.add(holder);
    return { x0: rest - w, across: drawn.max.x - drawn.min.x, holder, pale: skin(kit, body), box: { x0: rest - w, x1: rest, y0: y, y1: y + h, z0: -w / 2, z1: w / 2 } };
  });
  const holders = lumps.map(l => l.holder);
  const draw = (dry = 0, wobble = 0) => {
    for (const l of lumps) { l.holder.scale.x = (east() - l.x0 + wobble) / l.across; l.pale(dry); }
    for (const m of marks) m.object.scale.x = m.holder.scale.x;
  };
  const part = kit.part({
    type: 'stack', role: 'function', layer: 'fold', name: 'stack beside the east post', object: group, boxes: lumps.map(l => l.box),
    burn() {
      tick.burn();
      if (!tick.sealed) ctx.say(tick.cuts ? 'The stack shrivels, but less than before: the cuts have fattened it.' : 'The stack shrivels back from the post. Squeeze through before it soaks up again.');
    },
    cut(at, ray) {
      const dead = tick.sealed;
      tick.cut(at);
      if (dead) return;
      const hit = (ray && meet(holders, ray.o, ray.d, 3)) || meet(holders, at, [rest - Lw / 2 - at.x, 0, -at.z], 3);
      const lump = hit && lumps.find(l => { for (let o = hit.object; o; o = o.parent) if (o === l.holder) return true; return false; });
      const mark = lump && band(kit, [lump.holder], { at: hit.at, normal: hit.normal, length: 0.3 + 0.08 * tick.cuts, seed: 7 * tick.cuts }, lump.holder);
      if (mark) marks.push({ object: mark.object, holder: lump.holder });
      if (!tick.sealed) return ctx.say('The cut closes into a flat pale band and the stack grows fatter: the next burn opens less.');
      draw();                                                           // it has met the post: a flat band up the seam, on both faces
      for (const s of [1, -1]) {
        const face = meet(holders, [p.post.x0 - CFG.sealed.inset, top / 2, s * (p.front + 0.5)], [0, 0, -s], 2);
        if (face) band(kit, holders, { at: face.at, normal: [0, 0, s], angle: Math.PI / 2, length: CFG.sealed.share * top, reach: 1 });
      }
      ctx.say('The stack has met the post and scarred over. This seam will never open again.');
    },
    step(dt) { tick.step(dt); for (const b of faces) b.x1 = east(); },
    present(t) { const { dry, wobble } = tick.look(t); draw(dry, wobble); },
  });
  const faces = postLine(ctx, p, part, Lw);
  kit.folds.push({ name: part.name, size: [Lw, top, Lw], get width() { return tick.width; }, get state() { return tick.state; }, get cuts() { return tick.cuts; }, get bulge() { return east() - lumps[0].x0; } });
  draw();
  return part;
}

// C: two rigid lip blocks, one on the other, with a flat edge toward the bare post. Nothing bends or
// scales: a fat, a shrivelled and a fused version are swapped, behind steam. Every cut needs its own
// fatter pair. The gap is therefore the harness fold's shut or fully open width, with nothing in between.
function lipBlocks(ctx, p) {
  const { kit, fx } = ctx, tick = harnessFold(ctx, p), H = CFG.seam.height / 2, depth = CFG.seam.depth, x0 = p.frame.x[0];
  const middle = { x: (x0 + p.post.x0) / 2, y: H, z: 0 }, group = new THREE.Group(), versions = new Map(), ridges = [];
  let shown = null, warned = false, since = 0, checked = '';
  const pose = () => tick.sealed ? 'fused' : tick.state === 'burnt' ? 'shrivelled' : 'fat';
  const gap = (now = pose()) => now === 'fused' ? 0 : now === 'shrivelled' ? M.gap.see + (M.gap.squeeze - M.gap.see) * tick.left() : M.gap.see * tick.left();
  const width = (now = pose()) => p.post.x0 - gap(now) - x0;
  const version = now => {
    const key = now + tick.cuts;
    if (!versions.has(key)) {
      const pair = new THREE.Group(), w = width(now);
      for (const i of [0, 1]) {                                         // each block is drawn sunk into the floor or the block below, like a lump in a stack
        const block = kit.look.makeMass({ w: depth, h: H + CFG.sink, d: w, seed: 81 + i, rest: 'wall' });
        block.rotation.y = -Math.PI / 2; block.position.set(x0 + w / 2, i * H - CFG.sink, 0);
        if (now === 'shrivelled') skin(kit, block)(1);
        block.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
        pair.add(block);
      }
      pair.visible = false; group.add(pair); versions.set(key, pair);
    }
    return versions.get(key);
  };
  const swap = () => {
    const pair = version(pose());
    if (pair === shown) return;
    if (shown) shown.visible = false;
    pair.visible = true; shown = pair; since = 0;
    for (const b of faces) b.x1 = x0 + width();
    for (const r of ridges) r.object.position.x = x0 + r.along * width();
    kit.hide(part, false);                                              // has the kit put the role tint and the layer view onto the new pair
  };
  const part = kit.part({
    type: 'lip', role: 'function', layer: 'fold', name: 'lip blocks beside the east post', object: group,
    boxes: [0, 1].map(i => ({ x0, x1: x0 + width('fat'), y0: i * H, y1: (i + 1) * H, z0: -depth / 2, z1: depth / 2 })),
    burn() {
      tick.burn(); warned = false; swap();
      if (!tick.sealed) ctx.say(tick.cuts ? 'The lip shrivels, but less than before: the cuts have fattened it.' : 'The lip shrivels back behind the steam. Squeeze through before it soaks up again.');
    },
    cut(at, ray) {
      const dead = tick.sealed;
      tick.cut(at);
      if (dead) return;
      swap();
      const hit = (ray && meet([shown], ray.o, ray.d, 3)) || { at: [at.x, at.y, at.z], normal: [0, 0, Math.sign(at.z) || 1] };
      const mark = ridge(kit, { at: hit.at, normal: hit.normal, length: 0.3 + 0.08 * tick.cuts, seed: 7 * tick.cuts });
      ridges.push({ object: mark.object, along: (hit.at[0] - x0) / width() });
      if (!tick.sealed) return ctx.say('The cut closes into a ridge and the lip grows fatter: the next burn opens less.');
      for (const i of [0, 1]) for (const s of [1, -1]) {                // fused to the post: a ridge up the seam on each block, on both faces
        const face = meet([shown], [p.post.x0 - CFG.sealed.inset, (i + 0.5) * H, s * (depth / 2 + 0.5)], [0, 0, -s], 2);
        if (face) ridge(kit, { at: face.at, normal: [0, 0, s], angle: Math.PI / 2, length: CFG.sealed.share * H });
      }
      ctx.say('The lip has fused to the post. This seam will never open again.');
    },
    step(dt) {
      const was = pose();
      tick.step(dt); since += dt;
      const now = pose();
      if (was === 'shrivelled' && now === 'fat') fx.steam?.(middle, 30, depth / 2);       // it snaps shut behind steam, as it opened
      swap();
      // nothing shows that it is about to close, so it is heard: a hiss when the harness fold would start to quiver
      if (now === 'shrivelled' && !warned && tick.closing) { warned = true; fx.sound?.('sizzle'); ctx.say('It hisses. It is about to snap shut.'); }
      // the two widths above are the harness fold's own formula, written out. Say so if they ever part.
      const settled = now === 'fat' ? tick.look(0).dry < 1e-3 : now === 'shrivelled' && since > 2 && !tick.closing;
      if (settled && checked !== now + tick.cuts) { checked = now + tick.cuts; if (Math.abs(tick.width - gap(now)) > 0.005) console.warn(`tests/kit.js: the lip blocks leave ${gap(now).toFixed(3)} m and the harness fold ${tick.width.toFixed(3)} m. Has the fold in kit.js changed?`); }
    },
  });
  const faces = postLine(ctx, p, part, depth);
  kit.folds.push({ name: part.name, size: [p.post.x0 - x0, CFG.seam.height, depth], get width() { return gap(); }, get state() { return tick.state; }, get cuts() { return tick.cuts; }, get bulge() { return width(); } });
  swap();
  return part;
}

// ---------------------------------------------------------------- the three kits
export const variants = [
  {
    key: 'A', name: 'Five parts',
    differs: 'Lump, fold, threads and cords, bulb, scar. A two-lipped fold opens beside the post. Scars are raised. Bulbs end the cords.',
    build(ctx) {
      const { kit } = ctx, { p, lump, second } = barrier(ctx);
      brow(lump); strands(ctx);
      CFG.cords.flat().forEach(([x, z], i) => kit.bulb({ at: [x, CFG.bulb, z], r: CFG.bulb, role: 'dressing', seed: 111 + i, name: 'bulb at a cord end' }));
      oldCuts(p, second, spec => kit.scar({ ...spec, name: 'old scar' }));
      fitLips(kit.fold({ x: p.frame.x, z: p.frame.z, height: CFG.seam.height, cutsToSeal: CFG.cutsToSeal, name: 'fold at the east post' }));
    },
  },
  {
    key: 'B', name: 'Three parts: lump, strand, skin',
    differs: 'No fold part: a plain stack beside the bare post shrinks and pales when burnt, then swells back. Scars are flat pale bands. Bulbs are small pale lumps.',
    build(ctx) {
      const { kit } = ctx, flat = (spec, hosts) => band(kit, hosts, spec), { p, lump, second } = barrier(ctx, flat);
      strands(ctx);
      CFG.cords.flat().forEach(([x, z], i) => skin(kit, lump({ at: [x, z], size: [Sw, Sh, Sw], role: 'dressing', seed: 111 + i, name: 'pale lump at a cord end' }).object)(1));
      oldCuts(p, second, flat);
      shrinkingStack(ctx, p);
    },
  },
  {
    key: 'C', name: 'Three parts: lump, lip, ridge',
    differs: 'Nothing bends or scales: rigid lip blocks swap between fat and shrivelled behind steam. Scars are rigid strips. Small lumps replace threads and cords.',
    build(ctx) {
      const { kit } = ctx, rigid = spec => ridge(kit, spec), { p, lump, second } = barrier(ctx, rigid);
      brow(lump);
      CFG.standIns.forEach(([x, z], i) => lump({ at: [x, z], size: [Sw, Sh, Sw], role: 'dressing', seed: 111 + i, name: 'small lump in place of a cord' }));
      oldCuts(p, second, rigid);
      lipBlocks(ctx, p);
    },
  },
];
