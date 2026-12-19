# Looks

A look is one idea of what the growth is made of: its shapes and its surface.

The kit (`../kit.js`) decides where pieces go, how they collide and how they behave. A look decides only what a piece looks like. Swapping the look must change nothing else, so that looks can be compared fairly in the same room.

Each look is one ES module in this folder with the exports below. All sizes are metres.

```js
export const id = 'liver';            // the file name without .js
export const title = 'Liver lobes';   // shown on screen
export const describe = '...';        // one plain line: what it is like

// A piece of the body that fills the box w (x) by h (y) by d (z).
// Origin: the centre of the base. `rest` is what it leans on:
//   'floor'    sits on y = 0
//   'wall'     sits on y = 0 with a flat back against z = -d / 2
//   'ceiling'  hangs down from y = h
// The same seed gives the same piece. Different seeds give visibly different
// pieces of the same stuff. It must stay inside the box (a few centimetres of
// overhang is fine), because collision uses the box.
export function makeMass({ w, h, d, seed = 1, rest = 'floor' }) { return object3D; }

// One lip of a fold. It is rooted on the plane x = 0 (a post or a door frame is
// behind it), spans y from 0 to h and z from -d / 2 to d / 2, and bulges toward +x.
// The returned object has two methods that the kit drives:
//   set(bulge, dry)  bulge: how far it reaches toward +x, in metres
//                    dry: 0 wet and full .. 1 shrivelled by fire (paler, wrinkled, thinner)
//   scar(n)          n cuts have healed into it: each adds a pale raised ridge and a little bulk
export function makeLip({ h, d, seed = 1 }) { return object3D; }

// Surface details in this look's style. Optional: export only what the look has.
export function makeScar({ length, seed = 1 }) {}       // a pale ridge along +x, lying on a surface that faces +y
export function makeThreads({ w, h, seed = 1 }) {}      // pale root-like lines over a w by h patch in the x-y plane, facing +z
export function makeCord({ points, radius = 0.04 }) {}  // a rope of the stuff through the given points ([x, y, z] each)
export function makeBulb({ r, seed = 1 }) {}            // a pale, tight, glossy swelling, origin at its centre

// One mood value for everything this look has made: 0 calm .. 1 agitated.
export function setAgitation(k) {}
// Called once a frame with the time step and the running time, for breathing and glisten.
export function update(dt, t) {}
```

## Rules

- three.js only, imported from `../../vendor/three.module.js`. No texture files: make textures in code.
- Keep it light. A room may hold sixty mass pieces. Share geometry and materials between pieces where you can.
- Use standard lit materials so a look works with the room's lights and shadows. A look must not bring its own lights.
- No text, labels or collision inside a look.
