// Sizes for the 05 A/B room, in metres. This file is the single source of truth:
// nothing else may hard-code the size of a room, a door, a gap or the character.
// Sources, ranges and reasoning for every number: notes/metrics.md.
//
// Tags: [S] a linked source states it
//       [R] rule of thumb: reasoned, no source states it
//       [D] derived by arithmetic from other numbers in this file
export const METRICS = {
  provisional: false,

  // the adult player character
  character: {
    height: 1.70,        // [R] was 1.75. Median real woman is 1.63; 1.75 reads as tall, not average
    radius: 0.35,        // [S] engine default box is 0.6 wide, the third-person template 0.84
    eye: 1.58,           // [R] was 1.6. Height minus 0.12
    crouch: 1.1,         // [R] 0.65 x height; published values run 0.8 to 1.2
    crawl: 0.75,         // [S] was 0.6. Hands and knees. A capsule of radius 0.35 cannot go under 0.70
    squeezeRadius: 0.18, // [S] body depth 0.33 to 0.41, halved
    step: 0.4,           // [R] engine default is 0.45
    mantle: 1.2,         // [S] range 1.0 to 1.45: above 1.45 it is a climb
    climb: 2.0,          // [R] standing reach of a 1.70 m woman is about 2.1
    crawlProne: 0.5,     // added [S] flat on the ground: 0.43 minimum, 0.51 preferred
    jumpHeight: 0.5,     // added [S]
    jumpGap: 2.0,        // added [R] no source found
  },

  // the boy, nine or ten
  child: {
    height: 1.35,        // [S] was 1.25. Median is 1.34 at nine and 1.39 at ten; 1.25 is a seven-year-old
    radius: 0.22,        // [R] sized to pass the crawl hole
    crawl: 0.4,          // [R] was 0.5. Low crawl; must stay under gap.childCrawl
  },

  // third-person follow camera
  camera: {
    distance: 2.8,       // [R] inside the range of engine set-ups, 2.0 to 4.0
    distanceIndoor: 2.2, // [R] LEAST SURE. No shipped-game figure found. Ceilings and room sizes hang on it
    shoulder: 0.45,      // [S] 0.40 to 0.55
    pivot: 1.5,          // [S]
    min: 0.6,            // [R]
    fov: 60,             // [R] vertical degrees, as three.js wants. Equals 91.5 across at 16:9
    probe: 0.12,         // added [S] radius of the camera's collision ball
    fovHorizontal: 91.5, // added [D] from fov at 16:9. If the real camera is nearer 75 across, fov is 47
    clearBehind: 2.32,   // added [D] distanceIndoor + probe. Nearer a wall than this, the camera pulls in
  },

  door: {
    width: 1.3,          // [S] 1.1 to 1.5. The shoulder camera needs 1.14
    height: 2.3,         // [S] 2.2 to 2.5. Clears the camera up to 18 degrees of look-down
    frame: 0.15,         // added [S] each side, outside the clear opening
  },

  corridor: {
    min: 1.8,            // [S] 1.5 to 2.0. A pinch point only
    comfortable: 2.6,    // [S] 2.5 to 4.0; the low end suits a slow scene with no fighting
    faceWall: 3.3,       // added [D] 1 m stand-off + camera.clearBehind: she can face a side wall with no pull-in
  },

  ceiling: {
    min: 2.8,            // [S] 2.7 to 3.0. Look-down is free to 32 degrees
    granary: 3.2,        // [S] 3 to 4. Look-down is free to 46 degrees
    cellar: 2.8,         // [S] 2.4 to 3.0. A true-to-life 2.4 vault allows only 21 degrees
  },

  // openings in the growth
  gap: {
    see: 0.12,             // [R] narrower than a nine-year-old's head
    squeeze: 0.45,         // [R] LEAST SURE. Body data says 0.33 bare minimum, 0.41 in bulky clothes; no game figure found
    crouchUnder: 1.2,      // [S] 1.1 to 1.5
    childCrawl: 0.45,      // [R] was 0.55. Height of a hole the boy passes and the adult cannot
    childCrawlWidth: 0.45, // added [R] an adult needs about 0.6 one way; keep both sides under 0.5
    adultBlocked: 0.30,    // added [D] a gap under this reads as shut to the adult
  },

  // clear floor, inside the walls
  granary: {
    width: 7,            // [D] a real 4 to 6 m granary x 1.5. Not under 6
    depth: 9,            // [D] not under 8
    postSpacing: 3,      // [S] one wall module
    post: 0.25,          // [R]
  },

  cellar: {
    width: 2.6,          // [D] corridor.comfortable. Widen to corridor.faceWall where she must face a side wall
    length: 18,          // [R] six wall modules
  },

  // growth pieces: built on a grid, capped in size; anything from heroFrom up is a one-off
  prop: {
    grid: 0.5,           // [S]
    typicalMax: 1.5,     // [R] the cap for an ordinary piece, longest side
    heroFrom: 3.0,       // [R] LEAST SURE. No published threshold; here a lump outgrows one 2048 texture set
    gridFine: 0.25,      // added [S]
    max: 2.0,            // added [D] hard ceiling for a reusable piece: one 2048 set at 512 px/m
    texelsPerMetre: 512,           // added [S] usual for third-person; practitioner consensus, not a studio spec
    texelsPerMetreCloseUp: 1024,   // added [S] for what the player studies from under 1 m
    textureFor: { 1: 1024, 2: 2048, 4: 4096 }, // added [D] map size for a 1, 2 and 4 m lump at 512 px/m
  },

  // added: wall build-up and the way down to the cellar
  wall: { module: 3.0, thickness: 0.2 },            // [S]
  stairs: { rise: 0.18, going: 0.30, width: 1.3 },  // [S]
};
