// The Flesh, round 05. Look: liver lobes.
//
// What the 04 sheet describes. Raw ox liver: brown-red, wet, slightly leathery, with
// faint growth rings like a bracket fungus and a pale fungal bloom on growing edges and
// old skin. The shape language is the hung lobe: a full sack that sags, shoulders tucked
// under the lobe above, belly low and pushed out, creased where it meets its neighbours.
// three.js comes in through _shared.js, which holds the tools the three looks have in common.
import { TAU, clamp, lerp, smooth, lin, mix3, glsl, rng, noise3, fbmField, splat, stretch, detailTexture, builder,
  fleshUniforms, fleshMaterial, fleshTime, fleshMesh, lipObject, outline, scarMesh, threadsMesh, cordMesh, bulbMesh } from './_shared.js';

export const id = 'liver';
export const title = 'Liver lobes';
export const describe = 'Raw ox liver: dark, wet lobes that hang and sag under their own weight, with a pale fungal bloom on old skin.';

const CFG = {
  overhang: 0.045,         // how far a lobe may bulge past its box, metres: neighbours sink into each other by this much
  tier: 0.4,               // height of one ring of lobes
  lobe: 0.5,               // usual width of a lobe along the outline
  overlap: 1.28,           // lobes are this much wider than their share, so they press together
  maxLobes: 16,
  breathe: [0.003, 0.011], // swell of the skin, calm and agitated, metres
  pace: [0.85, 3.1],       // breathing speed, calm and agitated, radians a second
  tile: [0.62, 0.21],      // size in metres of one repeat of the skin detail: body, wet film
  lip: { wet: 0.30, dry: 0.135, lobe: 0.52, back: 0.03, thin: 0.5, wrinkle: 0.13, scars: 4 },
  scar: { half: 0.024, high: 0.02 },
  colour: {
    skin: 0x7c2b2c, flushed: 0x93362b, livid: 0x47161f, ochre: 0x7d4028, crease: 0x2a0d12,
    bloom: 0xa8988a, dry: 0xa98d7b, scar: 0xdcbcae, thread: 0xcbbda6, bulb: 0xcf9d93,
  },
};

const COL = Object.fromEntries(Object.entries(CFG.colour).map(([k, v]) => [k, lin(v)]));
const U = fleshUniforms();
let agitation = 0, MATERIAL = null;

// taut, slightly leathery skin: broad soft swells, a fine grain, a scatter of shallow pits
function skinTexture() {
  const n = 256;
  const broad = fbmField(n, 3, 3, 0.5, 11), grain = fbmField(n, 14, 3, 0.55, 23), fine = fbmField(n, 56, 2, 0.5, 37);
  const H = new Float32Array(n * n);
  for (let i = 0; i < H.length; i++) H[i] = broad[i] * 0.62 + grain[i] * 0.26 + fine[i] * 0.12;
  splat(H, n, 90, 2, 5, -0.06, 41);
  const blot = fbmField(n, 2, 4, 0.55, 59);
  for (let i = 0; i < blot.length; i++) blot[i] = smooth(0.3, 0.7, blot[i]);
  return detailTexture(n, stretch(H), blot);
}

