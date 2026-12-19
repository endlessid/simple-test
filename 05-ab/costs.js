// Production cards: what each variant would cost to build at full quality, and whether it is
// worth it. One card per variant, shown in the demo beside that variant.
// The production reviewer fills this file. Keep every field under 25 words, written for a designer.
//
//   build    what has to be made
//   size     S, M, L or XL, and what drives it
//   risk     what could go wrong or slip
//   verdict  KEEP, CHANGE (to what) or CUT, with one line of reason
//
// Sizes are estimates, on the scale in notes/production-review.md. Each verdict is judged against
// the other variants of the same test, not against the whole project.
export default {
  // Lumps or pieces
  scale: {
    A: {
      build: "Three one-off sculpts for this room alone, each 2.5 m or more, each with its own large texture set.",
      size: "L: nothing is reused. Every other room and the cellar need new lumps of their own.",
      risk: "Moving the seam a metre means re-sculpting. A big shape is recognised if used twice, and it buries the posts that mark seams.",
      verdict: "CHANGE: the stronger single form, but the costlier one. Keep one such piece per place at most; build the rest from pieces.",
    },
    B: {
      build: "One kit of six to ten pieces, 0.5 to 1.5 m, sharing one skin. Dozens are placed per room, saved as ready-made clusters.",
      size: "M: sculpted once, then reused in every room and re-arranged in minutes.",
      risk: "Rows of same-sized pieces read as stacked sacks, and wet skin shows every join. Needs mixed sizes, deep overlaps, threads over the joins.",
      verdict: "KEEP: one size cheaper, and the layout stays editable. Spend part of the saving on hiding joins.",
    },
  },

  // Five kinds of part, or three
  kit: {
    A: {
      build: "Twelve meshes: six lumps, threads, cords, bulbs, raised scars, and a two-lipped fold with a skeleton and blended poses in three versions.",
      size: "L: the bending lips drive it. Threads, cords, bulbs and scars together are under a tenth of the work.",
      risk: "Lips that bend may look coarser than the sculpted lumps beside them and cost frame time while moving. Three rigged versions triple the upkeep.",
      verdict: "CHANGE: best look. Rig the standing fold only and swap the other two. Its threads, cords and raised scars are cheap: keep them.",
    },
    B: {
      build: "Four meshes: three lumps and one strand. No fold art: code resizes a plain stack. The skin alone shows burns, scars and bulbs.",
      size: "M, low end: fewest sculpts, but the skin material takes on three extra jobs and every lump keeps its own state.",
      risk: "A resized lump keeps its shape: a prop shrinking, not flesh shrivelling. One shape per size repeats. Flat scars vanish from the side.",
      verdict: "CHANGE: cheapest, but weakest at the seam, where players look hardest. Use its resizing stack for minor seams only; add raised scars.",
    },
    C: {
      build: "About ten rigid meshes: three lumps, a lip block sculpted fat, shrivelled and fused, a notched one, ridge strips. No skeleton, no strands.",
      size: "M: each fold state is one more sculpted block. Nothing to animate, and lighting stays correct.",
      risk: "It shuts in one step: no gradual warning, and each jump needs something to hide it. The standing fold is one block used twice.",
      verdict: "KEEP: cheapest fold that still has its own shape. Put threads and cords back and add one in-between block; both are small.",
    },
  },

  // What it is made of
  look: {
    A: {
      build: "About six smooth lobe sculpts and one dark, wet, layered skin with veins and pale fuzz. The material does most of the work.",
      size: "M: few, simple shapes. Dark flesh is read by its wet highlights, the cheap part of skin shading.",
      risk: "Even gloss on dark red reads as painted plastic. Needs patchy wetness and a light nearby, or it is a black shape.",
      verdict: "KEEP: the cheapest to do well. Smooth lobes repeat least, and pale scars and burns stand out on dark skin.",
    },
    B: {
      build: "Eight to ten sculpts, because heavy folds are remembered. A pale skin that light must glow through, with sweat beading on it.",
      size: "L: light glowing through pale skin is the costliest shading of the three, and here it fills the screen.",
      risk: "Without that glow it is dough or candle wax. Pale skin shows every join and lighting flaw, and pale scars disappear on it.",
      verdict: "CHANGE: choose it for the look, not the price. Scars and burns would need a dark colour; test the frame cost first.",
    },
    C: {
      build: "Ten or more clusters of thin plates: ringed tops, pale rims, pored undersides. A drier skin: cheaper to shade, but no longer wet meat.",
      size: "L: sculpt count. Thin plates packed close are slow to make and heavy to draw, layer behind layer.",
      risk: "Rings and rims are a pattern, so repeats show soonest. Hard plates cannot swell shut like a sponge; pale rims hide pale scars.",
      verdict: "CHANGE: use as trim on old growth over a lobe body. As the whole mass it needs most sculpting and looks least like flesh.",
    },
  },

  // Keyhole, web or burrow
  gap: {
    A: {
      build: "A third fold sculpt in four closing steps, slit and hole narrowing together, plus a conversation staged through a 12 cm slit.",
      size: "M as four swapped shapes; L if the lips are rigged or story cameras must work through the slit.",
      risk: "The boy and the knot are built to close-up quality and seen as a sliver. A fold that fire cannot open needs explaining.",
      verdict: "CHANGE: swapped shapes only, never rigged. The costliest of the three; worth it only to show a fold scarring shut for good.",
    },
    B: {
      build: "The existing cord piece strung across the arch, new rooted ends where cords grip stone, and one more rope shown at each step.",
      size: "S: no new sculpt beyond the rope ends. M if cut cords must visibly regrow.",
      risk: "Wrist-thick ropes look cuttable: players will try the blade. Taut, even cords read as hose or bars. The boy's animation is in full view.",
      verdict: "KEEP: shows the boy best for little new art, and the countdown can be counted. Gives up mass and the link to folds.",
    },
    C: {
      build: "Nothing new: the usual pieces plug the arch, one small piece is left out, and another grows into the hole in steps.",
      size: "S: placement and one resized piece. Also saves the boy's close-up animation, since he is never seen.",
      risk: "The story's key spot looks like any other wall. Only his light and voice mark it, so the light patch must never fail.",
      verdict: "KEEP: the cheapest version that still blocks and counts down. It gives up the boy's face, which is your call, not a budget one.",
    },
  },

  // Props or marks
  markers: {
    A: {
      build: "Nothing extra. The chalk ring, stakes, lifted boards and pitchfork are ordinary set dressing that both versions need.",
      size: "S: no added work. Lighting and placement have to do all the pointing.",
      risk: "This sketch room is nearly empty. Fully dressed and dimly lit, four clues compete with dozens of props and can go unseen.",
      verdict: "KEEP as the base: it is free. Do not trust this result until it is repeated in a dressed, properly lit room.",
    },
    B: {
      build: "Two small overlays on the shared skin, placed four times: a pale edge, and a wet patch with a drip and its sound.",
      size: "S: two overlays and a drip effect already on the effects list. The cost is in tuning, not in making.",
      risk: "Both signals are already taken: pale means scar, and the whole growth weeps when agitated. Subtle marks vanish, loud ones look gamey.",
      verdict: "CHANGE: keep the drip, because its sound leads you to the spot. Replace the pale edge, which reads as an old scar.",
    },
  },
};
