// Test: keyhole, web or burrow. The opening at the boy's chamber.
//
// Question    At the boy's chamber, is the opening the same fold as everywhere else in a keyhole
//             shape, or a visibly different structure?
// Differs     what closes the arch, and so how it tightens: two lips, a web of ropes, or stacked pieces
// Held equal  the passage, the arch, the chamber, the boy, the lantern and its light, the knot, the size
//             of the hole when open, four clock steps of a third each, the start position, the look
import * as THREE from '../../vendor/three.module.js';
import { METRICS as M } from '../metrics.js';

export const id = 'gap';
export const title = 'Keyhole, web or burrow';
export const question = "At the boy's chamber, is the opening the same fold as everywhere else in a keyhole shape, or a visibly different structure?";

const CFG = {
  archFromNorthWall: 1.75,   // centre of the arch to the north wall: leaves a chamber 1.5 m deep behind it
  steps: 3,                  // clock steps until the hole is shut: four states, each step takes a third of the hole
  start: 4.2, talk: 1.2,     // metres south of the arch: where the figure starts, and where it stands to talk
  foldView: { yaw: 0.12, pitch: -0.14 },   // the camera is turned a little left, so the figure stands clear of the arch
  wideView: { eye: [5.2, 4.2, 3.0], look: [0, 1.0, -0.4], fov: 36 },       // x, y, metres south of the arch's front face
  floorView: { eye: [0.8, 1.5, 2.2], look: [0, 0.05, 0.15], fov: 48 },     // the same
  insideView: { eye: [4.6, 3.6, -4.6], look: [0, 0.9, -1.1], fov: 36 },    // the same: from behind the chamber
  flinch: 0.34,              // how much one blow of the boy's stirs the whole growth
  embed: 0.08,               // a lip, a piece or a rope end is rooted this far inside the stone behind it, as in the kit
  // inside the chamber. back: metres north of the arch's back face
  boy: { back: 0.8, rest: 0.3, blade: 0.45, hack: 0.5 },    // rest: how high he holds the blade; blade: its length, as a share of the adult's; hack: seconds per blow
  lantern: { back: 0.4, size: [0.11, 0.2], flame: 0.13 },   // size: width and height; flame: its height above the floor
  knot: { back: 1.15, radius: 0.16, cord: 0.03, from: [[-0.45, 0.3], [0.5, 0.15], [0.05, -0.3]] },   // from: where its three cords leave the ceiling, x and z from the knot
  chamber: { wall: 0x3a2f27, floor: 0x5b4c40 },
  // the lantern. The patch on the player's side is drawn, never a real shadow: its width is the hole's.
  light: { colour: 0xffb866, power: 2.5, range: 2.4, cone: 1.45, reach: 2.2, rows: 6, feather: [0.015, 0.07], lift: 0.012, strength: 0.85 },
  // A: the keyhole fold
  A: { slitCloses: true,     // the slit narrows a third with every step and scars shut at the last, as on the concept sheet. false: only the hole closes
       tuck: 0.5, maxLift: 0.3,   // an upper lip ends this far inside the lintel, and is lowered into the lower lip by no more than this
       sink: 0.1, rise: 0.2,      // a lower lip starts this far under the floor and ends this far above the hole, behind the upper lip
       eyeBand: 0.25 },           // the slit is fitted and measured from this far under the boy's height to this far over the adult's eyes
  // B: the web
  B: { radius: 0.04, tie: 0.022, tilt: 0.03, sag: 0.012, weave: 0.035, thick: 0.09, spread: 0.08,
       slack: [[0.10, 0], [0.36, 0.10], [0.62, 0.20]],     // each slack rope: its height at the jambs, and how far above the hole it is pushed up
       ties: [[1, 0.28, 0.95], [-1, 0.22, 1.25]] },         // each thin tie: which way it leans, where it leaves the lintel (share of the half width), where it meets the jamb
  // C: the plug of ordinary pieces
  C: { sink: 0.15, lap: 0.12,                 // a piece beside the hole starts this far under the floor and ends this far above the hole
       root: 0.16, tuck: 0.08, slim: 0.9, close: 0.06,   // the swelling piece: how far it is rooted in the piece west of the hole, how far it goes up into the one above, its depth as a share of the arch's, and how far its last shape pushes into the piece east of the hole
       layer: 0.3,                            // depth of the front layer and of the back layer; they overlap in the middle
       // front rows above the hole. y: from, to up the arch (0 the top of the hole, 1 the lintel). x: each piece from, to across it (0 west jamb, 1 east jamb)
       rows: [{ y: [0, 0.5], x: [[0, 0.4], [0.2, 1]] }, { y: [0.36, 0.82], x: [[0, 0.68], [0.44, 1]] }, { y: [0.68, 1.08], x: [[0, 0.44], [0.22, 1]] }],
       back: [[0, 0.34], [0.22, 0.74], [0.6, 1.08]] },      // a second layer behind them, full width, joints staggered, so no joint is open to the chamber
};
const SAY = {
  steps: ['He hacks at the knot. Everything tightens: the hole is a third narrower, and so is the light on your side.',
          'He hacks again. Only a strip of light is left.',
          'It has shut. The light is gone.'],
  shut: 'It is shut. R puts the clock back.',
  kept: k => `The clock stays at step ${k} of ${CFG.steps} while you switch. R puts it back.`,
  talk: '"Stop cutting. Every blow shuts you in. Come out now, while you still fit."',
  burn: 'It steams and does not give. Fire will not open this one, and the boy is just behind it.',
  cut: 'The cut closes over. Nothing opens.',
};
const MAT = {
  wall: new THREE.MeshLambertMaterial({ color: CFG.chamber.wall, side: THREE.BackSide }),
  ground: new THREE.MeshLambertMaterial({ color: CFG.chamber.floor, side: THREE.BackSide }),
  iron: new THREE.MeshLambertMaterial({ color: 0x2b2724 }),
  flame: new THREE.MeshBasicMaterial({ color: 0xffe2a8 }),
  shade: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.BackSide }),     // not drawn, but it still throws a shadow
  light: new THREE.MeshBasicMaterial({ color: CFG.light.colour, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: CFG.light.strength, depthWrite: false, side: THREE.DoubleSide }),
};
const lerp = (a, b, k) => a + (b - a) * k;

