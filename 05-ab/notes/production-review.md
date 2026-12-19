# Production review: the 04 concept sheet

Cheaper routes below are options for the designer, not decisions.

**Assumptions.** Current consoles and PC, 60 fps indoors. Unreal Engine 5 with dense sculpted geometry (Nanite), real-time bounce light (Lumen) and cached shadows (Virtual Shadow Maps). Engine facts are from the 5.9 documentation ([released 10 December 2026](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274)); teams on older versions must re-check. Sizes are estimates: **S** one prop, **M** a small kit, **L** weeks across disciplines, **XL** a new system.

**In short.** Sound direction, mostly cheap. **Biggest cost driver:** the fold. **First cut:** the press-and-sink beat. The sheet draws its lobes about 3 m across (scaled from the post spacing), twice the 1.5 m cap in `metrics.js`. Its "no runtime deformation" line is broken three times by its own notes: breathing, the flinch, the press.

Ranked by value for cost, best first.

| Part | Must be built | Size | Look risk | Cost risk | Verdict |
|---|---|---|---|---|---|
| Skin material | One layered wet-flesh material, five states plus cut face | M | Flat cut face may read unfinished | Wet skin filling the screen | **KEEP.** Fund first |
| Agitation dial | One global number for material, effects, sound | S | Low | Low | **KEEP** |
| Threads, cords | Decal sheet; a few cord pieces, spline runs | S | Even-width cords read as hose | Low | **KEEP** |
| Scars | Small ridge meshes shown by state; a cut-and-close decal | S | Flat decals cannot stand proud | L if scars land anywhere and are saved | **CHANGE:** authored spots only |
| Lobes | Sheet: 6–8 lumps about 3 m. Option: 8–10 pieces of 0.5–1.5 m | M (L as one-offs) | Stacked wet pieces show joins | One-offs lock the layout | **CHANGE:** prop-sized kit, one hero piece per place at most |
| Steam, drips, sound | Steam burst, drip, sear mark; sound (missing from the sheet) | M | Steam must hide the swap, not the result | Thick steam close to the camera | **KEEP.** Add sound |
| The fold | Three sculpts, 5–7 states each; logic, collision, saved state; the character's squeeze and crawl | L (XL without those moves) | Five plugs in 18 m: a row of doors | Largest; needs animation, gameplay, camera teams | **CHANGE:** see 3 |
| Bulbs, knot | Small bulbs; a knot that throbs, weeps, scars in steps | S + M | Knot seen only through a 12 cm slit | L if story cameras go inside | **KEEP.** Settle the camera rule |
| Swapped arrangements | Each room state dressed, collided, tested | M per state | Low if swapped unseen | Doubles on a full redress | **CHANGE:** grown = first visit plus additions |
| Breathing, flinch | Not on the sheet's list; as written, every surface moves | M + frame time | Looks dead without it (see 4) | Moving vertices redraw shadows every frame | **CHANGE:** shading and sound, few movers |
| Press-and-sink beat | Hand animation and a dent in the "static" body, for one remark | M | Low | Bespoke, used once | **CUT** first, or A/B it |

**1. Five parts or three.** The fold is a little under half the bill; material, lobes and room dressing about a third; effects, sound and the dial a tenth. Threads, small bulbs and scars together are under a tenth: merging them saves a week or two in roughly forty. Three against five is a readability choice, not a budget one. Money follows fold shapes, fold states, room arrangements and moving vertices.

