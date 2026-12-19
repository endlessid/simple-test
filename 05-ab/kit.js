// The Flesh, round 05: the kit. Parts of the growth, placed by tests.
//
// The kit owns where a part is, what it collides with, how it behaves, its role and its
// layer. What a part looks like comes from a "look" (see looks/README.md), so a variant
// can swap the look and change nothing else.
import * as THREE from '../vendor/three.module.js';
import { METRICS as M } from './metrics.js';
import * as plain from './looks/plain.js';

const CFG = {
  hold: 6,                 // seconds a burnt fold stays open
  warn: 1.5,               // seconds of quiver before it starts to close
  cutsToSeal: 3,           // cuts until the lips meet and scar shut
  embed: 0.08,             // a lip is rooted this far inside whatever is behind it
  pile: { piece: 1, overlap: 0.1, sink: 0.2, jitter: 0.12, taper: 0.18, split: 0.15 },
  scarsPerPiece: 4,        // a static piece keeps this many scars
  calm: 0.05,              // agitation lost per second
};

// What a part is for. Shown by the role tint (X).
export const ROLES = {
  dressing: { colour: 0x6fb1e0, says: 'look only' },
  terrain: { colour: 0xf39c12, says: 'static, shapes where you can go' },
  function: { colour: 0xe84393, says: 'you act on it and the route changes' },
  record: { colour: 0xf7f1a0, says: 'shows what has happened' },
};
// The order in which the growth goes onto a room. Stepped through by the layer view (L).
export const LAYERS = [
  { id: 'threads', says: 'pale roots over floor and walls' },
  { id: 'cords', says: 'thicker ropes that lead somewhere' },
  { id: 'body', says: 'static pieces, stacked' },
  { id: 'fold', says: 'the seam at timber or stone: the one part that moves' },
  { id: 'marks', says: 'scars and bulbs' },
];
const WALLS = { north: 0, west: 1, south: 2, east: 3 };       // quarter turns that put a flat back against that wall
const THIN = ['fold', 'threads', 'cord', 'scar'];              // not counted when looking for the largest piece
const PLACEMENT = { standing: { height: M.door.height }, low: { height: M.gap.crouchUnder } };     // 'keyhole' to come

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// One heated value, as in release 03: it springs open fast, holds, then soaks back slowly.
class Heat {
  constructor() { this.v = 0; this.vel = 0; this.target = 0; this.timer = 0; }
  fire(hold) { this.target = 1; this.timer = hold; }
  step(dt) {
    if (this.timer > 0 && (this.timer -= dt) <= 0) this.target = 0;
    const k = this.target ? 60 : 5, d = this.target ? 9 : 4.5;
    this.vel += ((this.target - this.v) * k - this.vel * d) * dt; this.v += this.vel * dt;
  }
  get warning() { return this.timer > 0 && this.timer < CFG.warn; }
}

