// The Flesh, round 05. Look: meat shelves.
//
// Fungus first. Overlapping shelves and brackets, like a beefsteak or bracket fungus made
// of meat. The shape language is the plate: a thick wet fan that grows out of a root, dark
// and banded with growth rings on top, a pale swollen rim, a paler matt face underneath.
// Plates stack in rings, each ring over the gaps of the one below, with shadow between.
// three.js comes in through _shared.js, which holds the tools the three looks have in common.
import { TAU, clamp, lerp, smooth, lin, mix3, glsl, rng, fbmField, splat, stretch, detailTexture, builder,
  fleshUniforms, fleshMaterial, fleshTime, fleshMesh, lipObject, outline, scarMesh, threadsMesh, cordMesh, bulbMesh } from './_shared.js';

export const id = 'shelf';
export const title = 'Meat shelves';
export const describe = 'Fungus first: overlapping shelves of wet meat with growth rings and pale growing rims, stacking outward from whatever they grow on.';

const CFG = {
  overhang: 0.04,          // how far a rim may pass its box, metres
  tier: 0.2,               // height between one ring of shelves and the next
  plate: 0.44,             // usual depth of a shelf, root to rim
  width: 0.8,              // usual width of a shelf along the outline
  thick: 0.14,             // thickness of a shelf at its root
  maxPlates: 19,
  breathe: [0.002, 0.007], // swell of the skin, calm and agitated, metres
  pace: [0.7, 2.6],        // breathing speed, calm and agitated, radians a second
  tile: [0.5, 0.15],       // size in metres of one repeat of the skin detail: body, pores
  lip: { wet: 0.30, dry: 0.135, step: 0.17, scars: 4 },
  scar: { half: 0.025, high: 0.021 },
  colour: { top: 0x8a3524, dark: 0x40161a, band: 0xa85a2e, rim: 0xe0cda2, pore: 0xc9b188, core: 0x4d1b1c, dry: 0xb9a58e, scar: 0xead9c0, thread: 0xd9c8a4, bulb: 0xd8b48e },
};

const COL = Object.fromEntries(Object.entries(CFG.colour).map(([k, v]) => [k, lin(v)]));
const U = fleshUniforms();
let agitation = 0, MATERIAL = null;

// a felted grain, read stretched from root to rim as fibres, and close up as pores
function skinTexture() {
  const n = 256, grain = fbmField(n, 10, 4, 0.55, 3), H = new Float32Array(n * n);
  for (let i = 0; i < H.length; i++) H[i] = grain[i];
  splat(H, n, 420, 1, 2.4, -0.14, 7);
  const blot = fbmField(n, 3, 4, 0.55, 19);
  for (let i = 0; i < blot.length; i++) blot[i] = smooth(0.3, 0.7, blot[i]);
  return detailTexture(n, stretch(H), blot);
}

const SURFACE = `
float fUnder = fB.w;                                   // 1 on the pale face under a shelf
// growth zones: bands that run with the rim, darker toward the root
float fZone = 0.5 + 0.5 * sin( ( fA.x * 30.0 + ( fD1.b - 0.5 ) * 1.8 ) * 6.2832 );
vec3 fTop = fAlb * mix( 0.74, 1.1, smoothstep( 0.15, 0.85, fZone ) ) * mix( vec3( 0.78, 0.66, 0.7 ), vec3( 1.18, 1.02, 0.86 ), fD1.a );
// fibres running from root to rim
vec4 fFib = texture2D( uFleshTex, vec2( fUv.x * 4.5, fUv.y * 0.55 ) );
fTop *= 0.9 + 0.2 * fFib.b;
// the growing rim: pale and thick
float fRim = smoothstep( 0.5, 1.0, fA.y + ( fD2.b - 0.5 ) * 0.3 );
fTop = mix( fTop, ${glsl(COL.rim)} * ( 0.85 + 0.25 * fD2.b ), fRim * 0.88 );
// agitated, the tops flush and weep red
fTop = mix( fTop, fTop * vec3( 1.4, 0.7, 0.62 ) + vec3( 0.02, 0.0, 0.0 ), uFleshAgit * 0.8 );
vec3 fPore = ${glsl(COL.pore)} * ( 0.74 + 0.4 * fD2.b ) * mix( vec3( 1.0 ), vec3( 1.05, 0.8, 0.74 ), uFleshAgit * 0.6 );
fAlb = mix( fTop, fPore, fUnder );
// shrivelled by fire: pale, matt, the fibres standing out
float fDry = fA.w;
fAlb = mix( fAlb, ${glsl(COL.dry)} * ( 0.62 + 0.55 * fFib.b ), fDry * 0.88 );
fGradV = fleshUvGrad( vec2( ( fFib.r * 2.0 - 1.0 ) * 4.5, ( fFib.g * 2.0 - 1.0 ) * 0.55 ), fNv ) * ( 0.035 + 0.1 * fDry ) * ( 1.0 - fUnder );
fRough = mix( mix( 0.42, 0.82, max( fUnder, 0.5 * fRim ) ), 0.92, fDry );
fCoat = fB.z * ( 1.0 - 0.8 * fUnder ) * ( 1.0 - 0.45 * fRim ) * ( 1.0 - 0.93 * fDry );
fCoatRough = mix( 0.12, 0.06, uFleshAgit );
fGrad = fG1 * ( 0.06 + 0.2 * fUnder + 0.15 * fDry ) + fG2 * 0.04;
fGradC = fG2 * 0.05;
fCav = 1.0 - 0.78 * fB.x;
fWrap = 0.3; fSub = vec3( 0.95, 0.2, 0.08 ); fThin = fB.y;
`;

