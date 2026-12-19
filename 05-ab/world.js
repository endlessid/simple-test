// The Flesh, round 05: the solid world.
//
// Everything solid is an axis-aligned box in metres: walls, posts, props and every
// growth piece. The body, the camera, the fire and the blade all ask this one list,
// so what blocks you is always what you see.
import { METRICS as M } from './metrics.js';

const AXES = ['x', 'y', 'z'];
const COMPASS = [0, 4, 8, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15];      // sixteenths of a turn: the four straight ways first

export function createWorld() {
  const boxes = [];
  const world = {
    boxes,
    bounds: null,      // { x0, x1, z0, z1 }: the floor of the room, set by the room
    spots: [],         // places where E does something: { x, z, radius, prompt, say, use, keep }

    // Add a box. Tags: body (stops the character), hit (stops fire and blade),
    // cam (stops the camera), keep (belongs to the room, survives a variant switch).
    add(b) {
      const box = { body: true, hit: true, cam: true, keep: false, off: false, kind: 'prop', name: '', ...b };
      boxes.push(box);
      return box;
    },
    // Drop everything a variant placed; with all = true drop the room too.
    clear(all = false) {
      for (let i = boxes.length - 1; i >= 0; i--) if (all || !boxes[i].keep) boxes.splice(i, 1);
      world.spots = world.spots.filter(s => !all && s.keep);
    },

    // Can a body of height h and radius r stand at (x, z) with its feet near y?
    // Returns the height of the ground under it, or null if it does not fit.
    ground(x, z, y, h, r) {
      const B = world.bounds;
      if (B && (x - r < B.x0 || x + r > B.x1 || z - r < B.z0 || z + r > B.z1)) return null;
      let floor = 0;
      const over = [];
      for (const b of boxes) {
        if (!b.body || b.off) continue;
        const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1);
        if (dx * dx + dz * dz >= r * r) continue;
        if (b.y1 <= y + M.character.step) floor = Math.max(floor, b.y1); else over.push(b);
      }
      const feet = Math.max(y, floor);
      for (const b of over) if (b.y0 < feet + h) return null;
      return floor;
    },

    // The free stretch through point p along one axis: [from, to]. Boxes count when they
    // overlap p on the other two axes; `range` widens p on an axis, e.g. { y: [0.4, 1.75] }.
    span(axis, p, range = {}, only = b => b.body) {
      let lo = -Infinity, hi = Infinity;
      for (const b of boxes) {
        if (b.off || !only(b)) continue;
        let beside = false;
        for (const o of AXES) {
          if (o === axis) continue;
          const [from, to] = range[o] || [p[o], p[o]];
          if (b[o + '0'] >= to || b[o + '1'] <= from) beside = true;
        }
        if (beside) continue;
        if (b[axis + '1'] <= p[axis]) lo = Math.max(lo, b[axis + '1']);
        else if (b[axis + '0'] >= p[axis]) hi = Math.min(hi, b[axis + '0']);
        else return [p[axis], p[axis]];                    // p is inside a box
      }
      return [lo, hi];
    },
    // How wide is the way through at (x, z) for a body between heights y0 and y1?
    // The narrower of the free widths along x and along z. This is what "gap width" means everywhere.
    width(x, z, y0, y1) {
      const p = { x, y: (y0 + y1) / 2, z }, range = { y: [y0, y1] };
      const [ax, bx] = world.span('x', p, range), [az, bz] = world.span('z', p, range);
      return Math.min(bx - ax, bz - az);
    },

    // The first box a ray meets within len. `pad` grows every box, which turns the ray
    // into a thick one: the camera uses it to keep its distance from surfaces.
    // o and d are { x, y, z }, d is a unit vector. Returns { t, box } or null.
    ray(o, d, len, pad = 0, only = b => b.hit) {
      let best = null;
      for (const b of boxes) {
        if (b.off || !only(b)) continue;
        let t0 = 0, t1 = len;
        for (const a of AXES) {
          const lo = b[a + '0'] - pad, hi = b[a + '1'] + pad;
          if (Math.abs(d[a]) < 1e-9) { if (o[a] <= lo || o[a] >= hi) { t0 = Infinity; break; } continue; }
          let ta = (lo - o[a]) / d[a], tb = (hi - o[a]) / d[a];
          if (ta > tb) [ta, tb] = [tb, ta];
          t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
          if (t0 > t1) { t0 = Infinity; break; }
        }
        if (t0 < Infinity && (!best || t0 < best.t)) best = { t: t0, box: b };
      }
      return best;
    },

    // Distance from a point to a box (0 inside it).
    dist(b, x, y, z) {
      return Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1));
    },
    // The nearest box to a point: { box, d }.
    nearest(x, y, z, only = b => b.hit) {
      let best = { box: null, d: Infinity };
      for (const b of boxes) {
        if (b.off || !only(b)) continue;
        const d = world.dist(b, x, y, z);
        if (d < best.d) best = { box: b, d };
      }
      return best;
    },
    // The nearest place to (x, z) where ok(x, z) is true, searching outward in rings.
    // Straight along x or z is tried first, so a body is pushed out of a gap the way the gap runs.
    free(x, z, ok, reach = 4) {
      if (ok(x, z)) return [x, z];
      for (let d = 0.05; d <= reach; d += 0.05) {
        for (const i of COMPASS) {
          const a = i / 16 * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
          if (ok(px, pz)) return [px, pz];
        }
      }
      return null;
    },
  };
  return world;
}