**2. Piece size.** Room-sized lobes give the best unbroken form, but each is a one-off: moving a seam a metre means re-sculpting, a 3 m lump will not fit the 2.6 m cellar, and a big silhouette is recognised the second time. Prop-sized pieces re-arrange in minutes, reuse everywhere and repeat less visibly, half-buried. They cost dozens of placements per room ([saved clusters](https://dev.epicgames.com/documentation/en-us/unreal-engine/level-instancing-in-unreal-engine) help) and they show joins: wet skin breaks its highlight along every crease, where rock would hide it. The kit needs join-hiders (fuzz, threads, a draped piece) and deep overlaps, since the engine [draws both of two skins lying close together](https://dev.epicgames.com/documentation/en-us/unreal-engine/working-with-naniteenabled-content). Sharpness is equal on the shared material; with unique textures a 3 m lobe's 4K set (about 800 px/m) is blurrier than a 2K set on a 1.2 m piece (about 1,000).

**3. The fold.** One behaviour, not one asset: three sculpts, each with gap, burnt, two or three swollen steps and scarred shut; the keyhole adds a hole that narrows separately. Cheapest routes:

- **Swap static shapes behind the steam.** No animation; shadows and bounce light stay correct. Gives up the smooth soak-back: closing reads as steps, which the sheet already describes.
- **Vertex offsets baked into the material.** Smooth, stays dense geometry. Gives up correct bounce light; needs a bake step.
- **Bones only, wrinkles in the shading.** Familiar, works in cutscenes. Gives up a convincing shrivel, with the same lighting gap.

Earlier builds assumed blend shapes: the best shrivel, but such a fold [has to give up dense geometry](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine) and sits low-poly among sculpts. On the escape, "opens for less time" is free; "opens less wide" needs more shapes and a narrower squeeze.

**4. Static body, swapped growth.** Swapping is cheap while small: each arrangement on its own switchable [layer](https://dev.epicgames.com/documentation/unreal-engine/world-partition-data-layers-in-unreal-engine), swapped out of sight. One that carries a whole environment is as heavy as a level load. The save is tiny if everything is a step: one arrangement number, a fatness step and a scarred flag per fold, one bit per scar. A wet mass that never moves does read as wax at HD. Vertex motion is the expensive cure: anything that deforms [pays for fresh shadows every frame](https://dev.epicgames.com/documentation/en-us/unreal-engine/virtual-shadow-maps-in-unreal-engine), and the cheaper lighting mode [does not see the movement](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine). Cheapest life, in order: sound; a slow colour and wetness pulse in the shading; the player's firelight on wet skin; drips; then real movement on a few small pieces.

**5. Scars and the dial.** The dial is cheap: [one stored value reaches every material that reads it](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-material-parameter-collections-in-unreal-engine). In practice it is three numbers (level, breath phase, last-hit pulse), still cheap. Scars are cheap while authored and counted. Scars wherever the player slashes, kept in the save, are an L with no ceiling; give free slashes a cut that closes and fades.

**6. Half the budget.** Goes first, in order: the press beat; vertex breathing; saved scars anywhere; the low fold as its own sculpt; smooth animation on any fold but the standing one; a full second redress of the granary; "opens less wide". Must stay: the skin material at full quality; one standing fold with steam and sound; the keyhole as stepped swaps; a six-piece lobe kit; thread decals; the dial in shading and sound.

## Top five

1. Fund the skin material first: every piece inherits it.
2. Ask now whether the host game already has squeeze-through and crawl. Without them the fold is an XL.
3. One standard opening (the door in `metrics.js`), so one standing fold fits post, frame and arch.
4. Only fold lips deform. The rest lives in shading, light and sound.
5. Everything that persists is a fixed step. Drive the light wedge from the step, not from a shadow through a moving shape.

## Checklist for every A/B variant

- No piece over the cap; one hero piece per place at most.
- Counted: unique sculpts, fold shapes, things moving their vertices at once.
- Every saved state listed as steps or bits.
- Joins hidden at the gameplay camera; no skin-on-skin stacking.
- Changes not covered by steam or a flinch are smooth.
- Other teams it depends on are named.

**Unverified.** Whether the host game has squeeze, crawl and fire-reactive props. Whether the engine saves the active layer (docs silent; assume the quest system must). Bounce light leaking through a moving fold (inferred, untested). The status of skinned dense geometry on the team's engine version. The sharpness target (assumed 512–1,024 px/m). The frame cost of full-screen wet skin.

## Variants

Ranked by value for cost, best first; sizes cover the whole variant. One card per variant is in `costs.js`. Judged from stills, so nothing here speaks for timing or motion.

**Lumps or pieces**
- B prop scale (M), then A as sketched (L).
- Know first: the big lumps are the stronger single form, even at full quality. B buys reuse and an editable layout; budget its join-hiders.

**Five kinds of part, or three**
- C lump, lip, ridge (M); A five parts (L); B lump, strand, skin (M, low end).
- Know first: the earlier finding holds. Fewer part types saves a week or two; the money is in how the seam opens.
- Rigged lips are the L. A resized stack is nearly free but reads as a prop shrinking. Swapped blocks are cheap but shut in one step.

**What it is made of**
- A liver (M); B pale and waxy (L); C shelves (L).
- Know first: the look sets the frame cost and the scar colour.
- Liver shows pale scars and is read by cheap wet highlights. Pale skin needs light glowing through it, the costliest shading, and hides them. Shelves need the most sculpts and cannot swell shut.

**Keyhole, web or burrow**
- B web (S); C burrow (S); A keyhole (M).
- Know first: you choose how much of the boy is seen. Keyhole: a sliver, for a third sculpt. Web: all of him, but it looks cuttable. Burrow: only his light, for nothing new.
- This revises section 6: the keyhole is no longer a must.

**Props or marks**
- B marked growth with one change (S); A props only (no added cost).
- Know first: cost does not separate them. The empty sketch room flatters A, and B's marks reuse signals already taken: pale means scar, weeping means agitation.

**Overall.** Balanced set: prop scale with two lump shapes per size; the swapped lip with threads, cords and raised scars from A; liver; the web; props plus a drip. Biggest cost driver: the rigged fold. Unverified: the frame cost of pale skin; the cost of a state on every lump; whether the host game already marks clues.