// The arch is the last door frame of the passage, 1.75 m short of the north wall. The chamber is what is left behind it.
export const room = { kind: 'cellar', frames: [M.cellar.length / 4, 0, -M.cellar.length / 2 + CFG.archFromNorthWall] };

// Where things are, worked out from the room. Every variant uses it, so the arch, the hole and the chamber match.
function plan(room) {
  const f = room.frames.at(-1), w = M.gap.childCrawlWidth;
  return {
    arch: { x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1, mid: f.z, depth: f.depth, w: f.x1 - f.x0, h: M.door.height },
    hole: { x0: f.x - w / 2, x1: f.x + w / 2, w, h: M.gap.childCrawl },           // open: a child crawls through, an adult does not
    lantern: [f.x, f.z0 - CFG.lantern.back], boy: [f.x, f.z0 - CFG.boy.back], knot: [f.x, M.character.eye, f.z0 - CFG.knot.back],
    north: room.bounds.z0,
  };
}
const south = (room, [x, y, dz]) => [x, y, plan(room).arch.z1 + dz];

export const start = room => ({ at: [0, plan(room).arch.z1 + CFG.start], yaw: 0 });
export const views = {
  // the last stretch of the passage, not the whole 18 m of it, with the east wall and the ceiling cut away
  wide: room => ({ eye: south(room, CFG.wideView.eye), look: south(room, CFG.wideView.look), fov: CFG.wideView.fov }),
  // talking distance. The figure stands left of the middle, just far enough that the camera sits on the middle line and looks straight through the arch.
  fold: room => {
    const { yaw, pitch } = CFG.foldView, behind = M.camera.distanceIndoor * Math.cos(pitch);
    return { stand: [-(Math.sin(yaw) * behind + Math.cos(yaw) * M.camera.shoulder), plan(room).arch.z1 + CFG.talk], yaw, pitch };
  },
  // down at the hole and the light on the player's side
  floor: room => ({ eye: south(room, CFG.floorView.eye), look: south(room, CFG.floorView.look), fov: CFG.floorView.fov }),
  // the boy's side, with the north wall cut away: the chamber, and the opening as he sees it
  inside: room => ({ eye: south(room, CFG.insideView.eye), look: south(room, CFG.insideView.look), fov: CFG.insideView.fov }),
};
export const actions = [{ key: 'T', label: 'advance the clock (the boy hacks once more)', run: ctx => ctx.clock.advance() }];

