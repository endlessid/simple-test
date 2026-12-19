// The Flesh, round 05: what the three looks share.
//
// A look decides what the growth is made of. This file holds only the tools they have in
// common: repeatable random numbers, detail textures made in code, a mesh builder, the lit
// material with its wet film and slow breath, the mechanics of a lip (two stored shapes and
// the scars laid on it), and the small parts every look has (scar, threads, cord, bulb).
// Shapes, colours and surfaces stay in each look's own file.
import * as THREE from '../../vendor/three.module.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// The same seed always gives the same numbers, so the same piece.
export function rng(seed, salt = 0) {
  let s = (Math.imul((seed * 1000003) | 0, 0x9E3779B1) ^ Math.imul(salt + 1, 0x85EBCA6B)) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth noise in space, -1 .. 1. Used to make shapes lumpy.
function hash3(x, y, z) {
  let h = Math.imul(x, 0x8DA6B343) ^ Math.imul(y, 0xD8163841) ^ Math.imul(z, 0xCB1AB31F);
  h = Math.imul(h ^ (h >>> 13), 0x5BD1E995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w) * 2 - 1;
}

// ---- skin detail, made in code: square fields that repeat without a seam
export function noiseField(n, cells, seed) {            // gradient noise, 0 .. 1
  const r = rng(seed, cells), gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells);
  for (let i = 0; i < gx.length; i++) { const a = r() * TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const F = new Float32Array(n * n), fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < n; y++) {
    const fy = y / n * cells, y0 = Math.floor(fy), ty = fy - y0, sy = fade(ty), ya = (y0 % cells) * cells, yb = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < n; x++) {
      const fx = x / n * cells, x0 = Math.floor(fx), tx = fx - x0, sx = fade(tx), xa = x0 % cells, xb = (x0 + 1) % cells;
      const a = gx[ya + xa] * tx + gy[ya + xa] * ty, b = gx[ya + xb] * (tx - 1) + gy[ya + xb] * ty;
      const c = gx[yb + xa] * tx + gy[yb + xa] * (ty - 1), d = gx[yb + xb] * (tx - 1) + gy[yb + xb] * (ty - 1);
      F[y * n + x] = clamp(lerp(lerp(a, b, sx), lerp(c, d, sx), sy) * 0.7 + 0.5);
    }
  }
  return F;
}
export function fbmField(n, cells, octaves, gain, seed) {
  const F = new Float32Array(n * n); let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const L = noiseField(n, cells << o, seed + o * 17);
    for (let i = 0; i < F.length; i++) F[i] += L[i] * amp;
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < F.length; i++) F[i] /= sum;
  return F;
}
// round bumps (amp > 0) or pits (amp < 0) scattered over a field; radii in texels
export function splat(F, n, count, rMin, rMax, amp, seed, dome = false) {
  const r = rng(seed, 77);
  for (let k = 0; k < count; k++) {
    const cx = r() * n, cy = r() * n, rad = lerp(rMin, rMax, r()), a = amp * (0.55 + 0.45 * r()), R = Math.ceil(rad);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const px = Math.floor(cx) + dx, py = Math.floor(cy) + dy, t = 1 - Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / rad;
      if (t > 0) F[((py % n) + n) % n * n + ((px % n) + n) % n] += a * (dome ? Math.sqrt(1 - (1 - t) * (1 - t)) : t * t * (3 - 2 * t));
    }
  }
  return F;
}
export function stretch(F) {                             // spread a field over 0 .. 1
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < F.length; i++) { if (F[i] < lo) lo = F[i]; if (F[i] > hi) hi = F[i]; }
  const k = 1 / (hi - lo || 1);
  for (let i = 0; i < F.length; i++) F[i] = (F[i] - lo) * k;
  return F;
}
// One texture carries all the detail: red and green hold the slope of the height field,
// blue the height itself, alpha a second, broader pattern for blotches.
export function detailTexture(n, H, Mo) {
  const gx = new Float32Array(n * n), gy = new Float32Array(n * n), mags = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    gx[i] = H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n];
    gy[i] = H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x];
    mags[i] = Math.max(Math.abs(gx[i]), Math.abs(gy[i]));
  }
  const top = Float32Array.from(mags).sort()[Math.floor(n * n * 0.995)] || 1;   // steepest slope, bar a few outliers
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    data[i * 4] = Math.round(clamp(gx[i] / top * 0.5 + 0.5) * 255);
    data[i * 4 + 1] = Math.round(clamp(gy[i] / top * 0.5 + 0.5) * 255);
    data[i * 4 + 2] = Math.round(clamp(H[i]) * 255);
    data[i * 4 + 3] = Math.round(clamp(Mo[i]) * 255);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// ---- meshes. Every vertex carries, besides place and colour:
