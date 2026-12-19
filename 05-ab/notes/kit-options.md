# Kit options for the growth (round 05)

Metres, from the final `05-ab/metrics.js`; each size names its proportion so it can be rescaled. The 04 sheet states no sizes, so its figures are estimates read off the sketches against the door or the adult drawn beside them.

## 1. Audit of the 04 kit

| Part | Role | Used where | Meshes | Size in 04 → allowed |
|---|---|---|---|---|
| Lobe | terrain | granary, yard, cellar | 6 to 8 | each granary mass is one shape 3.2 to 4.1 across → 1.5 |
| Fold | function | post, cellar hurdles, boy's chamber, escape | 3 on one rig | 1.1 × 2.5 in its own sketch: fine. Three adults tall in the cellar sketch → ceiling 2.8 |
| Threads, cords | dressing | soil, walls, into the knot | 0 (decals, splines) | none given; cords about 0.1 thick: fine |
| Bulb, knot | dressing | soil; boy's chamber | 2 | knot bigger than the boy → 0.6, under half his height |
| Scar | record | old cuts, sealed folds, knot | 1 | one ridge 2.5 long on a sealed fold → lengths of 1.0 |

Only the fold was drawn near human size; the masses are two to three times over the cap. The scar is never off another part, the knot never without cords, the fold never without a lobe beside it: those are the candidates to merge.

## 2. Layering rules

Order onto a room: architecture, strands, lumps, the fold, the record. Each rule can be checked on a screenshot.

1. **Thin before thick** (strands): threads reach furthest, then cords, small lumps, stacks. Shows where it is heading.
2. **Height says what you can do** (lumps): 1.2 or less can be climbed; over 2.7 and sheer is a barrier; nothing between.
3. **One slit of light per barrier, at visible timber or stone** (fold): no other gap shows light. Shows where to act.
4. **Pale means something happened** (record): a scar, a burn or age, never decoration. A scar across a slit means it is dead.
5. **No lump bigger than the character**: below eye height (1.58), at most 1.5 across, countable. Only a fold is taller.

## 3. Kits to compare