// The clock step is kept when you switch variant, so 1 2 3 compare the same moment. R starts it again.
const kept = { key: null, step: 0 };

// ---------------------------------------------------------------- measuring a drawn shape
// Where an object's surface crosses the height y: its extent along x, [min, max], or null.
function across(object, y) {
  let lo = Infinity, hi = -Infinity;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  object.updateWorldMatrix(true, true);
  object.traverse(o => {
    const pos = o.geometry?.attributes.position, index = o.geometry?.index;
    if (!pos || !o.visible) return;
    const at = (v, i) => v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let i = 0, n = index ? index.count : pos.count; i < n; i += 3) {
      at(a, i); at(b, i + 1); at(c, i + 2);
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        if ((p.y - y) * (q.y - y) > 0 || p.y === q.y) continue;
        const x = p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y);
        lo = Math.min(lo, x); hi = Math.max(hi, x);
      }
    }
  });
  return hi >= lo ? [lo, hi] : null;
}
// The lowest height at which a lip, not yet placed, reaches `reach` from its root.
function lowestReach(lip, reach, limit) {
  for (let y = 0.005; y < limit; y += 0.01) if ((across(lip, y)?.[1] ?? 0) >= reach) return y;
  return limit;
}
// A look only fills its box roughly. How far a lip, not yet placed, really reaches between two heights, as a share of the bulge it is set to.
function share(lip, from, to) {
  let sum = 0, n = 0;
  lip.set(1, 0);
  for (let y = from; y <= to; y += 0.05, n++) sum += across(lip, y)?.[1] ?? 0;
  return sum / n;
}
// The plain look hands out ropes without vertex colours on a material that wants them, so they draw black. Give them white ones.
function coloured(part) {
  part.object.traverse(o => { if (o.isMesh && o.material.vertexColors && !o.geometry.attributes.color) o.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 3).fill(1), 3)); });
  return part;
}

// ---------------------------------------------------------------- what every variant shares
function lantern(group, [x, z]) {
  const [w, h] = CFG.lantern.size, L = CFG.light, g = new THREE.Group();
  const box = (mat, bw, bh, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), mat); m.position.y = y; g.add(m); };
  box(MAT.iron, w, 0.025, 0.0125); box(MAT.flame, w * 0.7, h - 0.05, h / 2); box(MAT.iron, w, 0.025, h - 0.0125);
  g.position.set(x, 0.004, z); group.add(g);
  // It lights the chamber only: a cone that opens north and up, so nothing real falls on the player's side.
  const lamp = new THREE.SpotLight(L.colour, L.power, L.range, L.cone, 0.6, 1);
  lamp.position.set(x, CFG.lantern.flame, z); lamp.target.position.set(x, M.child.height, z - CFG.knot.back + CFG.lantern.back);
  group.add(lamp, lamp.target);
}
// The lantern's light on the floor, drawn: a glow round the lantern and a wedge that leaves through the
// clear part of the hole and fans out on the player's side. set([x from, x to]) or set(null) when it is shut.
function floorLight(group, p) {
  const L = CFG.light, { arch } = p, [sx, sz] = p.lantern, reach = arch.z1 - sz;
  const rows = [arch.z0, arch.z1, ...Array.from({ length: L.rows }, (_, i) => arch.z1 + L.reach * (i + 1) / L.rows)];
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(rows.length * 12), col = new Float32Array(rows.length * 12), index = [];
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < 3; c++) { const a = r * 4 + c; index.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(index);
  const wedge = new THREE.Mesh(geo, MAT.light); wedge.frustumCulled = false; group.add(wedge);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(CFG.lantern.back - 0.02, 24), MAT.light), tint = new Float32Array(glow.geometry.attributes.position.count * 3);
  tint.fill(1, 0, 3); glow.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  glow.rotation.x = -Math.PI / 2; glow.position.set(sx, L.lift + 0.004, sz); group.add(glow);
  return clear => {
    wedge.visible = !!clear;
    if (!clear) return;
    rows.forEach((z, r) => {
      const s = Math.max(0, z - arch.z1), k = (reach + s) / reach, f = L.feather[0] + L.feather[1] * s, c = (1 - s / L.reach) ** 2;
      const a = sx + (clear[0] - sx) * k, b = sx + (clear[1] - sx) * k;
      [a - f, a, b, b + f].forEach((x, i) => { const at = (r * 4 + i) * 3; pos.set([x, L.lift, z], at); col.fill(i % 3 ? c : 0, at, at + 3); });
    });
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
}