//   ring     metres along the direction the part grew in (for growth rings)
//   bloom    0 .. 1 pale fungal fuzz        breathe  0 .. 1 how much it swells when the thing breathes
//   dry      0 .. 1 shrivelled by fire      cav      0 .. 1 how deep in a crease it sits
//   thin     0 .. 1 thin enough to glow     wet      0 .. 1 how much of a wet film it has
//   extra    free for the look             s, t     the part's own surface coordinates, metres
export function builder() {
  const P = [], C = [], T = [], R = [], A = [], Q = [], H = [], I = [];
  const V = {};
  const reset = () => { V.x = V.y = V.z = 0; V.r = V.g = V.b = 1; V.s = V.t = 0; V.ring = 0; V.bloom = 0; V.breathe = 1; V.dry = 0; V.cav = 0; V.thin = 0; V.wet = 1; V.extra = 0; V.rx = NaN; V.ry = V.rz = 0; V.hide = false; };
  const push = () => {
    P.push(V.x, V.y, V.z); C.push(V.r, V.g, V.b); T.push(V.s, V.t);
    if (V.rx !== V.rx) R.push(V.x, V.y, V.z); else R.push(V.rx, V.ry, V.rz);
    A.push(V.ring, V.bloom, V.breathe, V.dry); Q.push(V.cav, V.thin, V.wet, V.extra); H.push(V.hide ? 1 : 0);
    return P.length / 3 - 1;
  };
  const B = {
    P, I,
    count: () => P.length / 3,
    tris: () => I.length / 3,
    // A sheet of nu by nv quads. fn(u, v, V) fills in one vertex. wrapU joins the sheet into a
    // tube; pole0 and pole1 pinch its first and last row to a point. Returns the vertex numbers by row.
    grid(nu, nv, fn, { wrapU = false, pole0 = false, pole1 = false, toward = null } = {}) {
      const rows = [], cols = wrapU ? nu : nu + 1, first = B.count(), t0 = I.length;
      for (let j = 0; j <= nv; j++) {
        const one = (j === 0 && pole0) || (j === nv && pole1), row = [];
        for (let i = 0; i < (one ? 1 : cols); i++) { reset(); fn(one ? 0.5 : i / nu, j / nv, V, i, j); row.push(push()); }
        rows.push(row);
      }
      const at = (i, j) => { const row = rows[j]; return row.length === 1 ? row[0] : row[wrapU ? i % nu : i]; };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
        if (a !== b) I.push(a, b, c);
        if (c !== d) I.push(a, c, d);
      }
      // Face outward. A closed or domed part must face away from its own middle; a flat or
      // open sheet is told which way to face with `toward`. Flip the lot if it does not.
      let cx = 0, cy = 0, cz = 0, sum = 0; const n = B.count() - first;
      for (let k = first; k < first + n; k++) { cx += P[k * 3]; cy += P[k * 3 + 1]; cz += P[k * 3 + 2]; }
      cx /= n; cy /= n; cz /= n;
      for (let k = t0; k < I.length; k += 3) {
        const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        sum += toward ? nx * toward[0] + ny * toward[1] + nz * toward[2]
          : nx * ((P[a] + P[b] + P[c]) / 3 - cx) + ny * ((P[a + 1] + P[b + 1] + P[c + 1]) / 3 - cy) + nz * ((P[a + 2] + P[b + 2] + P[c + 2]) / 3 - cz);
      }
      if (sum < 0) for (let k = t0; k < I.length; k += 3) { const s = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = s; }
      return rows;
    },
    // drop the triangles nobody can see: those whose three corners are all marked hidden
    cull() { let w = 0; for (let k = 0; k < I.length; k += 3) if (!(H[I[k]] && H[I[k + 1]] && H[I[k + 2]])) { I[w++] = I[k]; I[w++] = I[k + 1]; I[w++] = I[k + 2]; } I.length = w; },
    finish() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
      g.setAttribute('aRest', new THREE.Float32BufferAttribute(R, 3));
      g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
      g.setAttribute('aB', new THREE.Float32BufferAttribute(Q, 4));
      g.setIndex(I);
      g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    },
  };
  return B;
}

// a smooth curve through the given points, as a list of [x, y, z]
export function spline(points, perSpan = 6) {
  const out = [], n = points.length, P = i => points[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < perSpan; k++) {
    const t = k / perSpan, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), q = [];
    for (let m = 0; m < 3; m++) q.push(0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t));
    out.push(q);
  }
  out.push(points[n - 1].slice());
  return out;
}
// a frame (tangent, side, up) at every point of a path, turning as little as it can
export function frames(path, up = [0, 1, 0]) {
  const F = [], n = path.length; let px = up[0], py = up[1], pz = up[2];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const dot = px * tx + py * ty + pz * tz; let ux = px - tx * dot, uy = py - ty * dot, uz = pz - tz * dot; let ul = Math.hypot(ux, uy, uz);
    if (ul < 1e-4) { ux = Math.abs(ty) < 0.9 ? 0 : 1; uy = Math.abs(ty) < 0.9 ? 1 : 0; uz = 0; const d2 = ux * tx + uy * ty + uz * tz; ux -= tx * d2; uy -= ty * d2; uz -= tz * d2; ul = Math.hypot(ux, uy, uz); }
    ux /= ul; uy /= ul; uz /= ul; px = ux; py = uy; pz = uz;
    F.push({ p: path[i], t: [tx, ty, tz], u: [ux, uy, uz], s: [ty * uz - tz * uy, tz * ux - tx * uz, tx * uy - ty * ux] });
  }
  return F;
}

