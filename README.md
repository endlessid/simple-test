# The Flesh

Retro first-person prototype: an abandoned medieval cheese cellar that something is growing in.
Find the boy. The flesh blocks the way; fire and blade make it give.

## Releases

Each release is kept in its own folder and stays playable as it was; `index.html` at the root lists them.

- `03-traversal/` — traversal course: one tunnel, six stations. Fire makes the flesh shrink back for a few seconds (recoil, shrink, shrivel, tighten, swell); the player squeezes, crouches, climbs or jumps past before it closes. Blades only thicken it.
- `02-gym/` — reaction gym: eight gates, eight flesh techniques, no regrowth.
- `01-cellar/` — first level: five rooms and a hallway, find the boy, flesh regrows.

A new iteration that differs a lot gets a new numbered folder; small fixes go into the current one.

## Run

Any static server from the repo root, e.g. `python3 -m http.server`, then open `http://localhost:8000`.

WASD move · mouse look · left click / Space sword · right click / F fireball · T torch

## The gym

Eight gates off one hall, each blocked by flesh built a different way. Nothing regrows; R resets, L turns the lights on.
Walk up to a gate to read how it works, what the HD build would be and what to watch for.

| Gate | State it keeps | Hit response |
|---|---|---|
| 1 Valve | one float | every hit adds to "open" |
| 2 Tendrils | cut height per strand | severed strands retract up and down |
| 3 / 4 Lobes | alive/dead per chunk | dead chunks shrink back to the wall |
| 5 / 6 / 7 Mask (thin, wall, deep) | small painted texture | shader opens where painted |
| 8 Blob | list of carve spheres | mound is dug down hit by hit |

Every gate answers the same three calls — `solid(x, y, z)`, `cut(point, slash, rayDir)`, `burn(point)` — and the
sword, the fireball and the player's body all go through `solid`, so collision always matches the picture.

All tunables are in `CFG` at the top of each release's `main.js`.
