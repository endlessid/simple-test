# The Flesh

Prototypes for one obstacle: a growth of living flesh and fungus that has taken over a small medieval farm,
and how fire and blade make it give way. Everything here is a sketch. Each release exists to compare
options before anything is built for real.

## Releases

Each release is kept in its own folder and stays playable as it was; `index.html` at the root lists them.

- `05-ab/` — A/B room: third person, built to sourced interior metrics. Each test asks one question and builds two or three answers in the same room, switchable from where you stand, each with a production cost note. `look-view.html` shows three looks for the growth and works by touch. The round's notes (metrics, kit options, production review, playtest) are in `05-ab/notes/`; `05-ab/BUILDING.md` says how to add a test.
- `04-concept/` — concept sheet: nine sketches that define the growth as a kit of parts.
- `03-traversal/` — traversal course: one tunnel, six stations. Fire makes the flesh shrink back for a few seconds (recoil, shrink, shrivel, tighten, swell); the player squeezes, crouches, climbs or jumps past before it closes. Blades only thicken it.
- `02-gym/` — reaction gym: eight gates, eight flesh techniques, no regrowth.
- `01-cellar/` — first level: five rooms and a hallway, find the boy, flesh regrows.

A new iteration that differs a lot gets a new numbered folder; small fixes go into the current one.

## How a round is run

From round 05 on, a round is run by several agents with separate jobs: a metrics researcher, a kit designer,
builders that each own one test, a playtester and a production reviewer who only ever see the files, and an
orchestrator that briefs them. `CLAUDE.md` is the brief they all read, the roles are in `.claude/agents/`, and
`/ab-round <what to compare>` runs a round in Claude Code. `node tools/shot.mjs <page>` opens any page
headless, prints what it logged and saves screenshots.

## Run

Any static server from the repo root, e.g. `python3 -m http.server`, then open `http://localhost:8000`.

WASD move · mouse look · left click / Space sword · right click / F fireball · T torch (releases 01 to 03; 05 lists its own keys on screen)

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