// Builds the chamber and what is in it, then the variant's own opening, then the clock.
// opening(ctx, plan, hold) places the parts and returns { close(step) }, which shapes them for a clock step
// and answers with the clear stretch of the hole at the foot, [x from, x to], or null when it is shut.
function stage(ctx, key, opening) {
  const { kit, room, group, fx } = ctx, p = plan(room), { arch, hole } = p, last = CFG.steps;
  let step = kept.key !== null && kept.key !== key ? kept.step : 0, clear = null, now = 0, blow = 0;
  kept.key = key;

  // the chamber: a dark box, drawn from inside only, so a camera outside looks in through the side nearest to it.
  // Its south side, behind the arch, is never drawn: it only keeps the room's light out, the same in every variant.
  const z0 = p.north + 0.004, shell = new THREE.Mesh(new THREE.BoxGeometry(arch.w, arch.h, arch.z0 - z0), [MAT.wall, MAT.wall, MAT.wall, MAT.ground, MAT.shade, MAT.wall]);
  shell.position.set((arch.x0 + arch.x1) / 2, arch.h / 2 + 0.004, (z0 + arch.z0) / 2); shell.castShadow = shell.receiveShadow = true; group.add(shell);

  // the boy, with a blade his own size, the lantern at his feet and the knot he is hacking at
  const boy = ctx.figure('child', { at: p.boy, yaw: 0 });
  boy.group.traverse(o => { if (!o.isMesh || o.visible) return; const len = o.geometry.parameters.height; o.scale.y = CFG.boy.blade; o.position.y += len * (1 - CFG.boy.blade) / 2; });
  boy.pose({ swing: CFG.boy.rest });
  lantern(group, p.lantern);
  const [kx, ky, kz] = p.knot, K = CFG.knot;
  kit.bulb({ at: p.knot, r: K.radius, seed: 4, name: 'the knot' });
  for (const [dx, dz] of K.from) coloured(kit.cord({ name: 'cord to the knot', radius: K.cord, points: [[kx + dx, arch.h, kz + dz], [kx + dx * 0.4, lerp(ky, arch.h, 0.55), kz + dz * 0.4], [kx, ky + K.radius * 0.5, kz]] }));

  // the opening. Fire and blade get the same answer from every part of it, in every variant.
  const once = fn => { let stamp = -1; return at => { if (stamp === now) return; stamp = now; fn(at); }; };
  const hold = { burn: once(at => { fx.steam?.(at, 10); fx.sound?.('sizzle'); kit.agitate(0.2); ctx.say(SAY.burn); }),
                 cut: once(at => { fx.drops?.(at, 5); fx.sound?.('cut'); kit.agitate(0.2); ctx.say(SAY.cut); }) };
  const shape = opening(ctx, p, hold), light = floorLight(group, p);
  const apply = k => { step = kept.step = k; clear = shape.close(k); light(clear); };

  // what a tester reads: the hole shows up among the gaps of state()
  const width = () => clear ? clear[1] - clear[0] : 0;
  kit.folds.push({ name: 'crawl hole at the foot', size: [hole.w, hole.h, arch.depth], bulge: 0, get cuts() { return step; }, get width() { return width(); },
    get state() { return step === last ? 'shut' : `clock step ${step} of ${last}`; } });
  const read = () => ({ step, of: last, hole: +width().toFixed(3), light: +width().toFixed(3), ...shape.read?.() });

  ctx.spot({ at: [(arch.x0 + arch.x1) / 2, arch.z1 + CFG.talk], prompt: 'talk to the boy', say: SAY.talk });
  ctx.clock = {
    read,
    advance() {
      if (step === last) { ctx.say(SAY.shut); return read(); }
      apply(step + 1); blow = 1; kit.agitate(CFG.flinch); fx.sound?.('cut'); ctx.say(SAY.steps[step - 1]);
      return read();
    },
  };
  ctx.each((dt, t) => {
    now = t;
    if (blow <= 0) return;
    blow = Math.max(0, blow - dt / CFG.boy.hack);
    const k = 1 - blow, rest = CFG.boy.rest;                 // the blade goes up, comes down, goes back to rest
    boy.pose({ swing: k < 0.35 ? lerp(rest, 0.02, k / 0.35) : k < 0.6 ? lerp(0.02, 0.5, (k - 0.35) / 0.25) : lerp(0.5, rest, (k - 0.6) / 0.4) });
  });
  apply(step);
  if (step) ctx.say(SAY.kept(step));
}
// A box that belongs to a part: body, camera, fire and blade all meet it, and it goes when the part is hidden.
const solid = (world, part, x0, x1, y0, y1, z0, z1) => { part.boxes.push(world.add({ x0, x1, y0, y1, z0, z1, kind: 'growth', name: part.name, part })); return part; };