const SURFACE = `
// faint growth rings that follow each lobe from where it hangs to its tip
float fRing = 0.5 + 0.5 * sin( ( fA.x * 26.0 + ( fD1.b - 0.5 ) * 2.6 ) * 6.2832 );
fAlb *= 1.0 - 0.2 * smoothstep( 0.35, 0.95, fRing );
// blotches: purple where the blood pools, redder where the skin is stretched
fAlb *= mix( vec3( 0.6, 0.55, 0.74 ), vec3( 1.3, 1.05, 0.9 ), fD1.a );
// agitated, it flushes
fAlb = mix( fAlb, fAlb * vec3( 1.55, 0.78, 0.72 ) + vec3( 0.025, 0.0, 0.0 ), uFleshAgit * 0.85 );
// the pale bloom: a soft matt dusting gathered on tops and rims, soaked dark when the thing weeps
float fBloom = smoothstep( 0.3, 1.1, fA.y + ( fD1.a - 0.5 ) * 0.45 + ( fD2.b - 0.5 ) * 0.3 ) * ( 1.0 - 0.65 * uFleshAgit );
fAlb = mix( fAlb, ${glsl(COL.bloom)} * ( 0.8 + 0.4 * fD2.b ), fBloom * 0.6 );
// shrivelled by fire: pale and matt, with fine wrinkles running across the lip
float fDry = fA.w;
vec4 fWk = texture2D( uFleshTex, vec2( fUv.x * 0.5, fUv.y * 5.0 ) );
fAlb = mix( fAlb, ${glsl(COL.dry)} * ( 0.58 + 0.6 * fWk.b ), fDry * 0.9 );
fGradV = fleshUvGrad( vec2( ( fWk.r * 2.0 - 1.0 ) * 0.5, ( fWk.g * 2.0 - 1.0 ) * 5.0 ), fNv ) * 0.14 * fDry;
fRough = mix( 0.42, 0.9, max( fBloom, fDry ) );
fCoat = fB.z * ( 1.0 - 0.9 * fBloom ) * ( 1.0 - 0.93 * fDry );
fCoatRough = mix( 0.11, 0.06, uFleshAgit );
fGrad = fG1 * ( 0.07 + 0.2 * fBloom + 0.2 * fDry ) + fG2 * 0.035;
fGradC = fG2 * 0.05 + fG1 * 0.03;
fCav = 1.0 - 0.8 * fB.x;
fWrap = 0.32; fSub = vec3( 0.95, 0.13, 0.07 ); fThin = fB.y;
`;

function material() {
  return MATERIAL ??= fleshMaterial({ key: id, uniforms: U, texture: skinTexture(), surface: SURFACE, scale: CFG.tile, roughness: 0.42, coatRoughness: 0.11 });
}

// ------------------------------------------------------------------ lobes
// One lobe is a full sack hung by its top: shoulders narrow and tucked back, belly low and
// pushed out, flatter at the back where it lies on the mass. `dry` (0 .. 1) shrivels it:
// thinner, slumped lower, ringed with wrinkles.
const BELLY = -0.45;                                      // where a lobe is fullest: 1 its top, -1 its bottom
const bellyOf = (ly, sag) => 1 + sag * (0.3 * Math.exp(-(((ly - BELLY) / 0.5) ** 2)) - 0.35 * smooth(0, 1, ly));
// how far past its centre a lobe's belly reaches, for a half-thickness of 1
const reachOf = L => Math.sqrt(1 - BELLY * BELLY) * bellyOf(BELLY, L.sag) - L.hang * 0.6 * BELLY;
function lobePoint(L, th, ph, o, dry = 0) {
  const st = Math.sin(ph), ly = Math.cos(ph), lt = Math.cos(th) * st, lo = Math.sin(th) * st;
  const sag = L.sag + 0.35 * dry, rc = L.rc * lerp(1, CFG.lip.thin, dry);
  let k = bellyOf(ly, sag) * (1 + L.lump * noise3(L.nx + lt * 1.3, L.ny + ly * 1.3, L.nz + lo * 1.3));
  if (dry) k *= 1 - 0.19 * dry * (1 - Math.pow(Math.abs(Math.sin(Math.PI * (ly * L.rb / CFG.lip.wrinkle + 0.35 * noise3(L.nx + lt * 2, ly * 3, L.nz + lo * 2)))), 0.55));
  const a = L.ra * lerp(1, 0.86, dry) * k * lt;
  const out = rc * (lo > 0 ? 1 : 0.6) * k * lo - L.hang * rc * 0.6 * ly - 0.66 * (L.rc - rc);     // the back stays where it was
  o.x = L.cx - L.oz * a + L.ox * out; o.z = L.cz + L.ox * a + L.oz * out;
  o.y = L.cy - 0.06 * dry * L.rb + L.rb * (ly - 0.2 * sag * (1 - ly * ly)); o.ly = ly; o.lo = lo;
}
// roughly how far inside a lobe a point is: under 1 inside, 1 on the skin, over 1 outside
function lobeField(L, x, y, z) {
  const dx = x - L.cx, dz = z - L.cz, v = (y - L.cy + 0.15 * L.sag * L.rb) / L.rb, k = bellyOf(clamp(v, -1, 1), L.sag);
  const o = dx * L.ox + dz * L.oz + L.hang * L.rc * 0.6 * v;
  return Math.hypot((-dx * L.oz + dz * L.ox) / (L.ra * k), o / (L.rc * k * (o > 0 ? 1 : 0.6)), v);
}
const newLobe = (R, o) => ({ lump: 0.035 + 0.03 * R(), nx: R() * 40, ny: R() * 40, nz: R() * 40, tint: 0.86 + 0.28 * R(), hue: R(), bloom: R() < 0.65 ? 0.35 + 0.65 * R() : 0, ringOff: R(), ...o });