// ---- the material. A standard lit material (so it takes the room's lights and shadows)
// with four additions: detail without texture files, a wet film whose glints creep, light
// that wraps round the form and reddens at the shadow line as it does in flesh, and a slow
// breath. `surface` is the look's own GLSL: it decides colour, roughness and wetness.
export const fleshUniforms = () => ({
  uFleshBreath: { value: 0 }, uFleshAmp: { value: 0.003 }, uFleshAgit: { value: 0 }, uFleshT: { value: 0 },
  uFleshDrift: { value: new THREE.Vector3() },
});
const FLESH_VERT_PARS = `
attribute vec3 aRest; attribute vec4 aA; attribute vec4 aB;
varying vec3 vFleshRest; varying vec3 vFleshN; varying vec4 vFleshA; varying vec4 vFleshB; varying vec2 vFleshUv;
uniform float uFleshBreath; uniform float uFleshAmp;`;
const FLESH_VERT_MAIN = `
vFleshRest = aRest; vFleshN = normal; vFleshA = aA; vFleshB = aB; vFleshUv = uv;
{ vec3 fWp = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
  float fPh = uFleshBreath - dot( fWp, vec3( 1.1, 0.7, 0.9 ) );
  transformed += normal * ( aA.z * uFleshAmp * ( 0.7 * sin( fPh ) + 0.3 * sin( fPh * 2.3 + 1.7 ) ) ); }`;
const FLESH_FRAG_PARS = `
uniform sampler2D uFleshTex; uniform mat3 normalMatrix;
uniform float uFleshT; uniform float uFleshAgit; uniform vec3 uFleshDrift; uniform vec2 uFleshScale;
varying vec3 vFleshRest; varying vec3 vFleshN; varying vec4 vFleshA; varying vec4 vFleshB; varying vec2 vFleshUv;
float gFleshWrap = 0.0; vec3 gFleshSub = vec3( 0.0 ); float gFleshThin = 0.0;
// the detail texture laid on from three sides and blended, so it needs no unwrapping
vec4 fleshTri( vec3 p, vec3 w, out vec3 g ) {
  vec4 x = texture2D( uFleshTex, p.zy + vec2( 0.31, 0.17 ) ), y = texture2D( uFleshTex, p.xz + vec2( 0.73, 0.52 ) ), z = texture2D( uFleshTex, p.xy );
  vec2 gx = x.rg * 2.0 - 1.0, gy = y.rg * 2.0 - 1.0, gz = z.rg * 2.0 - 1.0;
  g = w.x * vec3( 0.0, gx.y, gx.x ) + w.y * vec3( gy.x, 0.0, gy.y ) + w.z * vec3( gz.x, gz.y, 0.0 );
  return x * w.x + y * w.y + z * w.z;
}
// a slope given along the part's own s and t, turned to face the viewer's space
vec3 fleshUvGrad( vec2 g, vec3 n ) {
  vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ); vec2 st0 = dFdx( vFleshUv ), st1 = dFdy( vFleshUv );
  vec3 q1p = cross( q1, n ), q0p = cross( n, q0 );
  vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
  float det = max( dot( T, T ), dot( B, B ) );
  return det == 0.0 ? vec3( 0.0 ) : ( T * g.x + B * g.y ) * inversesqrt( det );
}`;
const FLESH_FRAG_BEGIN = `
vec3 fN = normalize( vFleshN ); vec3 fNv = normalize( vNormal );
vec3 fW = abs( fN ); fW *= fW; fW *= fW; fW /= ( fW.x + fW.y + fW.z );
vec4 fA = vFleshA; vec4 fB = vFleshB; vec2 fUv = vFleshUv;
vec3 fG1; vec3 fG2;
vec4 fD1 = fleshTri( vFleshRest * uFleshScale.x, fW, fG1 );
vec4 fD2 = fleshTri( vFleshRest * uFleshScale.y + uFleshDrift, fW, fG2 );
vec3 fAlb = diffuseColor.rgb; float fRough = roughness; float fCoat = 1.0; float fCoatRough = 0.1;
vec3 fGrad = vec3( 0.0 ); vec3 fGradC = vec3( 0.0 ); vec3 fGradV = vec3( 0.0 ); float fCav = 1.0;
float fWrap = 0.3; vec3 fSub = vec3( 0.0 ); float fThin = 0.0;`;
const FLESH_FRAG_NORMAL = `
{ vec3 fGv = normalMatrix * fGrad + fGradV; fGv -= normal * dot( fGv, normal ); normal = normalize( normal - fGv ); }`;
const FLESH_FRAG_COAT = `
#ifdef USE_CLEARCOAT
{ vec3 fGc = normalMatrix * fGradC; fGc -= nonPerturbedNormal * dot( fGc, nonPerturbedNormal ); clearcoatNormal = normalize( nonPerturbedNormal - fGc ); }
#endif`;
const FLESH_FRAG_LIGHT = `
#ifdef USE_CLEARCOAT
material.clearcoat = saturate( fCoat ); material.clearcoatRoughness = clamp( fCoatRough, 0.045, 1.0 );
#endif
gFleshWrap = fWrap; gFleshSub = fSub; gFleshThin = fThin;`;
const FLESH_DIFFUSE_OLD = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
const FLESH_DIFFUSE_NEW = `
	float fNL = dot( geometryNormal, directLight.direction );
	float fWr = saturate( ( fNL + gFleshWrap ) / ( 1.0 + gFleshWrap ) );
	float fEdge = smoothstep( - gFleshWrap - 0.01, 0.05, fNL ) * ( 1.0 - smoothstep( 0.0, 0.5, fNL ) );
	float fBack = gFleshThin * ( 1.0 - smoothstep( - 0.9, 0.35, fNL ) );
	reflectedLight.directDiffuse += directLight.color * ( vec3( fWr ) + gFleshSub * ( fEdge * 0.6 + fBack ) ) * diffuseBRDF * ( 1.0 - F );`;