// ---------------------------------------------------------------- A: the keyhole fold
// The same two lips as any fold, each in two shapes: an upper one that leaves the slit and a lower one
// that leaves the hole. The kit has no keyhole placement yet, so the lips are placed here.
function keyhole({ kit }, p, hold) {
  const { arch, hole } = p, A = CFG.A, e = CFG.embed, last = CFG.steps, see = M.gap.see, group = new THREE.Group();
  const reach = (gap, k) => (k === last ? arch.w / 2 + 0.01 : (arch.w - gap * (1 - k / last)) / 2) + e;      // how far one lip reaches from its root for a gap after k steps
  const band = [M.child.height - A.eyeBand, M.character.eye + A.eyeBand];                               // where the slit is looked through
  const lips = [0, 1].map(i => {
    const root = i ? arch.x1 + e : arch.x0 - e;
    // Each lip is set so that what is drawn, not its nominal bulge, leaves the gap: the slit really is METRICS.gap.see at eye height.
    const upper = kit.look.makeLip({ h: arch.h - hole.h + A.tuck, d: arch.depth, seed: 21 + i }), fill = share(upper, band[0] - hole.h, band[1] - hole.h);
    upper.set(reach(see, 0) / fill, 0);
    // lowered until it first reaches past the hole's edge at the hole's top: below that it hides behind the lower lip
    upper.position.set(root, hole.h - lowestReach(upper, reach(hole.w, 0), A.maxLift), arch.mid);
    const lower = kit.look.makeLip({ h: hole.h + A.sink + A.rise, d: arch.depth, seed: 31 + i }), fillLow = share(lower, A.sink + 0.1, A.sink + hole.h - 0.1);
    lower.position.set(root, -A.sink, arch.mid);
    upper.rotation.y = lower.rotation.y = i * Math.PI;
    group.add(upper, lower);
    return { upper, lower, fill, fillLow };
  });
  const part = kit.part({ type: 'fold', role: 'function', layer: 'fold', name: 'keyhole fold', placement: 'keyhole', object: group, ...hold,
    boxes: [0, 1, 2, 3].map(i => ({ x0: 0, x1: 0, y0: i < 2 ? hole.h : 0, y1: i < 2 ? arch.h : hole.h, z0: arch.z0, z1: arch.z1 })) });
  // the slit as it is drawn in this look, over that band: [narrowest, mean, widest]
  const drawn = () => {
    const widths = [];
    for (let y = band[0]; y <= band[1]; y += 0.05) widths.push(Math.max(0, (across(lips[1].upper, y)?.[0] ?? arch.x1) - (across(lips[0].upper, y)?.[1] ?? arch.x0)));
    return [Math.min(...widths), widths.reduce((a, b) => a + b, 0) / widths.length, Math.max(...widths)].map(v => +v.toFixed(3));
  };
  let slit = see, seen = [0, 0, 0], seam = null;
  kit.folds.push({ name: 'slit at eye height', size: [see, arch.h - hole.h, arch.depth], cuts: 0, get bulge() { return (arch.w - slit) / 2; }, get width() { return slit; },
    get state() { return slit ? `as drawn between ${seen[0]} and ${seen[2]} m wide, ${seen[1]} on average` : 'scarred'; } });
  return {
    read: () => ({ slit: +slit.toFixed(3), slitDrawn: seen }),
    close(k) {
      const up = reach(see, A.slitCloses ? k : 0) - e, low = reach(hole.w, k) - e, [uw, ue, lw, le] = part.boxes;
      for (const l of lips) { l.upper.set((up + e) / l.fill, 0); l.lower.set((low + e) / l.fillLow, 0); }
      uw.x0 = lw.x0 = arch.x0; ue.x1 = le.x1 = arch.x1; uw.x1 = arch.x0 + up; ue.x0 = arch.x1 - up; lw.x1 = arch.x0 + low; le.x0 = arch.x1 - low;
      slit = Math.max(0, arch.w - 2 * up); seen = drawn();
      // the lips have met: one pale ridge up the seam, as on any fold that has scarred over
      if (!slit && !seam) seam = kit.scar({ name: 'scar up the seam', at: [(arch.x0 + arch.x1) / 2, arch.h / 2, arch.mid + arch.depth * 0.38], length: arch.h * 0.9, normal: [0, 0, 1], angle: Math.PI / 2, seed: 7 });
      return k === last ? null : [arch.x0 + low, arch.x1 - low];
    },
  };
}

