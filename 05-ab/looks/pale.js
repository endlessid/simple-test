// The Flesh, round 05. Look: pale wax.
//
// Closer to how real taisui finds are described: a pale, waxy, rubbery lump, like a slab of
// fat or a giant slime mould. Off-white through yellowish to pinkish brown, smooth, sweating.
// The shape language is the heavy fold: one continuous skin, slumped, each fold a fat roll
// that hangs over the crease beneath it; at the floor it runs out thin in places.
// three.js comes in through _shared.js, which holds the tools the three looks have in common.
import { TAU, clamp, lerp, smooth, lin, mix3, glsl, rng, noise3, fbmField, splat, stretch, detailTexture, builder,
  fleshUniforms, fleshMaterial, fleshTime, fleshMesh, lipObject, scarMesh, threadsMesh, cordMesh, bulbMesh } from './_shared.js';

export const id = 'pale';
export const title = 'Pale wax';
export const describe = 'A pale, waxy lump like a slab of fat: smooth and sweating, slumped into heavy folds of thick skin, thin and almost see-through at its edges.';

const CFG = {
  overhang: 0.04,          // how far a fold may bulge past its box, metres
  roll: 0.25,              // height of one heavy fold
  bulge: 0.085,            // how far a fold swells out
  depth: 0.06,             // how deep the crease between two folds goes
  droop: 0.55,             // how far a fold hangs down over the crease under it
  fill: 0.9,               // the body under the folds, as a share of the footprint
  around: 32,              // points round a piece
  breathe: [0.002, 0.008], // swell of the skin, calm and agitated, metres
  pace: [0.6, 2.4],        // breathing speed, calm and agitated, radians a second
  tile: [0.7, 0.17],       // size in metres of one repeat of the skin detail: body, sweat
  lip: { wet: 0.30, dry: 0.135, roll: 0.36, scars: 4 },
  scar: { half: 0.026, high: 0.021 },
  colour: { wax: 0xcdb892, cream: 0xe2d6b8, yellow: 0xc49f5e, pink: 0xa8705c, crease: 0x6b3a30, dry: 0xd9d3c3, scar: 0xf1e9df, thread: 0xcdbb84, bulb: 0xe6dcc4 },
};

const COL = Object.fromEntries(Object.entries(CFG.colour).map(([k, v]) => [k, lin(v)]));
const U = fleshUniforms();
let agitation = 0, MATERIAL = null;

// smooth wax: the faintest swell, pinprick pores, and beads of sweat standing proud
function skinTexture() {
  const n = 256, broad = fbmField(n, 4, 3, 0.5, 5), fine = fbmField(n, 40, 2, 0.5, 9), H = new Float32Array(n * n);
  for (let i = 0; i < H.length; i++) H[i] = broad[i] * 0.3 + fine[i] * 0.05;
  splat(H, n, 150, 2.5, 6, 0.5, 13, true);
  splat(H, n, 260, 1, 2.2, -0.1, 17);
  const blot = fbmField(n, 3, 4, 0.55, 21);
  for (let i = 0; i < blot.length; i++) blot[i] = smooth(0.35, 0.75, blot[i]);
  return detailTexture(n, stretch(H), blot);
}

const SURFACE = `
// blotches of pinkish brown under the skin
fAlb *= mix( vec3( 1.0 ), vec3( 0.84, 0.66, 0.58 ), smoothstep( 0.45, 0.95, fD1.a ) * 0.6 );
fAlb *= 0.94 + 0.12 * fD1.b;
// agitated, it flushes pink from the creases outward
fAlb = mix( fAlb, fAlb * vec3( 1.1, 0.7, 0.64 ), uFleshAgit * ( 0.3 + 0.6 * fB.x ) );
// shrivelled by fire: chalky and matt, crazed with fine wrinkles
float fDry = fA.w;
vec4 fWk = texture2D( uFleshTex, vec2( fUv.x * 1.1, fUv.y * 6.0 ) );
fAlb = mix( fAlb, ${glsl(COL.dry)} * ( 0.72 + 0.4 * fWk.b ), fDry * 0.85 );
fGradV = fleshUvGrad( vec2( ( fWk.r * 2.0 - 1.0 ) * 1.1, ( fWk.g * 2.0 - 1.0 ) * 6.0 ), fNv ) * 0.12 * fDry;
// sweat: beads standing on the wet film
float fBead = smoothstep( 0.4, 0.6, fD2.b );
fRough = mix( 0.4, 0.9, fDry );
fCoat = fB.z * ( 1.0 - 0.92 * fDry );
fCoatRough = mix( mix( 0.2, 0.05, fBead ), 0.06, uFleshAgit * 0.7 );
fGrad = fG1 * ( 0.04 + 0.2 * fDry );
fGradC = fG2 * ( 0.16 + 0.1 * uFleshAgit );
fCav = 1.0 - 0.7 * fB.x;
fWrap = 0.5; fSub = vec3( 0.85, 0.36, 0.16 ); fThin = fB.y;
`;

