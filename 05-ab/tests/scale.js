// Test: lumps or pieces. This file is also the worked example in BUILDING.md.
//
// Question    Does the growth read better as a few room-sized lumps or as stacked prop-sized pieces?
// Differs     the size and the number of the static pieces that make the barrier
// Held equal  the room, the fold and its post, the blocked route (the only way to the back door
//             is through the fold), the look, the lighting, the start position
import { METRICS as M } from '../metrics.js';

export const id = 'scale';
export const title = 'Lumps or pieces';
export const question = 'Does the growth read better as a few room-sized lumps or as stacked prop-sized pieces?';
export const room = 'granary';

const CFG = {
  fold: { width: 2 * M.gap.squeeze, depth: 2 * M.prop.grid },     // the opening, root to root, and how far you squeeze
  cheek: 0.6,              // width of the stack each lip is rooted on
  lump: 2.5,               // variant A: how far the west and middle lumps reach across the room
  // the barrier in three stretches. z: from how far north of the posts to how far south. below: its top, under the ceiling.
  west: { z: [-1.9, 0.5], below: 0.4 },
  middle: { z: [-1.3, 0.7], below: 0.8 },
  east: { z: [-2.0, 0.6], below: 0.5 },
};

// Where things stand, worked out from the room. Both variants use it, so the fold, its post and the footprint match.
function plan(room) {
  const [west, east] = room.posts, F = CFG.fold;
  const fold = { x: [east.x0 - F.width, east.x0], z: [east.z1 - F.depth, east.z1] };       // against the west face of the east post
  const cheeks = [{ x: [fold.x[0] - CFG.cheek, fold.x[0]], z: fold.z }, { x: [east.x0, east.x0 + CFG.cheek], z: [fold.z[0], east.z0] }];
  const top = s => room.height - s.below;
  return { fold, cheeks, west, east, top, x0: room.bounds.x0, x1: room.bounds.x1 };
}

export const start = room => ({ at: [0, room.bounds.z1 - M.camera.distanceIndoor - 0.2], yaw: 0 });
export const views = {
  // the room gives every test a `wide` view; this one adds the close view of the fold
  fold: room => { const { fold } = plan(room); return { stand: [(fold.x[0] + fold.x[1]) / 2, fold.z[1] + 1.2], yaw: 0 }; },
};

// What both variants share: the fold at the east post, the two stacks its lips are rooted on, and the goal.
function shared({ kit, room, spot }) {
  const p = plan(room);
  for (const [i, c] of p.cheeks.entries()) kit.pile({ ...c, height: M.door.height, taper: 0, seed: 31 + i, name: 'stack behind a lip' });
  kit.fold({ ...p.fold, name: 'fold at the east post' });
  spot({ at: [0, room.bounds.z0 + 0.9], prompt: 'try the back door', say: 'The back door. You got through.' });
  return p;
}

export const variants = [
  {
    key: 'A', name: 'As sketched',
    differs: 'Three lumps, each 2.5 m or more across, as on the concept sheet. They swallow the west post.',
    build(ctx) {
      const p = shared(ctx);
      const lump = (name, x, s, seed) => ctx.kit.mass({ name, seed, oversize: true, at: [(x[0] + x[1]) / 2, (s.z[0] + s.z[1]) / 2], size: [x[1] - x[0], p.top(s), s.z[1] - s.z[0]] });
      lump('west lump', [p.x0, p.x0 + CFG.lump], CFG.west, 1);
      lump('middle lump', [p.fold.x[0] - CFG.lump, p.fold.x[0]], CFG.middle, 2);
      lump('east lump', [p.east.x1, p.x1], CFG.east, 3);
    },
  },
  {
    key: 'B', name: 'Prop scale',
    differs: `The same barrier from stacked pieces, none over ${M.prop.typicalMax} m. Both posts and the beam stay in view.`,
    build(ctx) {
      const p = shared(ctx);
      const pile = (name, x, s, seed) => ctx.kit.pile({ name, seed, x, z: s.z, height: p.top(s), sides: ['north', 'south'] });
      pile('west pile', [p.x0, p.west.x0], CFG.west, 11);
      pile('middle pile', [p.west.x1, p.cheeks[0].x[0] + 0.1], CFG.middle, 12);
      pile('east pile', [p.east.x1, p.x1], CFG.east, 13);
    },
  },
];
