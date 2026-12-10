# The Flesh

Retro first-person prototype: an abandoned medieval cheese cellar that something is growing in.
Find the boy. The flesh blocks the way; fire and blade make it give.

## Run

Any static server from the repo root, e.g. `python3 -m http.server`, then open `http://localhost:8000`.

WASD move · mouse look · left click / Space sword · right click / F fireball · T torch

## How the flesh reaction works

Each blocker owns one small scalar field (24×24): `g` flesh amount, `c` char, `h` heat.

- **Weapons only stamp the field.** Fire: wide soft stamp, adds heat and char. Blade: narrow line, no char.
- **The field simulates itself.** Heat keeps eating and spreads; cells regrow only from neighbouring
  living flesh (walls and ceiling count, the floor does not), and char blocks regrowth until it fades.
- **Everything else reads the field.** The shader discards and displaces by `g` (five shells, the outer
  ones opening wider, give the hole depth); collision asks "is the field open at my position".

So: a cut is free but heals in seconds, a burn costs mana but stays open. `vigour` per blocker makes
flesh thicker and faster-healing (the last door cannot be cut, only burned).

All tunables are in `CFG` / `VIGOUR` at the top of `src/main.js`; the level is the `MAP` text grid.