// Decide the lobes of one piece: rings of hung lobes up the sides, each ring lapping over
// the one below like tiles; cushions settled on top; small buds at the foot.
function planLobes(w, h, d, rest, R) {
  const hx = w / 2, hz = d / 2, m = CFG.overhang, wall = rest === 'wall', hang = rest === 'ceiling', lobes = [];
  // p: a point on the outline with the way out. The lobe is pushed in until its belly just passes the box.
  const hung = (p, ra, rb, rc, cy, sag, tilt, extra) => {
    const L = newLobe(R, { ox: p.ox, oz: p.oz, ra, rb, rc, cy, sag, hang: tilt, ...extra });
    const through = Math.min(w / Math.max(Math.abs(p.ox), 1e-3), d / Math.max(Math.abs(p.oz), 1e-3));      // how much box lies behind it
    L.rc = Math.min(rc, 0.8 * through / (reachOf(L) + 0.66));
    const reach = L.rc * reachOf(L) - m;
    L.cx = p.x - p.ox * reach; L.cz = p.z - p.oz * reach; lobes.push(L); return L;
  };
  const tiers = Math.max(1, Math.round(h / CFG.tier)), th = h / tiers, room = wall ? 2 * hz : Math.min(hx, hz);
  for (let k = 0; k < tiers; k++) {
    const f = hang ? 0.26 * k / tiers : 0.05 * k, O = outline(hx * (1 - f), hz * (1 - (wall ? 0.5 : 1) * f), wall);
    let n = clamp(Math.round(O.len / (CFG.lobe * (0.8 + 0.5 * R()))), wall ? 2 : 3, k === 0 ? 7 : 5);
    n = Math.min(n, CFG.maxLobes - 4 - lobes.length); if (n < 1) break;
    const share = []; let sum = 0, s = wall ? 0 : R();
    for (let i = 0; i < n; i++) { const q = 0.5 + R(); share.push(q); sum += q; }
    for (let i = 0; i < n; i++) {
      const part = share[i] / sum, p = O.at(s + part / 2); s += part;
      const ra = part * O.len * 0.5 * CFG.overlap, sag = 0.5 + 0.4 * R(), tilt = k === 0 && !hang ? 0.15 + 0.2 * R() : 0.5 + 0.35 * R();
      let rb = th * 0.78 * (0.9 + 0.25 * R()), cy;
      if (hang) { rb = Math.min(rb, (h - k * th + m) / 1.8); cy = h - k * th - rb * 0.78; }
      else { rb = Math.min(rb, (h + m) / (k === 0 ? 1.8 : 1)); cy = k === 0 ? rb * 0.8 : Math.min(k * th + rb * 0.62, h + m - rb); }
      hung(p, ra, rb, Math.min(ra * (0.55 + 0.3 * R()), 0.8 * room), cy, sag, tilt);
    }
  }
  const mid = (x, z, ra, rb, rc, cy, sag, extra) => { const a = R() * TAU; lobes.push(newLobe(R, { cx: x, cz: z, ox: Math.cos(a), oz: Math.sin(a), ra, rb, rc, cy, sag, hang: 0, ...extra })); };
  if (hang) {
    // one long lobe hangs lowest, off centre
    const rb = Math.min(0.8 * th, 0.45 * h), r = 0.3 * Math.min(w, d);
    mid((R() - 0.5) * 0.25 * w, (R() - 0.5) * 0.25 * d, r, rb, r * 0.9, rb * 1.06 - m, 0.8);
  } else {
    // a cushion (two on a long piece) settles on top
    const two = w > 1.5 * d && w >= 1, rb = clamp(0.36 * th, 0.09, 0.2);
    for (let c = 0; c < (two ? 2 : 1); c++)
      mid((two ? (c ? 0.24 : -0.24) * w : 0) + (R() - 0.5) * 0.1 * w, (wall ? -hz + 0.48 * d : 0) + (R() - 0.5) * 0.08 * d, (two ? 0.27 : 0.4) * w, rb, (wall ? 0.46 : 0.4) * d, h + m - rb, 0.45, { cushion: true });
    // small buds at the foot, where it is still growing
    const O = outline(hx, hz, wall), buds = Math.min(2 + (R() < 0.5 ? 1 : 0), CFG.maxLobes - lobes.length);
    for (let i = 0; i < buds; i++) { const rb = 0.08 + 0.07 * R(); hung(O.at(R()), rb * (0.9 + 0.5 * R()), rb, rb * 0.95, rb * 0.72, 0.55, 0.1, { bud: true }); }
  }
  // Keep every lobe inside the box sideways, bar the overhang: slide it along and narrow it if it must.
  const span = (L, dx, dz) => Math.max(0.03, Math.min(dx ? ((dx > 0 ? hx + m : -hx - m) - L.cx) / dx : Infinity, dz ? ((dz > 0 ? hz + m : -hz - m) - L.cz) / dz : Infinity));
  const fit = (L, dx, dz, key) => {
    const need = L[key] * bellyOf(BELLY, L.sag) * 1.06, a = span(L, dx, dz), b = span(L, -dx, -dz);
    if (need <= a && need <= b) return;
    if (2 * need > a + b) { L[key] *= (a + b) / (2 * need); L.cx += dx * (a - b) / 2; L.cz += dz * (a - b) / 2; }
    else { const slide = need > a ? a - need : need - b; L.cx += dx * slide; L.cz += dz * slide; }
  };
  for (const L of lobes) { fit(L, -L.oz, L.ox, 'ra'); if (!L.hang) fit(L, L.ox, L.oz, 'rc'); }
  return lobes;
}