function material() {
  return MATERIAL ??= fleshMaterial({ key: id, uniforms: U, texture: skinTexture(), surface: SURFACE, scale: CFG.tile, roughness: 0.4, coatRoughness: 0.15 });
}

// ------------------------------------------------------------------ folds
// Across one fold, t runs from the crease under it (0) to the crease above it (1).
const rollOut = t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.75);    // how full: nothing in a crease, most at the belly, which sits low
const rollDown = t => Math.sin(Math.PI * t) * (1 - t);                          // how far it hangs: most just above the crease under it
const ROWS = [0, 0.06, 0.16, 0.3, 0.5, 0.75];                                         // where the mesh rows fall across a fold
const tint = (out, yn, tone, cav, thin) => {
  let c = mix3(mix3(COL.wax, COL.cream, out * 0.75), COL.yellow, clamp(yn * 0.4 + 0.3 * tone - 0.1));
  c = mix3(mix3(c, COL.pink, cav * 0.8), COL.crease, cav * cav * 0.5);
  return mix3(c, COL.cream, thin * 0.5);
};

function massGeometry(w, h, d, seed, rest) {
  const R = rng(seed, 1), hx = w / 2, hz = d / 2, m = CFG.overhang, wall = rest === 'wall', hang = rest === 'ceiling';
  const off = [R() * 9, R() * 9, R() * 9], cz = wall ? -hz : 0, rz = wall ? d : hz, nz = R() * 50;
  // the folded band: from just above the floor to three quarters up (hanging: the upper part, under the ceiling)
  const K = Math.max(1, Math.round((hang ? 0.6 : 0.7) * h / CFG.roll)), ya = hang ? 0.4 * h : 0.05, yb = hang ? h : Math.min(0.74 * h + 0.03, h - 0.1), H = (yb - ya) / K;
  // each crease wanders up and down as it goes round, deep in places and nearly gone in others
  const lines = [];
  for (let k = 0; k <= K; k++) lines.push({ m: 1 + Math.floor(R() * 2.99), p: R() * TAU, amp: (hang ? k === K : k === 0) ? 0 : (0.12 + 0.16 * R()) * H, n: R() * 50 });
  const lineY = (k, c, s, th) => { const L = lines[k]; return ya + k * H + L.amp * (Math.sin(th * L.m + L.p) + 0.6 * noise3(L.n + c * 1.3, s * 1.3, 2.2)); };
  const lineDeep = (k, c, s) => CFG.depth * (0.2 + 0.8 * smooth(-0.45, 0.4, noise3(lines[k].n + c * 1.1 + 7, s * 1.1, 5.5)));
  // the body under the folds: slumped wide at the bottom, or hanging like a full bag
  const prof = yn => hang ? Math.pow(Math.max(0, 1 - Math.pow(1 - yn, 3)), 0.45) * (1 - 0.1 * yn) : Math.pow(Math.max(0, 1 - Math.pow(yn, 3.4)), 0.42);
  const rows = [];
  if (hang) for (const q of [1, 0.72, 0.45, 0.2]) rows.push({ dome: q }); else rows.push({ foot: 0 }, { foot: 1 });
  for (let k = 0; k < K; k++) for (const t of ROWS) rows.push({ k, t });
  if (hang) rows.push({ k: K - 1, t: 1 }); else for (const q of [0, 0.3, 0.58, 0.82, 1]) rows.push({ dome: q });
  const nu = wall ? Math.round(CFG.around * 0.62) : rows.length > 24 ? CFG.around - 8 : CFG.around, B = builder();
  B.grid(nu, rows.length - 1, (u, v, V, i, j) => {
    const th = (wall ? Math.PI : TAU) * u, c = Math.cos(th), s = Math.sin(th), row = rows[j];
    const fx = hx * Math.sign(c) * Math.pow(Math.abs(c), 0.72), fz = rz * Math.sign(s) * Math.pow(Math.abs(s), 0.72), Rf = Math.hypot(fx, fz) || 1e-6;
    const lump = 1 + 0.05 * noise3(nz + c * 1.2, 3.1, nz + s * 1.2), body = yn => Rf * prof(clamp(yn)) * CFG.fill * lump;
    let y, r, out = 0.3, thin = 0, cav = 0;
    if (row.foot !== undefined) {
      // the foot: tucked under in places, in others run out thin over the floor like a slime mould
      const a = smooth(0.05, 0.45, noise3(nz + c * 1.7 + 3, s * 1.7, 9.1)), b0 = body(0);
      if (row.foot === 0) { y = 0.004; r = lerp(b0 - 0.03, Rf + 0.6 * m, a) * (1 + 0.035 * a * Math.sin(th * 9 + nz)); thin = a; cav = 0.5 * (1 - a); }
      else { y = lerp(0.02, 0.034, a); r = lerp(b0 - 0.05, Rf - 0.06, a); thin = 0.5 * a; cav = 0.45; }
    } else if (row.dome !== undefined) {
      // the smooth cap: over the top of a resting piece, under the bottom of a hanging one
      const q = row.dome, kq = hang ? 0 : K, yl = lineY(kq, c, s, th), deep = lineDeep(kq, c, s) * (1 - smooth(0, 0.35, q));
      r = (body(yl / h) - deep) * Math.pow(Math.cos(q * Math.PI / 2), 0.7);
      y = hang ? yl - (yl + 0.4 * m) * Math.sin(q * Math.PI / 2) : yl + (h + 0.4 * m - yl) * Math.sin(q * Math.PI / 2);
      out = smooth(0, 0.4, q); cav = 0.7 * deep / CFG.depth;
    } else {
      const y0 = lineY(row.k, c, s, th), y1 = lineY(row.k + 1, c, s, th), t = row.t;
      out = rollOut(t);
      const deep = lerp(lineDeep(row.k, c, s), lineDeep(row.k + 1, c, s), t) * (1 - out);
      const swell = CFG.bulge * (0.5 + 0.7 * (0.5 + 0.5 * noise3(nz + c * 1.4 + row.k * 3.7, s * 1.4, row.k * 1.9))) * out;
      r = Math.min(Rf + m, body((y0 + (y1 - y0) * t) / h) - deep + swell);
      y = y0 + (y1 - y0) * (t - CFG.droop * rollDown(t));
      if (!hang) y = Math.max(y, 0.036);
      cav = clamp(Math.pow(1 - out, 2) * (0.25 + deep / CFG.depth * 1.4));
    }
    V.x = fx / Rf * r; V.z = cz + fz / Rf * r; V.y = y;
    const tone = 0.5 + 0.5 * noise3(V.x * 2.2 + off[0], V.y * 2.2 + off[1], V.z * 2.2 + off[2]), yn = clamp(y / h);
    const col = tint(out, hang ? yn : 1 - yn, tone, cav, thin), k = 0.93 + 0.14 * tone;
    V.r = col[0] * k; V.g = col[1] * k; V.b = col[2] * k;
    V.cav = clamp(cav * 0.85); V.thin = thin; V.wet = 1 - 0.25 * thin; V.breathe = out * smooth(0, 0.12, hang ? h - y : y);
    V.ring = y; V.s = u * (w + d); V.t = y; V.rx = V.x + off[0]; V.ry = V.y + off[1]; V.rz = V.z + off[2];
  }, { wrapU: !wall, pole0: hang, pole1: !hang });
  return B.finish();
}

