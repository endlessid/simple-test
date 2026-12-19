# Building a test for round 05

A test is one file, `tests/<id>.js`, that asks one question and builds two or three answers into the same room. `tests/scale.js` is the worked example: read it first. **Only the orchestrator edits `tests/index.js`.** Until your test is registered, open it with `?try=<id>`.

## The test file

```js
import { METRICS as M } from '../metrics.js';
export const id = 'scale';                    // the file name
export const title = 'Lumps or pieces';
export const question = 'One sentence, shown on screen.';
export const room = 'granary';                // or 'cellar', or { kind: 'cellar', frames: 2, props: false }
export const start = { at: [0, 2.1], yaw: 0 };              // optional; may be room => ({ ... })
export const views = { fold: { stand: [0.9, 1.3], yaw: 0 } }; // each may be room => ({ ... })
export const look = 'liver';                  // optional: a file name in looks/. A variant may name its own.
export const actions = [{ key: 'T', label: 'advance the clock', run(ctx) { /* ... */ } }];   // optional
export const variants = [
  { key: 'A', name: 'As sketched', differs: 'One line: what differs.', build(ctx) { /* place things */ } },
  { key: 'B', name: 'Prop scale', differs: '...', build(ctx) {} },
];
```

Put what both variants share in one function and call it from each `build`, as `scale.js` does. Axes: x runs east, z runs **south** (the entrance is at +z), y is up. Yaw 0 faces north (-z), a positive yaw turns left; angles are radians.

**Views.** `stand: [x, z], yaw, pitch` puts the figure there with the camera over its shoulder. `eye: [x, y, z], look: [x, y, z], fov` fixes the camera. Every test has `start` and `wide` (the whole room, from the room itself). Add `fold`: close on the part that does something.

## What `build(ctx)` gets

- `ctx.room`: `bounds { x0, x1, z0, z1 }`, `height`, `posts` and `frames` (each with `x, z, x0, x1, z0, z1`), `doors`.
- `ctx.kit`: the growth. Every part takes `role` ('dressing', 'terrain', 'function', 'record'), `layer` ('threads', 'cords', 'body', 'fold', 'marks', or your own name) and `name`.
  - `mass({ at: [x, z], y, size: [w, h, d], rest: 'floor' | 'wall' | 'ceiling', against: 'north', top, seed, oversize })`: one static piece. Capped at `M.prop.typicalMax` unless `oversize: true`.
  - `pile({ x: [from, to], z: [from, to], height, taper, sides, seed })`: a mass stacked from capped pieces. `taper: 0` is a straight column.
  - `fold({ x: [from, to], z: [from, to], through: 'z', height, placement: 'standing' | 'low', state: 'gap' | 'scarred', hold, cutsToSeal })`: the opening root to root. Both roots need something flat and full height behind them: a post, a door frame, or a `pile`.
  - `threads({ at: [x, y, z], w, h, on: 'floor' | 'north' ... })`, `cord({ points, radius })`, `bulb({ at, r })`, `scar({ at, length, normal })`.
  - **Your own part:** `part({ type, role, layer, name, object, boxes: [{ x0, x1, y0, y1, z0, z1 }], burn(at), cut(at, ray), step(dt, t), present(t) })`. It returns the part with live `boxes`: change their numbers in `step` and collision follows. `kit.hide(part, true)` takes a part and its boxes out, for arrangements that swap. `kit.look.makeMass(...)` gives you shapes in the current look.
- `ctx.props`: `sack`, `sacks`, `barrel`, `pitchfork`, `stake` (`{ at: [x, z] }`), and `block({ x, y, z, material, name })` for any other man-made box.
- `ctx.figure('child' | 'adult', { at: [x, z], yaw })`: a person standing still, for scale.
- `ctx.spot({ at: [x, z], radius, prompt, say, use() })`: a place where E does something. `prompt` shows when near, `say` is shown on E.
- `ctx.each((dt, t) => {})` runs every time step. `ctx.say(text)` puts a line on screen. `ctx.fx` has `steam(p, n)` and `drops(p, n)`. `ctx.group` and `ctx.world.add({ x0, ..., name })` take raw three.js objects and boxes.

An action's `run(ctx)` gets this same object, so keep what it needs on `ctx` or in a closure. Its key is shown on screen; avoid the keys already listed there.

## Rules that keep a comparison fair

- Sizes come from `M`. Layout numbers of your own go in one `CFG` at the top of the test.
- Collision is boxes. A look only fills its box roughly, so keep a route's edges on box faces.
- A variant changes one thing. Seeds, room, start and look stay the same unless they are the question.

## Running it headless

```
node tools/shot.mjs "05-ab/index.html?try=<id>&variant=A&auto=1&view=wide&hud=0" \
  --eval "await __flesh.ready; __flesh.step(1)" --out /tmp/a-wide.png --eval "return __flesh.state()"
```

With `auto=1` time moves only when you call a hook, and only `step()` draws a frame, so call it before a screenshot. Other URL words: `test`, `look=<id>` (every variant in that look), `room=<kind>` (a bare room).

| Hook | Does |
|---|---|
| `tests()`, `set(test, variant)`, `view(name)` | list, switch, jump to a named view |
| `step(seconds)` | advance in 1/60 steps, then draw one frame |
| `teleport(x, z, yaw)`, `look(yaw, pitch)`, `move(dx, dz, seconds)` | place, turn the camera, walk (returns where it ended and whether it squeezed) |
| `fire()`, `cut()`, `interact()`, `act(key)` | act on what the figure faces; use a spot; run one of your actions |
| `key(name)` | a harness command: `'roles'`, `'layers'`, `'grid'`, `'pick'`, `'variant 1'`, `'reset'` |
| `state()` | figure, camera (`inside` must be null), every gap with width and state, largest piece, part counts |
| `measure()` | door, room and ceiling sizes read back from the built boxes |

Before you report: no console errors on any variant, the route is blocked before fire and open after, and you have looked at `wide` and `fold` for each variant.