export function fleshMaterial({ key, uniforms, texture, surface, scale, roughness = 0.5, coatRoughness = 0.1 }) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness, metalness: 0, clearcoat: 1, clearcoatRoughness: coatRoughness });
  const U = { ...uniforms, uFleshTex: { value: texture }, uFleshScale: { value: new THREE.Vector2(1 / scale[0], 1 / scale[1]) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', FLESH_VERT_PARS + '\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + FLESH_VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + FLESH_FRAG_PARS)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(FLESH_DIFFUSE_OLD, FLESH_DIFFUSE_NEW))
      .replace('#include <color_fragment>', '#include <color_fragment>' + FLESH_FRAG_BEGIN + '\n' + surface + '\ndiffuseColor.rgb = fAlb;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FLESH_FRAG_NORMAL)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>' + FLESH_FRAG_COAT)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + FLESH_FRAG_LIGHT)
      .replace('#include <opaque_fragment>', 'outgoingLight *= fCav;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'flesh:' + key;
  return m;
}
export function fleshTime(U, dt, agitation, breathe, pace) {
  U.uFleshBreath.value += dt * lerp(pace[0], pace[1], agitation);
  U.uFleshAmp.value = lerp(breathe[0], breathe[1], agitation);
  U.uFleshAgit.value = agitation;
  U.uFleshT.value += dt * lerp(1, 3, agitation);
  const t = U.uFleshT.value;
  U.uFleshDrift.value.set(t * 0.004, t * 0.0055, -t * 0.003);
}
export function fleshMesh(geometry, material) { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; return m; }

// ---- a raised scar: a pale welt along a path. frame(t) gives the place, the way the skin
// faces and the way the path runs at t = 0 .. 1; the welt is sunk a little so it never floats.
export function welt(B, frame, { half, high, colour, seed = 1, steps = 11, sink = 0.006 }) {
  const r = rng(seed, 31), bead = [], K = 4;
  for (let i = 0; i <= steps; i++) bead.push(0.8 + 0.4 * r());
  B.grid(K, steps, (u, v, V, i, j) => {
    const f = frame(v), a = Math.PI * u, end = Math.pow(Math.sin(Math.PI * clamp(v, 0.02, 0.98)), 0.45), k = bead[j] * end;
    const side = Math.cos(a) * half * (0.75 + 0.25 * k), lift = Math.sin(a) * high * k - sink;
    V.x = f.p[0] + f.s[0] * side + f.n[0] * lift; V.y = f.p[1] + f.s[1] * side + f.n[1] * lift; V.z = f.p[2] + f.s[2] * side + f.n[2] * lift;
    const c = Math.sin(a); V.r = colour[0] * (0.82 + 0.18 * c); V.g = colour[1] * (0.74 + 0.26 * c); V.b = colour[2] * (0.74 + 0.26 * c);
    V.wet = 0.8; V.breathe = 1; V.cav = 0.35 * (1 - c); V.ring = v; V.s = u * half * 3; V.t = v;
    V.rx = f.p[0] + side; V.ry = f.p[1] + lift; V.rz = f.p[2];
  });
}