function massGeometry(w, h, d, seed, rest) {
  const R = rng(seed, 1), hx = w / 2, hz = d / 2, m = CFG.overhang, wall = rest === 'wall', hang = rest === 'ceiling';
  const lobes = planLobes(w, h, d, rest, R), B = builder(), o = {}, off = [R() * 9, R() * 9, R() * 9];
  // the core: a plain mound under the lobes, so nothing shows through between them
  const core = { cx: 0, cy: hang ? h : 0, cz: wall ? -hz : 0, ra: hx * 0.74, rb: h * (hang ? 0.6 : 0.84), rc: (wall ? d : hz) * 0.74 };
  const inCore = (x, y, z) => Math.hypot((x - core.cx) / core.ra, (y - core.cy) / core.rb, (z - core.cz) / core.rc);
  // Nothing is pressed flat against the box: a lobe may pass it by the overhang and is simply
  // cut there, out of sight in the floor, the wall or the next piece.
  const cut = V => {
    if (hang) V.y = Math.min(V.y, h + m); else V.y = Math.max(V.y, -m);
    if (wall) V.z = Math.max(V.z, -hz - m);
    const far = m + 0.03;                          // a last limit, seldom reached
    V.x = clamp(V.x, -hx - far, hx + far); V.z = clamp(V.z, -hz - far, hz + far); V.y = clamp(V.y, -far, h + far);
    return (hang ? V.y >= h + m - 1e-4 : V.y <= -m + 1e-4) || (wall && V.z <= -hz - m + 1e-4);
  };
  const crease = (x, y, z, self) => {            // how deep between other lobes a point lies
    let lit = 1, deep = inCore(x, y, z) < 0.88;
    for (const L of lobes) { if (L === self) continue; const f = lobeField(L, x, y, z); if (f < 0.8) deep = true; lit *= 1 - 0.8 * smooth(1.25, 0.98, f); }
    return { cav: 1 - lit, deep };
  };
  B.grid(12, 5, (u, v, V) => {
    const th = u * TAU, ph = v * Math.PI / 2, st = Math.sin(ph), c = Math.cos(th), s = Math.sin(th);
    V.x = core.cx + core.ra * st * Math.sign(c) * Math.pow(Math.abs(c), 0.7); V.z = core.cz + core.rc * st * Math.sign(s) * Math.pow(Math.abs(s), 0.7);
    V.y = core.cy + (hang ? -1 : 1) * core.rb * Math.pow(Math.cos(ph), 0.8);
    V.hide = cut(V);
    V.r = COL.livid[0] * 0.8; V.g = COL.livid[1] * 0.8; V.b = COL.livid[2] * 0.8; V.cav = 0.6; V.breathe = 0; V.wet = 0.7;
    V.rx = V.x + off[0]; V.ry = V.y + off[1]; V.rz = V.z + off[2];
  }, { wrapU: true, pole0: true });
  for (const L of lobes) {
    const size = L.ra + L.rc, nu = L.bud ? 8 : size > 0.55 ? 12 : 10, nv = L.bud ? 5 : size > 0.55 ? 8 : 7;
    const base = mix3(mix3(COL.skin, COL.ochre, smooth(0.62, 1, L.hue)), COL.flushed, smooth(0.38, 0, L.hue));
    B.grid(nu, nv, (u, v, V) => {
      lobePoint(L, u * TAU, v * Math.PI, o);
      V.x = o.x; V.y = o.y; V.z = o.z; const gone = cut(V);
      const cr = crease(V.x, V.y, V.z, L), low = smooth(0.7, -0.9, o.ly);
      const n = 0.5 + 0.5 * noise3(V.x * 2.6 + off[0], V.y * 2.6 + off[1], V.z * 2.6 + off[2]);
      const c = mix3(mix3(base, COL.livid, low * 0.7), COL.crease, cr.cav * 0.45), k = L.tint * (0.9 + 0.2 * n);
      V.r = c[0] * k; V.g = c[1] * k; V.b = c[2] * k;
      V.ring = L.rb * v * Math.PI + L.ringOff;
      // bloom on the old skin of the top, and along the lower rim where the lobe is still growing
      const up = smooth(0.15, 0.85, o.ly) * (L.cushion ? 1.15 : 0.8), rim = 0.45 * Math.exp(-(((o.ly + 0.8) / 0.16) ** 2));
      V.bloom = clamp((up + rim) * L.bloom * (0.55 + 0.9 * n) + (L.bud ? 0.4 : 0));
      V.breathe = smooth(0, 0.14, hang ? h - V.y : V.y) * (0.45 + 0.55 * clamp(o.lo + 0.4));
      V.cav = cr.cav; V.wet = 1; V.s = u * TAU * L.ra; V.t = v * Math.PI * L.rb;
      V.rx = V.x + off[0]; V.ry = V.y + off[1]; V.rz = V.z + off[2];
      V.hide = cr.deep || gone;
    }, { wrapU: true, pole0: true, pole1: true });
  }
  B.cull();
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
// A row of hung lobes up the post, each lapping over the one below. Wet, they are swollen and
// their bellies nearly meet the other lip. Dry, each one thins, slumps and wrinkles.
// Rooted on the plane x = 0, spans y from 0 to h and z across d, bulges toward +x.
export function makeLip({ h, d, seed = 1 }) {
  const R = rng(seed, 2), C = CFG.lip, B = builder(), o = {}, at = [], off = [R() * 9, R() * 9, R() * 9];
  const n = Math.max(2, Math.round(h / C.lobe)), step = h / n, lobes = [], big = Math.floor(R() * n);
  for (let i = 0; i < n; i++) {
    const L = newLobe(R, { ox: 1, oz: 0, cz: (R() - 0.5) * 0.05, ra: d / 2 * (0.8 + 0.06 * R()), rb: step * (0.76 + 0.12 * R()), sag: 0.55 + 0.35 * R(), hang: 0.45 + 0.3 * R() });
    L.rc = (C.wet + C.back) / (0.66 + reachOf(L)) * (i === big ? 1 : 0.84 + 0.14 * R());
    L.cx = -C.back + 0.66 * L.rc;
    L.cy = i === 0 ? L.rb * 0.8 : i === n - 1 ? h - L.rb * 0.96 : i * step + L.rb * 0.6;
    lobes.push(L);
  }
  lobes.forEach((L, li) => {
    const base = mix3(COL.skin, COL.flushed, L.hue * 0.5);
    B.grid(10, 20, (u, v, V) => {
      lobePoint(L, u * TAU, v * Math.PI, o); at.push(li, u * TAU, v * Math.PI);
      V.x = o.x; V.y = Math.max(o.y, 0); V.z = o.z;
      let lit = 1;
      for (const M of lobes) if (M !== L) lit *= 1 - 0.8 * smooth(1.25, 0.98, lobeField(M, o.x, o.y, o.z));
      const root = smooth(0.06, -0.02, o.x), nz = 0.5 + 0.5 * noise3(o.x * 2.6 + off[0], o.y * 2.6 + off[1], o.z * 2.6);
      const c = mix3(mix3(base, COL.livid, smooth(0.7, -0.9, o.ly) * 0.7), COL.crease, (1 - lit) * 0.45), k = L.tint * (0.9 + 0.2 * nz);
      V.r = c[0] * k; V.g = c[1] * k; V.b = c[2] * k;
      V.ring = L.rb * v * Math.PI + L.ringOff; V.bloom = clamp(smooth(0.3, 0.9, o.ly) * L.bloom * (0.4 + 0.8 * nz) + 0.5 * root);
      V.breathe = clamp(o.lo + 0.3); V.cav = clamp(1 - lit + 0.4 * root); V.wet = 1;
      V.s = u * TAU * L.ra; V.t = v * Math.PI * L.rb; V.rx = o.x + off[0]; V.ry = o.y + off[1]; V.rz = o.z + off[2];
    }, { wrapU: true, pole0: true, pole1: true });
  });
  const geometry = B.finish(), count = geometry.attributes.position.count;
  const wet = Float32Array.from(geometry.attributes.position.array), dry = new Float32Array(count * 3), dryWeight = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    lobePoint(lobes[at[i * 3]], at[i * 3 + 1], at[i * 3 + 2], o, 1);
    dry[i * 3] = o.x; dry[i * 3 + 1] = Math.max(o.y, 0); dry[i * 3 + 2] = o.z; dryWeight[i] = 0.8 + 0.2 * clamp(o.lo + 0.5);
  }
  // cuts: slashes across the crest, at set heights so one never lands on another
  const heights = [0.56, 0.3, 0.74, 0.43], scars = [];
  for (let k = 0; k < C.scars; k++) { const b = heights[k % 4] + (R() - 0.5) * 0.06, tilt = (R() < 0.5 ? -1 : 1) * (0.04 + 0.05 * R()); scars.push({ a0: 0.16 + 0.1 * R(), a1: 0.84 - 0.1 * R(), b0: b - tilt, b1: b + tilt, bend: (R() - 0.5) * 0.05 }); }
  return lipObject({ geometry, material: material(), wet, dry, dryWeight, h, d, scars, scarColour: COL.scar,
    scarSize: { half: CFG.scar.half, high: CFG.scar.high, bulk: 0.012, reach: 0.09 }, ref: C });
}

