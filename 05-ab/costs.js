// Production cards: what each variant would cost to build at full quality, and whether it is
// worth it. One card per variant, shown in the demo beside that variant.
// The production reviewer fills this file. Keep every field under 25 words, written for a designer.
//
//   build    what has to be made
//   size     S, M, L or XL, and what drives it
//   risk     what could go wrong or slip
//   verdict  KEEP, CHANGE (to what) or CUT, with one line of reason
const TODO = { build: 'not reviewed yet', size: 'not reviewed yet', risk: 'not reviewed yet', verdict: 'not reviewed yet' };

export default {
  scale: {
    A: { ...TODO },
    B: { ...TODO },
  },
};