**Held equal, not parts:** room, skin, agitation value, steam, fold timing, gap widths: 0.12 at rest (`gap.see`), nowhere over 0.30 (`gap.adultBlocked`); 0.7 freshly burnt (the character's width); 0.45 narrowest passable (`gap.squeeze`); 0 sealed. Standing fold 2.0 clear (`prop.max`, 0.3 over the head); low fold 1.0 (below crouch: crawled); child's hole 0.45 × 0.45 (`gap.childCrawl`).

**Lumps, same in every kit** (K5m two shapes per size, the others one): flat underneath, near-vertical sides, rounded top.

| Lump | Across × high | Proportion | The character can |
|---|---|---|---|
| S | 0.5 × 0.4 | shin-high (`prop.grid` across, `step` high) | walk over it |
| M | 1.0 × 0.8 | thigh-high (twice S) | vault it |
| L | 1.5 × 1.2 | chest-high (`prop.typicalMax` across, `mantle` high) | climb onto it, see over it |
| Stack | 1.5 × 2.8 | L, L, M, each sunk 0.2; sheer; leaves 0.4 under the ceiling, less than a prone crawl | not get over it |

| | K5m, the 04 kit resized: lump, fold, threads and cords, bulb, scar | K3-a, fewest unique assets: lump, strand, skin | K3-b, fewest moving parts: lump, lip, ridge |
|---|---|---|---|
| Function | **Fold**: rigged pair of lips in a frame 1.3 (`door.width`) × 2.0 × 0.8 deep; each lip 0.6 wide, half that burnt; poses blend. The one piece over the ordinary cap, because the character walks through it upright. Low version 1.0 high; keyhole version keeps 0.12, child's hole at its foot | No part: an ordinary **stack** 0.12 from a bare post or jamb. Burnt, its lumps shrink to two thirds of their width and pale, then swell back smoothly. Low fold: one M lump. Keyhole: the child's hole is left at the foot; an S lump there swells shut in three steps | **Lip**: rigid block 1.2 wide × 1.0 high × 0.8 deep, one smooth edge toward bare timber or stone. Swapped behind steam: fat (0.12 gap), shrivelled (half width, pale), fused. Two stacked: standing fold; one: low fold; notched lower block: keyhole |
| Record | **Scar**: pale ridge 0.08 wide, 0.04 proud, 0.5 or 1.0 long | **Skin**, a part here: it carries the record. Per-lump states: resting, burnt, scar (a flat pale band 0.08 wide) | **Ridge**: rigid pale strip 0.1 wide, 0.05 proud, 0.5 or 1.0 long, switched on where harm was done |
| Dressing | **Threads**: flat, 0.02 wide, fans to 1.5. **Cords**: 0.1 thick (a wrist), runs to 1.5. **Bulb**: pale ball 0.25; knot 0.6 at the boy's chest (1.0) | **Strand**: one tube, 0.02 or 0.1 thick, lengths to 1.5. Bulbs and the knot are pale S lumps | No part: S lumps 0.75 apart stand in for cords; the knot is an S lump ringed with ridges |
| Merged or cut | nothing | fold, bulb, knot into the lump; scar into the skin | bulb, knot into the lump; strands, rig, blended poses, skin states cut |
| Meshes; movers | 12; one rig | 4; the fold's stack shrinks, skin states change per lump | about 10; nothing bends or scales |

**The two thoughts.** Bulb and scar as surface states: used for both in K3-a; in K3-b for the bulb only, to show whether a scar with no relief still reads. The fold as ordinary lobes with a behaviour: used in K3-a, as one stack against the bare post and not a pair, because without a fold shape the bare timber must mark the seam; rejected in K3-b, where function keeps its own shape.

## 4. Coverage

| Situation | K5m | K3-a | K3-b |
|---|---|---|---|
| First visit: chest-high mound (1 L, 5 M, 6 S), 2.5 across | threads, bulbs, ridged cuts. Gap: pressing it in (lobes are static) | gap: cuts lie flat. Pressing works: lumps shrink | ridged cuts. Gap: no threads under the boards; no pressing |
| Granary, grown | tall two-lipped fold by the post | gap: the fold has no shape; only light and timber mark it | smooth rigid lip on the bare post |
| Fold poses | all four, blended | all four; sealed is a flat band | fat, shrivelled, fused. Gap: soaking back is heard, not seen |
| Cellar: standing, low, two with a pocket | low needs its own version; pocket timed by watching the fold behind | all from ordinary lumps; pocket timed the same way | one block does both. Gap: it snaps shut, so the pocket is timed by ear |
| Boy's chamber | keyhole version; knot on cords | gap: knot is a pale lump | gap: no cords lead to the knot |
| Narrowing clock | hole closes in steps; ridges gather on the knot | foot lump swells in steps; knot gains flat bands | one notched mesh per step; one ridge per hack, countable |
| Escape | each opens less; entry fold scars | same; sealed is a flat band | gap: "opens less each time" needs a mesh per step |

## 5. Granary layouts

Origin at the floor centre; entrance at −z; posts at (±1.5, 0). Entries read part; x; z; footprint; height. Same mass in every kit. Plug any joint that shows light with an S lump. Round edges in plan, so the slit shows light from the entrance door. The post is 0.25 thick in a wall 1.5 thick: keep its front face in view.

- *Divided* (about 27 pieces). Stack; x = −3.0, −1.75, −0.5, 2.375, 3.0; z = 0; 1.5; 0 to 2.8. The 2.375 stack touches only the east face of the east post (west face x = 1.375). S lump; x = −3.0, −2.0, −1.0, 2.5, 3.25; z = ±1.0; 0.5; 0 to 0.4.
- *Nearly full* (about 45 pieces, two thirds of the floor). Keep the stacks at (−0.5, 0) and (2.375, 0); add stacks at (−2.0, ±3.75), (−1.0, ±2.25), (−1.0, ±1.0), (2.5, ±3.75), (2.5, ±2.5), (2.5, ±1.25). They line a pocket 3.0 × 1.5 inside each door (x −1.25 to 1.75) and a lane 2.0 wide (x −0.25 to 1.75; `corridor.min` on the grid) from pocket to fold. An unseen dark blocker 2.6 high fills the rest.

| Kit | The fold: part; x; z; footprint; height | Dressing and record (divided as listed; nearly full, along the lane) |
|---|---|---|
| K5m | fold; x 0.075 to 1.375, slit at 0.725; z ±0.4; 1.3 × 0.8; 0 to 2.0. Brow above the slit: M lumps at x = 0.5, 1.25; z = 0; 1.0; 2.0 to 2.8 | thread fans on the floor, z −1.0 to −2.5, at x = −2.5, −1.0, 2.5. Cords (−1.75, −0.75) to (−1.25, −2.0) and (2.25, −0.75) to (1.75, −2.0), bulb at each end. Two 0.5 ridges on the −1.75 stack's front, 0.9 and 1.4 up |
| K3-a | one more stack; x = 0.5; z = 0; 1.5; 0 to 2.8. Slit against the post, full height; the squeeze is 1.5 long, not 0.8. Burnt, its east edge pulls back from x = 1.25 to 0.675 | same threads and cords; a pale S lump at each cord end; the two scars as flat bands |
| K3-b | two lip blocks; x = 0.65; z ±0.4; 1.2 × 0.8; 0 to 1.0 and 1.0 to 2.0. Slit against the post. Brow as K5m | no strands; S lumps at (−1.5, −1.5), (−1.25, −2.25), (2.0, −1.5), (1.75, −2.25); ridges as K5m |

## 6. Open points for the designer

1. **How big is the biggest piece?** Same wall, same kit. A: chest-high pieces 1.5 across (27 pieces). B: nothing above thigh-high and 1.0 across (about 40).
2. **Slit against bare timber, or between two lips?** The three-part kits pinch on the bare post; K5m keeps two lips beside it. Build K5m both ways, so the part count and the seam can be judged apart.
3. **Does the knot need its own shape?** A: a smooth pale organ fed by cords. B: a plain pale lump. C: a lump ringed with raised scars. Needs the boy's chamber: the granary cannot show it.