// ---- a lip. One mesh with two stored shapes, wet and dry. set() blends them and stretches
// the result so it reaches exactly as far as asked; scar() lays welts on it.
//
// The welts ride on a plain sheet of points laid over the lip's outer face: for a lattice
// over z (across) and y (up), how far toward +x the mesh reaches. `spread` merges that many
// rows up and down, to bridge the gaps between separate plates.
export function outerFace(P, I, h, d, nu, nv, spread = 0) {
  const w = nu + 1, X = new Float32Array(w * (nv + 1)).fill(-1);
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const az = (P[a + 2] / d + 0.5) * nu, ay = P[a + 1] / h * nv, bz = (P[b + 2] / d + 0.5) * nu, by = P[b + 1] / h * nv, cz = (P[c + 2] / d + 0.5) * nu, cy = P[c + 1] / h * nv;
    const det = (bz - az) * (cy - ay) - (cz - az) * (by - ay); if (Math.abs(det) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), i1 = Math.min(nu, Math.floor(Math.max(az, bz, cz)));
    const j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), j1 = Math.min(nv, Math.floor(Math.max(ay, by, cy)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const l1 = ((i - az) * (cy - ay) - (cz - az) * (j - ay)) / det, l2 = ((bz - az) * (j - ay) - (i - az) * (by - ay)) / det, l0 = 1 - l1 - l2;
      if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue;
      const x = l0 * P[a] + l1 * P[b] + l2 * P[c]; if (x > X[j * w + i]) X[j * w + i] = x;
    }
  }
  const out = new Float32Array(w * (nv + 1) * 3);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    let x = -1; for (let q = Math.max(0, j - spread); q <= Math.min(nv, j + spread); q++) x = Math.max(x, X[q * w + i]);
    const k = (j * w + i) * 3; out[k] = Math.max(0, x); out[k + 1] = j / nv * h; out[k + 2] = (i / nu - 0.5) * d;
  }
  return out;
}
export function lipObject({ geometry, material, wet, dry, dryWeight, h, d, scars, scarColour, scarSize, ref, spread = 0 }) {
  const group = new THREE.Group(), mesh = fleshMesh(geometry, material); mesh.frustumCulled = false; group.add(mesh);
  const pos = geometry.attributes.position, aA = geometry.attributes.aA, col = geometry.attributes.color, n = pos.count;
  const baseCol = Float32Array.from(col.array), bulk = new Float32Array(n);
  pos.array.set(wet); geometry.computeVertexNormals();
  const wetN = Float32Array.from(geometry.attributes.normal.array);
  const nu = 12, nv = Math.max(8, Math.round(h / 0.06)), w = nu + 1, an = w * (nv + 1);
  const anchor = { wet: outerFace(wet, geometry.index.array, h, d, nu, nv, spread), dry: outerFace(dry, geometry.index.array, h, d, nu, nv, spread) };
  const aP = new Float32Array(an * 3), aN = new Float32Array(an * 3);
  let ridge = null, ridgeMap = null, count = 0, bulge = ref.wet, dryK = 0;
  const sample = (arr, a, b, out) => {            // read the sheet at (a, b), both 0 .. 1
    const fa = clamp(a) * nu, fb = clamp(b) * nv, i = Math.min(nu - 1, Math.floor(fa)), j = Math.min(nv - 1, Math.floor(fb)), ta = fa - i, tb = fb - j;
    for (let m = 0; m < 3; m++) out[m] = lerp(lerp(arr[(j * w + i) * 3 + m], arr[(j * w + i + 1) * 3 + m], ta), lerp(arr[((j + 1) * w + i) * 3 + m], arr[((j + 1) * w + i + 1) * 3 + m], ta), tb);
    return out;
  };
  const path = (s, t) => [lerp(s.a0, s.a1, t) + s.bend * Math.sin(Math.PI * t), lerp(s.b0, s.b1, t)];
  function shape() {
    const P = pos.array, e = dryK; let far = 1e-6;
    for (let i = 0; i < n * 3; i++) P[i] = wet[i] + (dry[i] - wet[i]) * e;
    for (let i = 0; i < n; i++) if (P[i * 3] > far) far = P[i * 3];
    const sx = bulge / far;
    for (let i = 0; i < n; i++) {
      P[i * 3] *= sx;
      const b = bulk[i] * scarSize.bulk;
      if (b) { P[i * 3] += wetN[i * 3] * b; P[i * 3 + 1] += wetN[i * 3 + 1] * b; P[i * 3 + 2] += wetN[i * 3 + 2] * b; }
      aA.array[i * 4 + 3] = dryK * dryWeight[i];
    }
    pos.needsUpdate = true; aA.needsUpdate = true; geometry.computeVertexNormals();
    if (!ridge) return;
    // move the sheet the same way, find which way it faces, and re-lay the welts on it
    for (let i = 0; i < an; i++) { aP[i * 3] = (anchor.wet[i * 3] + (anchor.dry[i * 3] - anchor.wet[i * 3]) * e) * sx; aP[i * 3 + 1] = anchor.wet[i * 3 + 1]; aP[i * 3 + 2] = anchor.wet[i * 3 + 2]; }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const A = (j * w + Math.max(0, i - 1)) * 3, Bq = (j * w + Math.min(nu, i + 1)) * 3, Cq = (Math.max(0, j - 1) * w + i) * 3, D = (Math.min(nv, j + 1) * w + i) * 3;
      const ux = aP[Bq] - aP[A], uy = aP[Bq + 1] - aP[A + 1], uz = aP[Bq + 2] - aP[A + 2], vx = aP[D] - aP[Cq], vy = aP[D + 1] - aP[Cq + 1], vz = aP[D + 2] - aP[Cq + 2];
      // across runs along +z and up along +y, so their cross product points into the lip: turn it round
      const nx = uz * vy - uy * vz, ny = ux * vz - uz * vx, nz = uy * vx - ux * vy, l = Math.hypot(nx, ny, nz) || 1, k = (j * w + i) * 3;
      aN[k] = nx / l; aN[k + 1] = ny / l; aN[k + 2] = nz / l;
    }
    const R = ridge.geometry.attributes.position.array, p = [0, 0, 0], q = [0, 0, 0], nn = [0, 0, 0];
    for (let v = 0; v < ridgeMap.length; v++) {
      const m = ridgeMap[v], s = scars[m.scar], [a, b] = path(s, m.t), [a2, b2] = path(s, m.t + 0.02);
      sample(aP, a, b, p); sample(aP, a2, b2, q); sample(aN, a, b, nn);
      let tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const nl = Math.hypot(nn[0], nn[1], nn[2]) || 1, nx = nn[0] / nl, ny = nn[1] / nl, nz = nn[2] / nl;
      const sxx = ty * nz - tz * ny, syy = tz * nx - tx * nz, szz = tx * ny - ty * nx;
      R[v * 3] = p[0] + sxx * m.side + nx * m.lift; R[v * 3 + 1] = p[1] + syy * m.side + ny * m.lift; R[v * 3 + 2] = p[2] + szz * m.side + nz * m.lift;
    }
    ridge.geometry.attributes.position.needsUpdate = true; ridge.geometry.computeVertexNormals();
  }
  function relay() {
    if (ridge) { group.remove(ridge); ridge.geometry.dispose(); ridge = null; }
    bulk.fill(0);
    if (count) {
      // each welt as a line of points on the wet shape; skin near a line swells and pales
      const lines = [], p = [0, 0, 0];
      for (let k = 0; k < count; k++) { const L = []; for (let i = 0; i <= 8; i++) { const [a, b] = path(scars[k], i / 8); L.push(sample(anchor.wet, a, b, p).slice()); } lines.push(L); }
      for (let i = 0; i < n; i++) {
        let best = Infinity; const x = wet[i * 3], y = wet[i * 3 + 1], z = wet[i * 3 + 2];
        for (const L of lines) for (let s = 0; s < L.length - 1; s++) {
          const a = L[s], b = L[s + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
          const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1));
          const dd = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t); if (dd < best) best = dd;
        }
        bulk[i] = smooth(scarSize.reach, scarSize.reach * 0.15, best);
      }
      // the welts themselves: built along a straight line here, laid on the lip by shape()
      const B = builder(); ridgeMap = [];
      for (let k = 0; k < count; k++) welt(B, t => ({ p: [0, 0, t], s: [-1, 0, 0], n: [0, 1, 0] }), { half: 1, high: 1, colour: scarColour, seed: k * 7 + 3, sink: 0 });
      const flat = B.P, per = flat.length / 3 / count;
      for (let v = 0; v < flat.length / 3; v++) {
        const k = Math.floor(v / per), size = 0.85 + 0.3 * rng(k * 13 + 5, 2)();
        ridgeMap.push({ scar: k, t: flat[v * 3 + 2], side: -flat[v * 3] * scarSize.half * size, lift: flat[v * 3 + 1] * scarSize.high * size - 0.004 });
      }
      ridge = fleshMesh(B.finish(), material); ridge.frustumCulled = false; group.add(ridge);
    }
    for (let i = 0; i < n; i++) for (let m = 0; m < 3; m++) col.array[i * 3 + m] = lerp(baseCol[i * 3 + m], scarColour[m], bulk[i] * 0.7);
    col.needsUpdate = true;
  }
  // bulge: how far the lip reaches from its root, metres. dry: 0 wet and full .. 1 shrivelled.
  group.set = (b, k = 0) => { bulge = Math.max(0.01, +b || 0); dryK = clamp(+k || 0); shape(); };
  // n cuts have healed into it
  group.scar = num => { const m = clamp(Math.round(+num || 0), 0, scars.length); if (m !== count) { count = m; relay(); shape(); } };
  group.set(ref.wet, 0);
  return group;
}