const MASSES = new Map();
// A piece of the body that fills the box w by h by d. Origin: the centre of the base.
export function makeMass({ w, h, d, seed = 1, rest = 'floor' }) {
  const key = [w, h, d, seed, rest].join('|');
  if (!MASSES.has(key)) MASSES.set(key, massGeometry(w, h, d, seed, rest));
  return fleshMesh(MASSES.get(key), material());
}

// ------------------------------------------------------------------ the lip of a fold
// One thick flap of skin hung on the post, gathered into heavy rolls, the lowest the fattest.
// Wet, the rolls are full and sag at the crest. Dry, they go slack, thin and chalky.
// Rooted on the plane x = 0, spans y from 0 to h and z across d, bulges toward +x.
export function makeLip({ h, d, seed = 1 }) {
  const R = rng(seed, 2), C = CFG.lip, B = builder(), at = [], off = [R() * 9, R() * 9, R() * 9], nz = R() * 40, p1 = R() * TAU;
  const K = Math.max(2, Math.round(h / C.roll)), cap = Math.min(0.16, 0.12 * h), lines = [0], share = [];
  let sum = 0;
  for (let k = 0; k < K; k++) { const q = 1.25 - 0.5 * k / (K - 1) + 0.3 * (R() - 0.5); share.push(q); sum += q; }
  for (let k = 0; k < K; k++) lines.push(lines[k] + share[k] / sum * (h - cap));
  const full = lines.map(() => 0.78 + 0.22 * R()), deepL = lines.map(() => 0.5 + 0.5 * R());
  full[Math.floor(R() * K)] = 1;
  const creaseAt = (k, dry) => lerp(0.72 - 0.24 * deepL[k], 0.8 - 0.1 * deepL[k], dry);
  const rows = [];
  for (let k = 0; k < K; k++) for (const t of ROWS) rows.push({ k, t });
  for (const q of [0, 0.35, 0.7, 1]) rows.push({ dome: q });
  const girth = d + 2 * C.wet, o = {};
  const point = (u, j, dry) => {
    const a = lerp(-0.04, 1.04, u) * Math.PI, sa = Math.sin(a), ca = Math.cos(a), crest = Math.max(0, sa), row = rows[j];
    let y, rel, out, narrow = 1;
    if (row.dome !== undefined) {
      const q = row.dome; y = lerp(lines[K], h, Math.sin(q * Math.PI / 2)); out = 0.5 * (1 - q);
      rel = creaseAt(K, dry) * (Math.pow(Math.cos(q * Math.PI / 2), 0.6) + 0.25 * Math.sin(q * Math.PI)); narrow = lerp(1, 0.55, q);
    } else {
      const t = row.t, y0 = lines[row.k], y1 = lines[row.k + 1], cr = lerp(creaseAt(row.k, dry), creaseAt(row.k + 1, dry), t);
      out = rollOut(t); rel = cr + (lerp(1, 0.94, dry) * full[row.k] - cr) * out;
      y = Math.max(0, y0 + (y1 - y0) * (t - CFG.droop * (0.35 + 0.65 * crest) * rollDown(t) * lerp(1, 0.6, dry)));
    }
    rel *= 1 - 0.16 * dry * (0.5 + 0.5 * noise3(nz + u * 7, y * 16, 4.4));
    o.x = lerp(C.wet, C.dry, dry) * rel * Math.sign(sa) * Math.pow(Math.abs(sa), lerp(0.72, 1.15, dry));
    o.y = y; o.z = -d / 2 * lerp(1, 0.8, dry) * narrow * ca + crest * 0.03 * Math.sin(y * 3.1 + p1);
    o.out = out; o.crest = crest; o.deep = row.dome !== undefined ? 0.3 : (1 - out) * (1 - out) * deepL[row.k];
  };
  const skin = (u, j, V) => {
    point(u, j, 0); at.push(u, j);
    V.x = o.x; V.y = o.y; V.z = o.z;
    const tone = 0.5 + 0.5 * noise3(o.x * 2.2 + off[0], o.y * 2.2 + off[1], o.z * 2.2 + off[2]), root = 1 - o.crest, cav = clamp(o.deep + 0.5 * root * root);
    const col = tint(o.out, 1 - o.y / h, tone, cav, 0), k = 0.93 + 0.14 * tone;
    V.r = col[0] * k; V.g = col[1] * k; V.b = col[2] * k;
    V.cav = clamp(cav * 0.85); V.thin = 0.35 * smooth(0.75, 1, o.crest); V.wet = 1; V.breathe = o.crest * o.out;
    V.ring = o.y; V.s = u * girth; V.t = o.y; V.rx = o.x + off[0]; V.ry = o.y + off[1]; V.rz = o.z + off[2];
  };
  B.grid(12, rows.length - 1, (u, v, V, i, j) => skin(u, j, V), { pole1: true });
  B.grid(1, rows.length - 1, (u, v, V, i, j) => skin(1 - u, j, V), { toward: [-1, 0, 0] });      // a plain back, against whatever it is rooted on
  const geometry = B.finish(), count = geometry.attributes.position.count;
  const wet = Float32Array.from(geometry.attributes.position.array), dry = new Float32Array(count * 3), dryWeight = new Float32Array(count);
  for (let i = 0; i < count; i++) { point(at[i * 2], at[i * 2 + 1], 1); dry[i * 3] = o.x; dry[i * 3 + 1] = o.y; dry[i * 3 + 2] = o.z; dryWeight[i] = 0.8 + 0.2 * o.crest; }
  // cuts: slashes across the crest, at set heights so one never lands on another
  const heights = [0.56, 0.3, 0.74, 0.43], scars = [];
  for (let k = 0; k < C.scars; k++) { const b = heights[k % 4] + (R() - 0.5) * 0.06, tilt = (R() < 0.5 ? -1 : 1) * (0.04 + 0.05 * R()); scars.push({ a0: 0.16 + 0.1 * R(), a1: 0.84 - 0.1 * R(), b0: b - tilt, b1: b + tilt, bend: (R() - 0.5) * 0.05 }); }
  return lipObject({ geometry, material: material(), wet, dry, dryWeight, h, d, scars, scarColour: COL.scar,
    scarSize: { half: CFG.scar.half, high: CFG.scar.high, bulk: 0.012, reach: 0.09 }, ref: C });
}