function material() {
  return MATERIAL ??= fleshMaterial({ key: id, uniforms: U, texture: skinTexture(), surface: SURFACE, scale: CFG.tile, roughness: 0.42, coatRoughness: 0.12 });
}

// ------------------------------------------------------------------ shelves
// One shelf: a fan of meat growing out of its root. a runs -1 .. 1 across the fan; t runs round
// its section, 0 at the root on top, 0.5 at the rim, 1 at the root underneath. Thick at the
// root, thinning to a rounded rim; domed on top, flat below; the rim lobed and gently ruffled.
// `dry` (0 .. 1) shrivels it: thinner, smaller, its rim curled up and crimped.
const newShelf = (R, o) => ({ thick: CFG.thick * (0.8 + 0.45 * R()), fan: 1.25 + 0.2 * R(), tilt: (R() - 0.35) * 0.22, droop: 0.06 + 0.1 * R(), wave: 0.05 + 0.07 * R(),
  lobes: 2.5 + 3 * R(), ph: R() * TAU, ruffle: 0.012 + 0.02 * R(), curl: 0.22 + 0.15 * R(), tint: 0.85 + 0.3 * R(), hue: R(), ringOff: R(), ...o });
function shelfPoint(P, a, t, o, dry = 0) {
  const s = 1 - Math.pow(Math.abs(1 - 2 * t), 1.6), top = t <= 0.5 ? 1 : -1, phi = a * P.fan;
  const edge = Math.pow(Math.max(0, 1 - a * a * a * a), 0.25);
  const rim = 1 + s * (P.wave * Math.sin(a * P.lobes + P.ph) + 0.07 * dry * Math.sin(a * 13 + P.ph * 3));
  const rd = P.rd * (0.7 + 0.3 * Math.cos(a * Math.PI / 2)) * rim * (1 - 0.1 * dry), rw = P.rw * rim * (1 - 0.13 * dry);
  const thick = P.thick * (1 - 0.45 * Math.pow(s, 1.3)) * edge * (1 - 0.52 * dry);
  const bow = top > 0 ? 0.3 * thick * Math.sin(Math.PI * Math.min(1, s * 1.15)) : 0;
  const mid = s * rd * P.tilt - s * s * rd * P.droop * (1 - dry) + s * s * (P.ruffle * (1 + 1.6 * dry) * Math.sin(a * P.lobes * 1.7 + P.ph * 2) + dry * P.curl * rd);
  const fo = Math.cos(phi) * s * rd, fs = Math.sin(phi) * s * rw;
  o.x = P.x + P.ox * fo - P.oz * fs; o.z = P.z + P.oz * fo + P.ox * fs;
  o.y = P.y + mid + top * 0.5 * thick * Math.sqrt(Math.max(0, 1 - Math.pow(s, 6))) + bow;
  o.s = s; o.under = top < 0 ? smooth(0.97, 0.8, s) : 0; o.dist = s * rd;
}
// colour and surface values of one point of a shelf
function shelfSkin(P, a, o, V, off) {
  const s = o.s, c = mix3(COL.dark, mix3(COL.top, COL.band, P.hue * 0.7), smooth(0, 0.55, s)), k = P.tint;
  V.r = c[0] * k; V.g = c[1] * k; V.b = c[2] * k;
  V.ring = o.dist + P.ringOff; V.bloom = smooth(0.8, 1, s); V.extra = o.under; V.cav = clamp(0.75 * smooth(0.35, 0.05, s) + 0.2 * o.under);
  V.thin = 0.5 * smooth(0.8, 1, s); V.breathe = s; V.wet = 1; V.s = a * P.fan * s * P.rw; V.t = o.dist;
  V.rx = V.x + off[0]; V.ry = V.y + off[1]; V.rz = V.z + off[2];
}