export const glsl = c => `vec3( ${c.map(v => v.toFixed(4)).join(', ')} )`;

// evenly spaced points round the free outline of a footprint, with the way out at each.
// A wall piece has its back on z = -hz and only its front and two ends are free.
export function outline(hx, hz, wall) {
  const N = 96, pts = []; let len = 0;
  for (let i = 0; i <= N; i++) {
    const a = (wall ? Math.PI : TAU) * i / N, c = Math.cos(a), s = Math.sin(a);
    const ex = Math.sign(c) * Math.sqrt(Math.abs(c)), ez = Math.sign(s) * Math.sqrt(Math.abs(s)), rz = wall ? 2 * hz : hz;
    const x = hx * ex, z = wall ? -hz + rz * ez : rz * ez;
    const ox = Math.abs(ex) ** 3 * Math.sign(ex) / hx, oz = Math.abs(ez) ** 3 * Math.sign(ez) / rz, l = Math.hypot(ox, oz) || 1;
    if (i) len += Math.hypot(x - pts[i - 1].x, z - pts[i - 1].z);
    pts.push({ x, z, ox: ox / l, oz: oz / l, s: len });
  }
  return { len, at(t) {
    const want = (wall ? clamp(t) : ((t % 1) + 1) % 1) * len; let i = 1;
    while (i < N && pts[i].s < want) i++;
    const a = pts[i - 1], b = pts[i], k = (want - a.s) / (b.s - a.s || 1), ox = lerp(a.ox, b.ox, k), oz = lerp(a.oz, b.oz, k), l = Math.hypot(ox, oz) || 1;
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), ox: ox / l, oz: oz / l };
  } };
}