// ------------------------------------------------------------------ the small parts
// A pale ridge along +x, centred on the origin, lying on a surface that faces +y.
export function makeScar({ length, seed = 1 }) { return scarMesh({ length, seed, material: material(), colour: COL.scar, half: CFG.scar.half * 1.2, high: CFG.scar.high * 1.2 }); }
// Veins like a slime mould's over a patch w wide and h tall in the x-y plane, facing +z: flat, wandering, joining. They start along the bottom edge and climb.
export function makeThreads({ w, h, seed = 1 }) { return threadsMesh({ w, h, seed, material: material(), tip: COL.thread, trunk: mix3(COL.thread, COL.pink, 0.3), thick: 0.014, wander: 1.15, branch: 0.26, flat: 0.5, wet: 0.9 }); }
// A rope of the stuff through the given points ([x, y, z] each): a pale tube pinched into segments, slumped flat.
export function makeCord({ points, radius = 0.04 }) { return cordMesh({ points, radius, material: material(), skin: COL.wax, dark: COL.pink, swell: [0.22, 0.16, 0.08, 0.07], strands: 1, bloom: 0, squash: 0.75 }); }
// A pale, tight, glossy swelling, like a pearl of fat. Origin at its centre.
export function makeBulb({ r, seed = 1 }) { return bulbMesh({ r, seed, material: material(), pale: COL.bulb, base: COL.wax, squash: 0.85, lobes: 3, thin: 0.9 }); }

// One mood value for everything this look has made: 0 calm .. 1 agitated.
export function setAgitation(k) { agitation = clamp(+k || 0); fleshTime(U, 0, agitation, CFG.breathe, CFG.pace); }
// Called once a frame with the time step and the running time, for breathing and glisten.
export function update(dt, t) { fleshTime(U, dt, agitation, CFG.breathe, CFG.pace); }