function massGeometry(w, h, d, seed, rest) {
  const R = rng(seed, 1), hx = w / 2, hz = d / 2, m = CFG.overhang, wall = rest === 'wall', hang = rest === 'ceiling';
  const B = builder(), o = {}, off = [R() * 9, R() * 9, R() * 9], room = wall ? d : Math.min(hx, hz);
  const tiers = Math.max(1, Math.min(Math.round(h / CFG.tier), Math.floor(CFG.maxPlates / 3))), th = h / tiers, per = Math.max(wall ? 1 : 3, Math.min(5, Math.floor(CFG.maxPlates / tiers)));
  const lim = V => {                             // a rim that strays is cut just past the box: in the floor, the wall or the next piece
    V.x = clamp(V.x, -hx - m - 0.02, hx + m + 0.02); V.z = clamp(V.z, -hz - m - (wall ? 0 : 0.02), hz + m + 0.02);
    V.y = clamp(V.y, -m - (hang ? 0.02 : 0), h + m + (hang ? 0 : 0.02));
  };
  // the core the shelves grow from: a wet dark mound (hanging: a cone)
  const core = { ra: hx * (wall ? 0.7 : 0.6), rb: hang ? 0.97 * h : h + 0.4 * m, rc: wall ? d * 0.5 : hz * 0.6, cy: hang ? h : 0, cz: wall ? -hz : 0 };
  B.grid(10, 5, (u, v, V) => {
    const a = u * TAU, ph = v * Math.PI / 2, st = Math.sin(ph), c = Math.cos(a), s = Math.sin(a);
    V.x = core.ra * st * Math.sign(c) * Math.pow(Math.abs(c), 0.75); V.z = core.cz + core.rc * st * Math.sign(s) * Math.pow(Math.abs(s), 0.75);
    V.y = core.cy + (hang ? -1 : 1) * core.rb * Math.pow(Math.cos(ph), hang ? 1.3 : 0.75); lim(V);
    V.r = COL.core[0]; V.g = COL.core[1]; V.b = COL.core[2]; V.ring = V.y * 0.6; V.cav = 0.35; V.breathe = 0.3; V.wet = 1;
    V.rx = V.x + off[0]; V.ry = V.y + off[1]; V.rz = V.z + off[2];
  }, { wrapU: true, pole0: true });
  // rings of shelves, each ring turned to sit over the gaps of the one below
  for (let k = 0; k < tiers; k++) {
    const q = tiers > 1 ? k / (tiers - 1) : 0.5, y = tiers > 1 ? lerp(0.07, h - 0.06, q) : h * 0.5;
    const f = hang ? 0.55 * (1 - q) : 0.12 * q, O = outline(hx * (1 - f), hz * (1 - f * (wall ? 0.4 : 1)), wall);
    const n = clamp(Math.round(O.len / (CFG.width * (0.85 + 0.4 * R()))), wall ? 1 : 3, per), start = wall ? 0 : (k * 0.5 + 0.3 * R()) / n;
    for (let i = 0; i < n; i++) {
      const p = O.at(wall ? (i + 0.5 + 0.3 * (R() - 0.5)) / n : start + (i + 0.25 * (R() - 0.5)) / n);
      const rd = Math.min(CFG.plate * (0.8 + 0.45 * R()), 0.86 * room * (1 - f)), rw = O.len / n * 0.5 * (1.25 + 0.25 * R());
      const P = newShelf(R, { x: p.x - p.ox * (rd - m), z: p.z - p.oz * (rd - m), y: y + (tiers > 1 ? (R() - 0.5) * 0.3 * th : 0), ox: p.ox, oz: p.oz, rd, rw });
      B.grid(8, 5, (u, v, V) => { const a = 2 * u - 1; shelfPoint(P, a, lerp(0.03, 0.97, v), o); V.x = o.x; V.y = o.y; V.z = o.z; lim(V); shelfSkin(P, a, o, V, off); });
    }
  }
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
// A ladder of shelves up the post, like brackets up a trunk. Wet, they are thick and their
// rims nearly meet the other lip. Dry, each one thins, shrinks back and curls.
// Rooted on the plane x = 0, spans y from 0 to h and z across d, bulges toward +x.
export function makeLip({ h, d, seed = 1 }) {
  const R = rng(seed, 2), C = CFG.lip, B = builder(), o = {}, at = [], off = [R() * 9, R() * 9, R() * 9];
  const N = Math.max(3, Math.round(h / C.step)), plates = [], big = Math.floor(R() * N);
  for (let i = 0; i < N; i++) {
    const yaw = (R() - 0.5) * 0.5;
    plates.push(newShelf(R, { x: -0.025, y: clamp(lerp(0.07, h - 0.06, (i + 0.35 * (R() - 0.5)) / (N - 1)), 0.06, h - 0.05), z: (R() - 0.5) * 0.06, ox: Math.cos(yaw), oz: Math.sin(yaw),
      rd: (C.wet + 0.025) * (i === big ? 1 : 0.78 + 0.2 * R()), rw: d / 2 * (0.94 + 0.12 * R()), thick: 0.095 + 0.04 * R(), tilt: (R() - 0.4) * 0.2 }));
  }
  // a crust along the root, so the post does not show between the shelves
  B.grid(3, N, (u, v, V) => {
    const a = u * Math.PI; at.push(-1, 0, 0);
    V.x = 0.035 * Math.sin(a) - 0.012; V.z = -Math.cos(a) * d / 2 * 0.86; V.y = v * h;
    V.r = COL.top[0] * 0.55; V.g = COL.top[1] * 0.55; V.b = COL.top[2] * 0.55; V.ring = V.y * 0.6; V.cav = 0.25; V.breathe = 0.2; V.wet = 1;
    V.rx = V.x + off[0]; V.ry = V.y + off[1]; V.rz = V.z + off[2];
  }, { toward: [1, 0, 0] });
  plates.forEach((P, pi) => B.grid(8, 6, (u, v, V) => {
    const a = 2 * u - 1, t = lerp(0.03, 0.97, v); at.push(pi, a, t);
    shelfPoint(P, a, t, o); V.x = o.x; V.y = Math.max(o.y, 0); V.z = o.z; shelfSkin(P, a, o, V, off);
  }));
  const geometry = B.finish(), count = geometry.attributes.position.count;
  const wet = Float32Array.from(geometry.attributes.position.array), dry = Float32Array.from(wet), dryWeight = new Float32Array(count).fill(0.5);
  for (let i = 0; i < count; i++) {
    if (at[i * 3] < 0) continue;
    shelfPoint(plates[at[i * 3]], at[i * 3 + 1], at[i * 3 + 2], o, 1);
    dry[i * 3] = o.x; dry[i * 3 + 1] = Math.max(o.y, 0); dry[i * 3 + 2] = o.z; dryWeight[i] = 0.75 + 0.25 * o.s;
  }
  // cuts: slashes down across several rims, which heal into one ridge that ties them together
  const heights = [0.56, 0.3, 0.74, 0.43], scars = [];
  for (let k = 0; k < C.scars; k++) { const b = heights[k % 4] + (R() - 0.5) * 0.06, tilt = (R() < 0.5 ? -1 : 1) * (0.07 + 0.05 * R()); scars.push({ a0: 0.2 + 0.1 * R(), a1: 0.8 - 0.1 * R(), b0: b - tilt, b1: b + tilt, bend: (R() - 0.5) * 0.05 }); }
  return lipObject({ geometry, material: material(), wet, dry, dryWeight, h, d, scars, scarColour: COL.scar,
    scarSize: { half: CFG.scar.half, high: CFG.scar.high, bulk: 0.01, reach: 0.08 }, ref: C, spread: 2 });
}

// ------------------------------------------------------------------ the small parts
// A pale ridge along +x, centred on the origin, lying on a surface that faces +y.
export function makeScar({ length, seed = 1 }) { return scarMesh({ length, seed, material: material(), colour: COL.scar }); }
// Straight pale runners with small knots where new shelves would bud, over a patch w wide and h tall in the x-y plane, facing +z. They start along the bottom edge and climb.
export function makeThreads({ w, h, seed = 1 }) { return threadsMesh({ w, h, seed, material: material(), tip: COL.thread, trunk: mix3(COL.thread, COL.top, 0.4), thick: 0.01, wander: 0.45, branch: 0.12, knots: 0.14, flat: 0.9 }); }
// A rope of the stuff through the given points ([x, y, z] each): a banded stalk with a pale ridge along its top.
export function makeCord({ points, radius = 0.04 }) { return cordMesh({ points, radius, material: material(), skin: COL.top, dark: COL.dark, swell: [0.1, 0.4, 0.14, 0.09], strands: 2, bloom: 0.5 }); }
// A pale, tight, glossy swelling: the button a new shelf starts as. Origin at its centre.
export function makeBulb({ r, seed = 1 }) { return bulbMesh({ r, seed, material: material(), pale: COL.bulb, base: COL.top, squash: 0.78, lobes: 4, thin: 0.3, rim: 0.9 }); }

// One mood value for everything this look has made: 0 calm .. 1 agitated.
export function setAgitation(k) { agitation = clamp(+k || 0); fleshTime(U, 0, agitation, CFG.breathe, CFG.pace); }
// Called once a frame with the time step and the running time, for breathing and glisten.
export function update(dt, t) { fleshTime(U, dt, agitation, CFG.breathe, CFG.pace); }