// ---- the small parts. Built the same way in every look; each look brings its own colours
// and proportions, and its own material does the rest.

// A pale ridge along +x, centred on the origin, lying on a surface that faces +y.
export function scarMesh({ length, seed = 1, material, colour, half = 0.021, high = 0.018 }) {
  const R = rng(seed, 3), B = builder(), p1 = R(), p2 = R(), L = Math.max(length, 0.01);
  welt(B, t => {
    const z = 0.012 * Math.sin(TAU * (0.7 * t + p1)) + 0.006 * Math.sin(TAU * (2.3 * t + p2));
    const dz = 0.012 * TAU * 0.7 * Math.cos(TAU * (0.7 * t + p1)) / L, l = Math.hypot(1, dz);
    return { p: [(t - 0.5) * L, 0, z], n: [0, 1, 0], s: [-dz / l, 0, 1 / l] };
  }, { half, high, colour, seed, steps: Math.max(8, Math.round(L / 0.035)), sink: 0.012 });
  return fleshMesh(B.finish(), material);
}

// Root-like lines over a patch w wide and h tall in the x-y plane, facing +z.
// They start along the bottom edge (x from -w/2 to w/2, y = 0) and climb.
export function threadsMesh({ w, h, seed = 1, material, tip, trunk, thick = 0.011, wander = 0.75, branch = 0.16, knots = 0, wet = 0.5, flat = 0.8 }) {
  const R = rng(seed, 4), B = builder(), stack = [], roots = Math.max(2, Math.round(w / 0.3));
  for (let i = 0; i < roots; i++) stack.push({ x: (i + 0.2 + 0.6 * R()) / roots * w - w / 2, y: 0, a: Math.PI / 2 + (R() - 0.5) * wander, r: thick * (1 + 0.5 * R()), life: 0.75 + 0.3 * R(), gen: 0 });
  let budget = 260;
  while (stack.length && budget > 0) {
    const T = stack.pop(), path = [], rad = []; let { x, y, a, r } = T; const reach = T.life * h;
    for (let step = 0; step < 40 && budget > 0; step++, budget--) {
      path.push([x, y, 0]); rad.push(r * (knots && R() < knots ? 2.2 : 1));
      const len = 0.035 + 0.03 * R(); a += (R() - 0.5) * wander + (Math.PI / 2 - a) * 0.08;
      x += Math.cos(a) * len; y += Math.sin(a) * len; r *= 0.93;
      if (Math.abs(x) > w / 2 || y > reach || y < 0 || r < 0.0022) break;
      if (T.gen < 3 && R() < branch) stack.push({ x, y, a: a + (R() < 0.5 ? -1 : 1) * (0.5 + 0.5 * R()), r: r * 0.72, life: Math.min(1, y / h + 0.25 + 0.3 * R()), gen: T.gen + 1 });
    }
    if (path.length < 3) continue;
    const F = frames(path, [0, 0, 1]);
    B.grid(2, path.length - 1, (u, v, V, i, j) => {
      const f = F[j], end = j === path.length - 1 ? 0.3 : 1, side = (u - 0.5) * 2 * rad[j] * end, lift = (i === 1 ? rad[j] * flat * end : 0) + 0.001;
      V.x = f.p[0] + f.s[0] * side; V.y = f.p[1] + f.s[1] * side; V.z = lift;
      const c = mix3(tip, trunk, smooth(0.6 * thick, 1.3 * thick, rad[j])), k = 0.85 + 0.3 * R();
      V.r = c[0] * k; V.g = c[1] * k; V.b = c[2] * k; V.wet = wet; V.bloom = 0.2; V.breathe = 0; V.cav = i === 1 ? 0 : 0.35; V.ring = f.p[1];
    }, { toward: [0, 0, 1] });
  }
  return fleshMesh(B.finish(), material);
}