// ---------------------------------------------------------------- B: the web of cords
// No lips. Ropes strung jamb to jamb: a clear gap of METRICS.gap.see between the tight ones, and three
// slack ones at the foot pushed up over the hole. It closes by gaining one rope per step, from the west.
function web({ kit, world }, p, hold) {
  const { arch, hole } = p, B = CFG.B, r = B.radius, cx = (arch.x0 + arch.x1) / 2, X = arch.w / 2 + CFG.embed, last = CFG.steps;
  const z0 = arch.mid - B.thick, z1 = arch.mid + B.thick, slackTop = hole.h + 2 * r + B.slack.at(-1)[1];
  const rope = (name, role, pts, dz, radius = r) => Object.assign(coloured(kit.cord({ name, role, radius, points: pts.map(([x, y]) => [cx + x, y, arch.mid + dz]) })), role === 'dressing' ? {} : hold);
  // tight: from the lintel down to just above the slack ones
  for (let i = 0, y = arch.h - (M.gap.see + 2 * r) / 2; y - r >= slackTop; i++, y -= M.gap.see + 2 * r) {
    const s = i % 2 ? 1 : -1;
    solid(world, rope('rope across the arch', 'terrain', [[-X, y + s * B.tilt], [0, y - B.sag], [X, y - s * B.tilt]], s * B.weave), arch.x0, arch.x1, y - r - B.tilt, y + r + B.tilt, arch.mid + s * B.weave - r, arch.mid + s * B.weave + r);
  }
  // slack: low at the jambs, lifted over the hole. The innermost one is the edge of the hole.
  B.slack.forEach(([y, lift], j) => {
    const x = hole.w / 2 + r + j * B.spread, t = hole.h + r + lift, run = X - x;
    const half = [[X, y], [x + 0.45 * run, y - 0.03], [x + 0.02, y + 0.02], [x, lerp(y, t, 0.5)], [0.85 * x, lerp(y, t, 0.85)], [0.45 * x, lerp(y, t, 0.985)]];
    const part = rope('slack rope, pushed up over the hole', 'terrain', [...half.map(([px, py]) => [-px, py]), [0, t], ...half.reverse()], (j - 1) * B.weave);
    if (j) return;
    solid(world, part, arch.x0, hole.x0, 0, slackTop, z0, z1); solid(world, part, hole.x1, arch.x1, 0, slackTop, z0, z1); solid(world, part, hole.x0, hole.x1, hole.h, slackTop, z0, z1);
  });
  // two thin ropes that tie the web together: look only
  for (const [s, top, low] of B.ties) rope('thin rope tying the web', 'dressing', [[s * top * X, arch.h + CFG.embed], [s * (top - 1) * X / 2, lerp(low, arch.h, 0.46)], [-s * X, low]], 2.2 * B.weave, B.tie);
  // gained: one rope per step, each at the east edge of the third it takes
  const third = hole.w / last, gained = Array.from({ length: last }, (_, i) => {
    const x1 = hole.x0 + (i + 1) * third, x = x1 - r - cx;
    return solid(world, rope('rope gained across the hole', 'function', [[x - 0.02, -0.02], [x, hole.h * 0.45], [x + 0.005, hole.h + r]], (i - 1) * B.weave), x1 - third, x1, 0, hole.h, z0, z1);
  });
  return { close(k) { gained.forEach((g, i) => kit.hide(g, i >= k)); return k === last ? null : [hole.x0 + k * third, hole.x1]; } };
}