// to: { group, world } is where parts go. look: a module from looks/. fx: steam, drops, sound and say.
export function createKit({ to, look = plain, fx = {} }) {
  const parts = [], folds = [], tints = {};
  const make = name => look[name] || plain[name];              // a look may leave the small parts out
  const say = text => fx.say?.(text);
  let agitation = 0, shown = { roles: false, upto: null };

  function add(part, object) {
    object.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    to.group.add(object);
    Object.assign(part, { object, boxes: part.boxes || [] });
    parts.push(part);
    return part;
  }
  const solid = (part, x0, x1, y0, y1, z0, z1) => { const b = to.world.add({ x0, x1, y0, y1, z0, z1, kind: 'growth', name: part.name, part }); part.boxes.push(b); return b; };
  // Where a ray { o, d } meets the drawn surface of a part (not its box), and which way that surface faces.
  const caster = new THREE.Raycaster();
  function surface(part, ray) {
    if (!ray) return null;
    part.object.updateMatrixWorld(true);
    caster.set(new THREE.Vector3(ray.o.x, ray.o.y, ray.o.z), new THREE.Vector3(ray.d.x, ray.d.y, ray.d.z));
    const hit = caster.intersectObject(part.object, true)[0];
    return hit?.face ? { at: hit.point.toArray(), normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld).toArray() } : null;
  }

  const kit = {
    look, parts, folds,

    // ---- a static piece of the body
    // at: [x, z] is the middle of its footprint, y the height of its base, size: [w, h, d].
    // rest: 'floor', 'ceiling' (give top: the height it hangs from) or 'wall' (give against:
    // 'north', 'south', 'east' or 'west'; w then runs along that wall and d out from it).
    // Nothing larger than METRICS.prop.typicalMax is built unless oversize: true.
    mass({ at: [x, z], y = 0, top = null, size, rest = 'floor', against = 'north', role = 'terrain', layer = 'body', seed = 1, oversize = false, name = 'piece' }) {
      const cap = M.prop.typicalMax;
      let [w, h, d] = size;
      if (!oversize && Math.max(w, h, d) > cap + 1e-6) {
        console.warn(`kit.mass: "${name}" asked for ${size.join(' x ')} m; pieces stop at ${cap} m unless oversize: true. Built at ${cap} m.`);
        [w, h, d] = [w, h, d].map(v => Math.min(v, cap));
      }
      if (top !== null) y = top - h;
      const turn = rest === 'wall' ? WALLS[against] : 0, object = look.makeMass({ w, h, d, seed, rest });
      object.position.set(x, y, z); object.rotation.y = turn * Math.PI / 2;
      const part = add({ type: 'mass', role, layer, name, size: [w, h, d], at: [x, y, z], scars: 0 }, object);
      const [bw, bd] = turn % 2 ? [d, w] : [w, d];
      solid(part, x - bw / 2, x + bw / 2, y, y + h, z - bd / 2, z + bd / 2);
      part.burn = at => { fx.steam?.(at, 8); kit.agitate(0.2); say('It steams, and does not move. Only a seam gives.'); };
      part.cut = (at, ray) => {                              // harm is recorded: the scar goes where the blade met the surface
        const hit = part.scars < CFG.scarsPerPiece && surface(part, ray);
        fx.drops?.(at, 5); fx.sound?.('cut'); kit.agitate(0.25);
        if (hit) { part.scars++; kit.scar({ ...hit, length: 0.3 + 0.08 * part.scars, seed: seed * 7 + part.scars }); }
        say(hit ? 'The cut closes into a pale scar.' : part.scars < CFG.scarsPerPiece ? 'The blade only grazes it.' : 'It is scarred all over already.');
      };
      return part;
    },

    // ---- a mass, built the way the brief asks: prop-sized pieces, stacked
    // Fills the footprint x: [from, to], z: [from, to] up to `height`. Each tier steps in by `taper`
    // on the given sides ('north', 'south', 'east', 'west'; default: the two long sides), so the pile
    // mounds. taper: 0 gives a straight column. No piece is larger than METRICS.prop.typicalMax.
    pile({ x: [x0, x1], z: [z0, z1], height, y = 0, piece = CFG.pile.piece, taper = CFG.pile.taper, sides = null, seed = 1, role = 'terrain', layer = 'body', name = 'pile' }) {
      const P = CFG.pile, cap = M.prop.typicalMax, r = rng(seed), made = [];
      const cell = Math.min(piece, (cap - 2 * P.overlap) / (1 + 2 * P.split));
      const tiers = Math.max(1, Math.ceil(height / cell - 1e-6)), rise = height / tiers;
      const step = sides || (x1 - x0 >= z1 - z0 ? ['north', 'south'] : ['east', 'west']), inset = (side, k) => step.includes(side) ? taper * k : 0;
      // cut a stretch into cells no longer than `cell`, with the joints nudged so tiers do not line up
      const cuts = (a, b) => { const n = Math.max(1, Math.ceil((b - a) / cell - 1e-6)), s = (b - a) / n; return Array.from({ length: n + 1 }, (_, i) => i % n ? a + (i + (r() - 0.5) * 2 * P.split) * s : a + i * s); };
      for (let k = 0; k < tiers; k++) {
        const ax = x0 + inset('west', k), bx = x1 - inset('east', k), az = z0 + inset('north', k), bz = z1 - inset('south', k);
        if (bx - ax < cell / 3 || bz - az < cell / 3) break;
        const xs = cuts(ax, bx), zs = cuts(az, bz), base = y + k * rise - (k ? P.sink : 0);
        for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
          // each piece spills over its cell so neighbours merge, but never past the tier's own footprint
          const px0 = Math.max(ax, xs[i] - P.overlap), px1 = Math.min(bx, xs[i + 1] + P.overlap), pz0 = Math.max(az, zs[j] - P.overlap), pz1 = Math.min(bz, zs[j + 1] + P.overlap);
          const h = Math.min(cap, y + (k + 1) * rise - r() * P.jitter - base);
          made.push(kit.mass({ at: [(px0 + px1) / 2, (pz0 + pz1) / 2], y: base, size: [px1 - px0, h, pz1 - pz0], seed: seed * 101 + made.length, role, layer, name }));
        }
      }
      return made;
    },

    // ---- the fold: the one part that moves
    // Two lips at a seam. x: [from, to] and z: [from, to] give the opening on the floor, root
    // to root; `through` is the axis you walk along. Both roots need something flat and as
    // tall as the lips behind them: a post, a door frame, or a pile.
    //   gap      you can see through and cannot fit
    //   burnt    fire shrivels the lips: the gap is squeeze width for `hold` seconds
    //   soaking  it quivers, then swells shut again
    //   scarred  every cut fattens the lips one step; after `cutsToSeal` they meet and never open
    // placement: 'standing' reaches door height. 'low' stops at crouch height: put a lintel over it
    // (props.block) and the way through is crouched and sideways. 'keyhole' (a slit with a child-sized
    // hole at the foot) is a reserved name and not built yet.
    fold({ x, z, through = 'z', placement = 'standing', height = PLACEMENT[placement]?.height ?? M.door.height, state = 'gap', hold = CFG.hold, cutsToSeal = CFG.cutsToSeal, seed = 1, name = 'fold', layer = 'fold' }) {
      if (!PLACEMENT[placement]) console.warn(`kit.fold: placement "${placement}" is not built yet; "${name}" is standing.`);
      const alongZ = through === 'z', [a0, a1] = alongZ ? x : z, [t0, t1] = alongZ ? z : x, W = a1 - a0, depth = t1 - t0, mid = (t0 + t1) / 2;
      const group = new THREE.Group(), heat = new Heat(), e = CFG.embed;
      const lips = [0, 1].map(i => {
        const lip = look.makeLip({ h: height, d: depth, seed: seed * 2 + i }), at = i ? a1 + e : a0 - e;
        lip.position.set(alongZ ? at : mid, 0, alongZ ? mid : at);
        lip.rotation.y = alongZ ? i * Math.PI : (i ? 1 : -1) * Math.PI / 2;
        group.add(lip);
        return lip;
      });
      const gapAt = k => {                                    // gap width for heat k: every cut narrows both ends of the range
        if (part.sealed) return 0;
        const left = 1 - part.cuts / cutsToSeal, shut = M.gap.see * left, open = M.gap.see + (M.gap.squeeze - M.gap.see) * left;
        return clamp(shut + (open - shut) * k, 0, W);
      };
      const seal = () => {
        part.sealed = true;
        for (const s of [-1, 1]) {                            // a pale ridge up the seam, on both faces
          const scar = make('makeScar')({ length: height * 0.9, seed: seed + s }), holder = new THREE.Group(), along = mid + s * depth * 0.38, across = (a0 + a1) / 2;
          scar.rotation.z = Math.PI / 2; holder.add(scar);
          holder.position.set(alongZ ? across : along, height / 2, alongZ ? along : across);
          holder.rotation.y = alongZ ? s * Math.PI / 2 : (s > 0 ? Math.PI : 0);
          holder.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
          group.add(holder);
        }
      };
      const part = {
        type: 'fold', role: 'function', layer, name, placement, size: [W, height, depth], cuts: 0, sealed: false, jig: 0, bulge: 0,
        get width() { return gapAt(heat.v); },
        get state() { return part.sealed ? 'scarred' : heat.timer > 0 ? 'burnt' : heat.v > 0.04 ? 'soaking' : 'gap'; },
        burn() {
          fx.steam?.({ x: alongZ ? (a0 + a1) / 2 : mid, y: height * 0.5, z: alongZ ? mid : (a0 + a1) / 2 }, part.sealed ? 6 : 30, depth * 0.5);
          fx.sound?.('sizzle'); kit.agitate(0.35);
          if (part.sealed) return say('Scarred shut. Fire does nothing to it now.');
          heat.fire(hold);
          say(part.cuts ? 'The lips shrivel, but less than before: the cuts have fattened them.' : 'The lips shrivel back. Squeeze through before it soaks up again.');
        },
        cut(at) {
          fx.drops?.(at, 6); fx.sound?.('cut'); kit.agitate(0.25); part.jig = 1;
          if (part.sealed) return say('The scar does not open.');
          part.cuts++; lips.forEach(l => l.scar(part.cuts));
          if (part.cuts >= cutsToSeal) { seal(); say('The lips have met and scarred over. This fold will never open again.'); }
          else say('The cut closes into a scar and the lips grow fatter: the next burn opens less.');
          kit.show(shown);
        },
        step(dt) {
          heat.step(dt); part.jig = Math.max(0, part.jig - dt * 3);
          const bulge = part.bulge = part.sealed ? W / 2 + 0.01 : (W - gapAt(heat.v)) / 2;
          const [A, B] = part.boxes, c = alongZ ? ['x0', 'x1', 'z0', 'z1'] : ['z0', 'z1', 'x0', 'x1'];
          A[c[0]] = a0; A[c[1]] = a0 + bulge; B[c[0]] = a1 - bulge; B[c[1]] = a1;
          for (const b of part.boxes) { b[c[2]] = t0; b[c[3]] = t1; }
        },
        // push the state into the look, once per drawn frame; the quiver is drawn only, it never changes the gap
        present(t) {
          const quiver = 1 + (part.jig * 0.05 + (heat.warning || part.state === 'soaking' ? 0.03 : 0)) * Math.sin(t * 40);
          lips.forEach(l => l.set((part.bulge + e) * quiver, part.sealed ? 0 : clamp(heat.v, 0, 1)));
        },
      };
      add(part, group);
      lips.forEach(() => solid(part, 0, 0, 0, height, 0, 0));
      if (state === 'scarred') { part.cuts = cutsToSeal; lips.forEach(l => l.scar(cutsToSeal)); seal(); }
      part.step(0); part.present(0);
      folds.push(part);
      return part;
    },

    // ---- a part of your own, for anything the kit does not have
    // Give it a three.js object, its boxes ({ x0, x1, y0, y1, z0, z1 } each) and, if it does something,
    // burn(at), cut(at, ray), step(dt, t) (every time step) and present(t) (every drawn frame).
    // The part you get back carries the live boxes: change their numbers and the body, the camera,
    // fire and blade all follow. size: [w, h, d] makes it count for the largest piece.
    part({ type = 'custom', role = 'terrain', layer = 'body', name = type, object = new THREE.Group(), boxes = [], ...own }) {
      const part = add({ type, role, layer, name, ...own, boxes: [] }, object);
      for (const b of boxes) solid(part, b.x0, b.x1, b.y0, b.y1, b.z0, b.z1);
      kit.show(shown);
      return part;
    },
    // Take a part out of the room, boxes and all, or put it back: for arrangements that swap.
    hide(part, hidden = true) { part.hidden = hidden; kit.show(shown); },

    // ---- the small parts: thin wrappers round what the look provides
    // Pale root-like lines over a w by h patch. on: 'floor' (h runs north from `at`) or the wall it lies on.
    threads({ at: [x, y, z], w, h, on = 'floor', role = 'dressing', layer = 'threads', seed = 1, name = 'threads' }) {
      const object = make('makeThreads')({ w, h, seed });
      object.position.set(x, y, z);
      if (on === 'floor') object.rotation.x = -Math.PI / 2; else object.rotation.y = WALLS[on] * Math.PI / 2;
      return add({ type: 'threads', role, layer, name, size: [w, h, 0], at: [x, y, z] }, object);
    },
    // A rope of the stuff through points [[x, y, z], ...].
    cord({ points, radius = 0.04, role = 'dressing', layer = 'cords', name = 'cord' }) {
      return add({ type: 'cord', role, layer, name, size: [radius * 2, radius * 2, 0], at: points[0] }, make('makeCord')({ points, radius }));
    },
    // A pale, tight swelling. at: [x, y, z] is its centre.
    bulb({ at: [x, y, z], r, role = 'record', layer = 'marks', seed = 1, name = 'bulb' }) {
      const object = make('makeBulb')({ r, seed });
      object.position.set(x, y, z);
      const part = add({ type: 'bulb', role, layer, name, size: [r * 2, r * 2, r * 2], at: [x, y, z] }, object);
      solid(part, x - r, x + r, y - r, y + r, z - r, z + r);
      part.cut = p => { fx.drops?.(p, 5); fx.sound?.('cut'); kit.agitate(0.3); say('It weeps red and closes.'); };
      return part;
    },
    // A pale ridge. at: [x, y, z] on a surface; normal: the way that surface faces (default: up).
    scar({ at: [x, y, z], length, normal = [0, 1, 0], angle = null, role = 'record', layer = 'marks', seed = 1, name = 'scar' }) {
      const object = make('makeScar')({ length, seed }), holder = new THREE.Group(), r = rng(seed);
      holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...normal).normalize());
      object.rotation.y = angle ?? r() * Math.PI; holder.add(object); holder.position.set(x, y, z);
      const part = add({ type: 'scar', role, layer, name, size: [length, 0, 0], at: [x, y, z] }, holder);
      kit.show(shown);
      return part;
    },

    // ---- one mood for the whole growth: 0 calm .. 1 agitated
    agitate(by) { agitation = clamp(agitation + by, 0, 1); look.setAgitation?.(agitation); },
    get agitation() { return agitation; },
    step(dt, t) {
      for (const p of parts) p.step?.(dt, t);
      if (agitation > 0) { agitation = Math.max(0, agitation - CFG.calm * dt); look.setAgitation?.(agitation); }
    },
    present(dt, t) { for (const p of parts) p.present?.(t); look.update?.(dt, t); },

    // ---- explain views
    // roles: tint every part by its role. upto: show only the layers up to this index of layers() (null: all).
    show({ roles = false, upto = null } = {}) {
      shown = { roles, upto };
      const order = kit.layers().map(l => l.id);
      for (const p of parts) {
        const on = !p.hidden && (upto === null || order.indexOf(p.layer) <= upto);
        p.object.visible = on;
        for (const b of p.boxes) b.off = !on;
        p.object.traverse(o => {
          if (!o.isMesh) return;
          o.userData.own ??= o.material;
          o.material = roles ? (tints[p.role] ??= new THREE.MeshLambertMaterial({ color: ROLES[p.role].colour })) : o.userData.own;
        });
      }
    },
    // the layers this variant uses, in order, with how many parts sit on each
    layers() {
      const ids = [...LAYERS.map(l => l.id), ...new Set(parts.map(p => p.layer).filter(id => !LAYERS.some(l => l.id === id)))];
      return ids.map(id => ({ id, says: LAYERS.find(l => l.id === id)?.says || '', count: parts.filter(p => p.layer === id).length })).filter(l => l.count);
    },

    // ---- what a tester reads
    counts() { const by = key => parts.reduce((n, p) => (n[p[key]] = (n[p[key]] || 0) + 1, n), {}); return { parts: by('type'), roles: by('role') }; },
    largest() {                                                  // the biggest single static piece
      const m = parts.filter(p => p.size && !THIN.includes(p.type) && !p.hidden).sort((a, b) => Math.max(...b.size) - Math.max(...a.size))[0];
      return m ? { name: m.name, type: m.type, size: m.size.map(v => +v.toFixed(3)), across: +Math.max(...m.size).toFixed(3) } : null;
    },
    gaps() { return folds.map(f => ({ name: f.name, width: +f.width.toFixed(3), height: f.size[1], state: f.state, cuts: f.cuts, lip: [+f.bulge.toFixed(3), f.size[1], f.size[2]] })); },
  };
  look.setAgitation?.(0);
  return kit;
}