// A rope of the stuff through the given points ([x, y, z] each). swell: [how much, every how
// many metres] twice over, for a slow and a quick unevenness along its length.
export function cordMesh({ points, radius = 0.04, material, skin, dark, swell = [0.16, 0.31, 0.1, 0.13], strands = 3, bloom = 0.35, squash = 0.85 }) {
  const path = spline(points, 7), F = frames(path), B = builder(), n = path.length - 1;
  let seed = 0; for (const p of points) seed += p[0] * 3.1 + p[1] * 7.7 + p[2] * 5.3;
  const R = rng(Math.round(seed * 100), 5), p1 = R(), p2 = R(), len = [0];
  for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
  B.grid(8, n, (u, v, V, i, j) => {
    const f = F[j], a = u * TAU, l = len[j], end = j === 0 || j === n ? 0 : j === 1 || j === n - 1 ? 0.72 : 1, sa = Math.sin(a), ca = Math.cos(a);
    const r = radius * end * (1 + swell[0] * Math.sin(TAU * (l / swell[1] + p1)) + swell[2] * Math.sin(TAU * (l / swell[3] + p2)) + 0.07 * Math.sin(a * 2 + l * 9));
    V.x = f.p[0] + (f.u[0] * sa + f.s[0] * ca) * r; V.y = f.p[1] + (f.u[1] * sa + f.s[1] * ca) * r * squash; V.z = f.p[2] + (f.u[2] * sa + f.s[2] * ca) * r;
    const strand = 0.5 + 0.5 * Math.sin(a * strands + l * 14), c = mix3(mix3(skin, dark, 0.25 + 0.4 * strand), dark, smooth(-0.2, -1, sa) * 0.6), k = 0.85 + 0.3 * R();
    V.r = c[0] * k; V.g = c[1] * k; V.b = c[2] * k; V.ring = l; V.bloom = bloom * smooth(0.3, 1, sa) * strand; V.breathe = 0.6; V.cav = 0.5 * smooth(-0.3, -1, sa); V.s = u * TAU * radius; V.t = l;
  }, { wrapU: true, pole0: true, pole1: true });
  return fleshMesh(B.finish(), material);
}

// A pale, tight, glossy swelling. Origin at its centre.
export function bulbMesh({ r, seed = 1, material, pale, base, squash = 0.92, lobes = 2, thin = 0.6, rim = 0 }) {
  const R = rng(seed, 6), B = builder(), nx = R() * 20, tilt = (R() - 0.5) * 0.3, off = R() * 9;
  B.grid(14, 9, (u, v, V) => {
    const th = u * TAU, ph = v * Math.PI, st = Math.sin(ph), ly = Math.cos(ph);
    const k = r * (1 + 0.07 * noise3(nx + st * Math.cos(th) * 1.4, ly * 1.4, st * Math.sin(th) * 1.4) - 0.05 * Math.abs(Math.cos(lobes * th / 2 + nx)) * st + 0.1 * Math.exp(-(((ly + 0.35) / 0.45) ** 2)));
    V.x = k * st * Math.cos(th) + tilt * ly * r * 0.3; V.y = k * ly * squash; V.z = k * st * Math.sin(th);
    const c = mix3(pale, base, smooth(0.1, -0.9, ly) * 0.8), n = 0.9 + 0.2 * R();
    V.r = c[0] * n; V.g = c[1] * n; V.b = c[2] * n; V.ring = r * v * Math.PI; V.bloom = rim * Math.exp(-(((ly - 0.15) / 0.3) ** 2)); V.breathe = 1;
    V.cav = 0.5 * smooth(-0.6, -1, ly); V.thin = thin * smooth(-0.2, 0.8, ly); V.wet = 1; V.rx = V.x + off; V.ry = V.y + off; V.rz = V.z + off;
  }, { wrapU: true, pole0: true, pole1: true });
  return fleshMesh(B.finish(), material);
}