// ---------------------------------------------------------------- C: a burrow under ordinary pieces
// The arch is plugged with the same stacked pieces as any pile. One small piece is missing at the foot.
// It closes by one piece swelling into the hole from the west: three still shapes, swapped.
function burrow({ kit }, p, hold) {
  const { arch, hole } = p, C = CFG.C, e = CFG.embed, last = CFG.steps, rise = arch.h - hole.h, third = hole.w / last;
  const piece = (name, x0, x1, y0, y1, seed, z0 = arch.z0, z1 = arch.z1) => Object.assign(kit.mass({ name, seed, at: [(x0 + x1) / 2, (z0 + z1) / 2], y: y0, size: [x1 - x0, y1 - y0, z1 - z0] }), hold);
  const up = v => hole.h + v * rise, over = v => v <= 0 ? arch.x0 - e : v >= 1 ? arch.x1 + e : arch.x0 + v * arch.w;
  // the two pieces beside the hole, each moved until what is drawn of it, not its box, ends at the hole's edge
  [[arch.x0 - e, hole.x0, 1], [hole.x1, arch.x1 + e, 0]].forEach(([x0, x1, side], i) => {
    const part = piece('piece beside the hole', x0, x1, -C.sink, hole.h + C.lap, 41 + i), face = across(part.object, hole.h / 2)?.[side];
    if (face !== undefined) part.object.position.x += (side ? x1 : x0) - face;
  });
  C.rows.forEach((row, j) => row.x.forEach(([a, b], i) => piece('piece of the plug', over(a), over(b), up(row.y[0]), up(row.y[1]), 50 + j * 3 + i, arch.z1 - C.layer)));
  C.back.forEach(([a, b], j) => piece('piece at the back of the plug', over(0), over(1), up(a), up(b), 70 + j, arch.z0, arch.z0 + C.layer));
  const group = new THREE.Group(), lumps = Array.from({ length: last }, (_, i) => {
    const edge = hole.x0 + (i + 1) * third + (i + 1 === last ? C.close : 0), w = C.root + edge - hole.x0;
    const lump = kit.look.makeMass({ w, h: hole.h + C.sink + C.tuck, d: arch.depth * C.slim, seed: 61 + i });
    lump.position.set(edge - w / 2, -C.sink, arch.mid);
    lump.position.x += edge - (across(lump, hole.h / 2)?.[1] ?? edge);          // what is drawn ends where the clear part of the hole begins
    group.add(lump);
    return lump;
  });
  const part = kit.part({ type: 'mass', role: 'function', layer: 'body', name: 'piece that swells into the hole', object: group, ...hold,
    boxes: [{ x0: hole.x0, x1: hole.x0, y0: 0, y1: hole.h, z0: arch.z0, z1: arch.z1 }] });
  return { close(k) { lumps.forEach((l, i) => { l.visible = i === k - 1; }); part.boxes[0].x1 = hole.x0 + k * third; return k === last ? null : [hole.x0 + k * third, hole.x1]; } };
}

export const variants = [
  { key: 'A', name: 'Keyhole fold',
    differs: 'The same two lips as every other fold, shaped as a keyhole: a slit to look through and a hole at the foot. It closes as a fold does: the lips fatten, then scar shut. Fire does not open it.',
    build: ctx => stage(ctx, 'A', keyhole) },
  { key: 'B', name: 'Web of cords',
    differs: 'No lips. Ropes of the growth strung across the arch, tight above and slack at the foot where he slipped under. It closes by gaining a rope at each step.',
    build: ctx => stage(ctx, 'B', web) },
  { key: 'C', name: 'Burrow under ordinary pieces',
    differs: 'The arch is plugged with the same stacked pieces as everywhere else, one small piece missing at the foot. A piece swells into the hole. No slit: you see his light, not him.',
    build: ctx => stage(ctx, 'C', burrow) },
];