// ------------------------------------------------------------------ the small parts
// A pale ridge along +x, centred on the origin, lying on a surface that faces +y.
export function makeScar({ length, seed = 1 }) { return scarMesh({ length, seed, material: material(), colour: COL.scar }); }
// Pale rootlets over a patch w wide and h tall in the x-y plane, facing +z. They start along the bottom edge and climb.
export function makeThreads({ w, h, seed = 1 }) { return threadsMesh({ w, h, seed, material: material(), tip: COL.thread, trunk: mix3(COL.thread, COL.skin, 0.45) }); }
// A rope of the stuff through the given points ([x, y, z] each): a dark, knotted gut.
export function makeCord({ points, radius = 0.04 }) { return cordMesh({ points, radius, material: material(), skin: COL.skin, dark: COL.livid }); }
// A pale, tight, glossy swelling, flushed where it joins the body. Origin at its centre.
export function makeBulb({ r, seed = 1 }) { return bulbMesh({ r, seed, material: material(), pale: COL.bulb, base: COL.skin }); }

// One mood value for everything this look has made: 0 calm .. 1 agitated.
export function setAgitation(k) { agitation = clamp(+k || 0); fleshTime(U, 0, agitation, CFG.breathe, CFG.pace); }
// Called once a frame with the time step and the running time, for breathing and glisten.
export function update(dt, t) { fleshTime(U, dt, agitation, CFG.breathe, CFG.pace); }
