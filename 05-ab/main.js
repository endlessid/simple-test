// The Flesh, round 05: the A/B harness.
//
// One room, one figure, one follow camera. A test builds its variants into that room.
// Keys 1 2 3 swap the variant's content while the figure and the camera stay where they
// are, so two answers to one question can be compared from the same spot.
// How to add a test: see BUILDING.md.
import * as THREE from '../vendor/three.module.js';
import { METRICS as M } from './metrics.js';
import { createWorld } from './world.js';
import { ROOMS, makeFigure, makeProps, standIn } from './room.js';
import { createKit, ROLES } from './kit.js';
import { createFx } from './fx.js';
import * as defaultLook from './looks/plain.js';
import TESTS from './tests/index.js';
import COSTS from './costs.js';

const CFG = {
  round: '05',
  look: 'plain',                       // what the growth is made of, unless a test or a variant names another look
  walk: 3.2, squeezeWalk: 1.1, crouchWalk: 1.6,        // metres per second
  turn: 12,                            // how fast the figure turns to face its way, radians per second
  slack: 0.02,                         // a gap this much under METRICS.gap.squeeze still lets the body through
  probe: 0.5,                          // how far ahead the body looks for a narrow way before turning sideways
  shove: 5,                            // how fast a closing gap pushes the body out, metres per second
  cam: { near: 0.05, pitch: -0.14, low: -1.25, high: 0.9, ease: 5, squeeze: 0.4, mouse: 0.0023, touch: 0.006 },
  fire: { range: 3, spread: 0.12, heat: 0.35, wait: 0.9 },
  blade: { reach: 1.7, pad: 0.08, wait: 0.45 },
  light: { key: 0xffe0b0, keyPower: 2.4, from: [0.5, 1, 0.62], sky: 0xbfd3ea, ground: 0x51463c, fillPower: 1.5, shadow: 1024 },
  step: 1 / 60,                        // the fixed time step
};
const SIDESTEPS = [0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.54].flatMap(v => [v, -v]);
const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

const Q = new URLSearchParams(location.search), AUTO = Q.get('auto') === '1';
const TOUCH = !AUTO && matchMedia('(pointer: coarse)').matches;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, round = v => Math.round(v * 1000) / 1000;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// the way a yaw and a pitch point: yaw 0 looks along -z, a positive yaw turns left, a positive pitch looks up
const facing = (yaw, pitch = 0) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
const along = (o, d, t) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });

// ---------------------------------------------------------------- renderer and light
// Native resolution, no filter. One warm key light with the only shadow map, one cool fill.
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(AUTO ? 1 : Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14110f);
const camera = new THREE.PerspectiveCamera(M.camera.fov, 1, CFG.cam.near, 90); camera.rotation.order = 'YXZ';
const key = new THREE.DirectionalLight(CFG.light.key, CFG.light.keyPower);
key.castShadow = true; key.shadow.mapSize.set(CFG.light.shadow, CFG.light.shadow); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
scene.add(key, key.target, new THREE.HemisphereLight(CFG.light.sky, CFG.light.ground, CFG.light.fillPower));
function fitLight() {                                   // aim the key light and its shadow at the whole room
  const { x0, x1, z0, z1 } = room.bounds, reach = Math.hypot(x1 - x0, z1 - z0, room.height) / 2 + 1, from = new THREE.Vector3(...CFG.light.from).normalize();
  key.target.position.set((x0 + x1) / 2, room.height / 2, (z0 + z1) / 2);
  key.position.copy(key.target.position).addScaledVector(from, reach * 2);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: reach * 4 });
  key.shadow.camera.updateProjectionMatrix();
}
function fit() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (cam.fixed?.from) cam.fixed = fixedView(cam.fixed); }
addEventListener('resize', fit);

// ---------------------------------------------------------------- state
const world = createWorld(), fx = createFx(scene);
const me = { x: 0, y: 0, z: 0, yaw: 0, h: M.character.height, crouch: false, squeeze: false, tuck: 0, low: 0, stride: 0, pace: 0, swing: 0, cast: 0,
             wait: { fire: 0, blade: 0 }, fig: makeFigure() };
scene.add(me.fig.group);
const cam = { yaw: 0, pitch: CFG.cam.pitch, len: 0, first: false, fixed: null };
const input = { f: 0, s: 0, keys: {}, stick: null, world: null };
const ui = { roles: false, layer: null, grid: false, hud: Q.get('hud') !== '0', picks: {}, look: null };
const LOOKS = { plain: defaultLook };          // looks by id, loaded before the first test opens
let built = null;                               // what the current variant's build() was given
let test = null, variant = null, room = null, content = null, kit = null, views = {}, view = 'start', time = 0, running = AUTO, toastLeft = 0, tasks = [];
try { ui.picks = JSON.parse(localStorage.getItem(`flesh${CFG.round}.picks`)) || {}; } catch { /* no storage: picks stay in memory */ }

// ---------------------------------------------------------------- tests and variants
function drop(group) { if (!group) return; scene.remove(group); group.traverse(o => o.geometry?.dispose()); }

// Open a test: build its room, put the figure at the start.
function openTest(t) {
  drop(room?.group); drop(content); content = null; world.clear(true);
  const spec = typeof t.room === 'string' ? { kind: t.room } : t.room;
  room = ROOMS[spec.kind](world, spec); scene.add(room.group); fitLight();
  // a test's start and views may be plain values, or functions of the built room
  const given = v => typeof v === 'function' ? v(room) : v, start = given(t.start) || room.start;
  views = { ...room.views };
  for (const [name, v] of Object.entries(t.views || {})) views[name] = given(v);
  views.start = { stand: start.at, yaw: start.yaw || 0, ...views.start };
  test = t; variant = null; ui.layer = null;
  setView('start');
}
// Build one variant. Only the variant's content is rebuilt: the room, the figure and the camera stay.
function build(v) {
  drop(content); world.clear(); tasks = [];
  content = new THREE.Group(); scene.add(content);
  const to = { group: content, world, keep: false };
  kit = createKit({ to, look: lookOf(v), fx });
  built = { M, room, kit, props: makeProps(to), figure: (who, at) => standIn(to, who, at),
            spot: s => world.spots.push({ x: s.at[0], z: s.at[1], radius: 1.2, ...s }),
            each: fn => tasks.push(fn), say: toast, fx, group: content, world };
  try { v.build(built); } catch (e) { console.error(`Variant ${v.key} of "${test.id}" failed to build:`, e); toast(`Variant ${v.key} failed to build. See the console.`); }
  variant = v;
  explain(); settle(0, true); panel();
  if (!AUTO) { Q.set('test', test.id); Q.set('variant', v.key); history.replaceState(null, '', `?${Q}`); }
}
// A look is named by its id (the file name in looks/) or handed over as a module. A missing one falls back to plain.
function lookOf(v) {
  const want = ui.look || v.look || test.look || CFG.look;
  return typeof want === 'string' ? LOOKS[want] || LOOKS.plain : want;
}
async function loadLooks() {
  const ids = new Set([CFG.look, ui.look, ...TESTS.flatMap(t => [t.look, ...t.variants.map(v => v.look)])].filter(id => typeof id === 'string' && !LOOKS[id]));
  await Promise.all([...ids].map(id => import(`./looks/${id}.js`).then(m => { LOOKS[id] = m; }, () => console.warn(`Look "${id}" could not be loaded from looks/${id}.js: the plain look stands in.`))));
}
// A test's own keys: actions: [{ key, label, run(ctx) }] on the test or on a variant. ctx is what build() was given.
const actions = () => [...(test.actions || []), ...(variant?.actions || [])];
const codeOf = key => key.length > 1 ? key : /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`;
function runAction(key) {
  const a = actions().find(x => x.key === key || codeOf(x.key) === key);
  if (!a) return null;
  try { return a.run(built) ?? true; } catch (e) { console.error(`Action "${a.label}" of "${test.id}" failed:`, e); return null; }
}
function select(testId, variantKey) {
  const t = TESTS.find(x => x.id === testId) || (testId ? null : test || TESTS[0]);
  if (!t) return false;
  if (t !== test) openTest(t);
  const v = t.variants.find(x => x.key === variantKey) || (variantKey ? null : variant || t.variants[0]);
  if (!v) return false;
  build(v);
  return true;
}
// A named view.
//   stand: [x, z], yaw, pitch   puts the figure there and follows it over the shoulder
//   eye: [x, y, z], look: [x, y, z], fov   a fixed camera
//   from: [x, y, z], fov        a fixed camera that backs off along that direction until the whole room is in frame
function setView(name) {
  const v = views[name];
  if (!v) return false;
  view = name;
  if (v.stand) { Object.assign(me, { x: v.stand[0], z: v.stand[1], y: 0, yaw: v.yaw || 0, squeeze: false, crouch: false, h: M.character.height }); cam.yaw = me.yaw; cam.pitch = v.pitch ?? CFG.cam.pitch; if (variant) settle(0, true); }
  cam.fixed = v.eye || v.from ? fixedView(v) : null;
  cam.len = Infinity; follow(0);
  return true;
}
function fixedView(v) {
  const f = { fov: v.fov || M.camera.fov, eye: v.eye, look: v.look, from: v.from };
  if (v.from) {
    const { x0, x1, z0, z1 } = room.bounds, c = new THREE.Vector3((x0 + x1) / 2, room.height * 0.35, (z0 + z1) / 2), dir = new THREE.Vector3(...v.from).normalize();
    const corners = [x0, x1].flatMap(x => [0, room.height].flatMap(y => [z0, z1].map(z => new THREE.Vector3(x, y, z))));
    camera.fov = f.fov; camera.updateProjectionMatrix();
    for (let d = 3; d < 90; d += 0.25) {
      camera.position.copy(c).addScaledVector(dir, d); camera.lookAt(c); camera.updateMatrixWorld();
      if (corners.every(p => { const q = p.clone().project(camera); return Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95; })) break;
    }
    f.eye = camera.position.toArray(); f.look = c.toArray();
  }
  f.yaw = Math.atan2(f.eye[0] - f.look[0], f.eye[2] - f.look[2]);
  return f;
}

// ---------------------------------------------------------------- the body
// Does the body fit at (x, z)? Returns the ground height or null. Sideways, the body is thinner,
// but only a gap of at least METRICS.gap.squeeze counts as a way through.
function fits(x, z, sideways, h = me.h) {
  if (!sideways) return world.ground(x, z, me.y, h, M.character.radius);
  const g = world.ground(x, z, me.y, h, M.character.squeezeRadius);
  return g !== null && world.width(x, z, me.y + M.character.step, me.y + h) >= M.gap.squeeze - CFG.slack ? g : null;
}
const narrow = (x, z) => fits(x, z, true) !== null && world.width(x, z, me.y + M.character.step, me.y + me.h) < 2 * M.character.radius;

// If something has grown into the body (a closing fold, a new variant), move it to the nearest free place.
function settle(dt, atOnce = false) {
  if (fits(me.x, me.z, false) !== null) return;
  // sideways is fine while a narrow way is open here or within a step: in it, or at its mouth
  const tight = AROUND.some(([ax, az]) => narrow(me.x + ax * CFG.probe, me.z + az * CFG.probe));
  if (tight && fits(me.x, me.z, true) !== null) { me.squeeze = true; return; }
  const spot = world.free(me.x, me.z, (x, z) => fits(x, z, false) !== null);
  if (!spot) return;
  const d = Math.hypot(spot[0] - me.x, spot[1] - me.z), go = atOnce ? d : Math.min(d, CFG.shove * dt);
  me.x += (spot[0] - me.x) / d * go; me.z += (spot[1] - me.z) / d * go;
  if (go === d) me.squeeze = false;
}

// Walk toward (dx, dz) in the world; a length of 1 is full speed.
function walk(dx, dz, dt) {
  const len = Math.hypot(dx, dz), moving = len > 0.05;
  me.pace = lerp(me.pace, moving ? 1 : 0, Math.min(1, dt * 10));
  if (me.squeeze && fits(me.x, me.z, false) !== null) me.squeeze = false;
  if (!moving) return;
  const ux = dx / len, uz = dz / len;
  const pace = () => (me.squeeze ? CFG.squeezeWalk : me.crouch ? CFG.crouchWalk : CFG.walk) * Math.min(1, len) * dt;
  const go = sideways => {
    const d = pace() * (sideways && !me.squeeze ? CFG.squeezeWalk / CFG.walk : 1), mx = ux * d, mz = uz * d;
    let moved = false;
    if (Math.abs(mx) > 1e-7 && fits(me.x + mx, me.z, sideways) !== null) { me.x += mx; moved = true; }
    if (Math.abs(mz) > 1e-7 && fits(me.x, me.z + mz, sideways) !== null) { me.z += mz; moved = true; }
    if (moved) return true;
    for (const off of SIDESTEPS) {                       // blocked straight ahead: slide toward a free place beside the way
      if (fits(me.x + mx - uz * off, me.z + mz + ux * off, sideways) === null) continue;
      const sx = -uz * Math.sign(off) * d, sz = ux * Math.sign(off) * d;
      if (fits(me.x + sx, me.z + sz, sideways) === null) return false;
      me.x += sx; me.z += sz;
      return true;
    }
    return false;
  };
  if (!go(me.squeeze) && !me.squeeze) {
    // turn sideways only when there really is a narrow way ahead, not for every wall
    const way = [0, ...SIDESTEPS].some(off => narrow(me.x + ux * CFG.probe - uz * off, me.z + uz * CFG.probe + ux * off));
    if (way && go(true)) me.squeeze = true;
  }
  me.stride += dt * (me.squeeze ? 6 : 10);
  me.yaw += clamp(wrap(Math.atan2(-ux, -uz) + (me.squeeze ? Math.PI / 2 : 0) - me.yaw), -CFG.turn * dt, CFG.turn * dt);
}
// Crouch and stand, step up and down, ease the pose.
function stand(dt) {
  const full = M.character.height;
  if (me.crouch) me.h = M.character.crouch; else if (me.h < full && fits(me.x, me.z, me.squeeze, full) !== null) me.h = full;
  const g = fits(me.x, me.z, me.squeeze);
  if (g !== null) me.y += clamp(g - me.y, -4 * dt, 4 * dt);
  me.low = lerp(me.low, me.h < full ? 1 : 0, Math.min(1, dt * 10));
  me.tuck = lerp(me.tuck, me.squeeze ? 1 : 0, Math.min(1, dt * 8));
  if (me.swing > 0) me.swing = me.swing + dt / 0.3 > 1 ? 0 : me.swing + dt / 0.3;
  me.cast = Math.max(0, me.cast - dt / 0.5);
}

// ---------------------------------------------------------------- the camera
// Over the shoulder, on an arm that shortens the moment anything solid is between the camera and the
// figure, and eases back out. Every box is grown by METRICS.camera.probe for this test, so the camera
// keeps that distance from every surface and can never sit inside one.
function follow(dt) {
  if (cam.fixed || !room) return;
  const k = me.h / M.character.height, f = facing(cam.yaw, cam.pitch);
  const pivot = { x: me.x, y: me.y + (cam.first ? M.character.eye : M.camera.pivot) * k, z: me.z };
  let d = f, len = 0;
  if (!cam.first) {
    const back = lerp(M.camera.distanceIndoor, lerp(M.camera.min, M.camera.distanceIndoor, CFG.cam.squeeze), me.tuck), side = M.camera.shoulder * (1 - me.tuck);
    const off = { x: -f.x * back + Math.cos(cam.yaw) * side, y: -f.y * back, z: -f.z * back - Math.sin(cam.yaw) * side };
    len = Math.hypot(off.x, off.y, off.z); d = { x: off.x / len, y: off.y / len, z: off.z / len };
    const hit = world.ray(pivot, d, len, M.camera.probe, b => b.cam);
    cam.len = len = Math.min(hit ? hit.t : len, cam.len + CFG.cam.ease * dt);
  } else cam.len = 0;
  camera.position.copy(along(pivot, d, len));
  camera.rotation.set(cam.pitch, cam.yaw, 0);
}
function aimCamera() {
  const fov = cam.fixed?.fov || M.camera.fov;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (cam.fixed) { camera.position.set(...cam.fixed.eye); camera.lookAt(...cam.fixed.look); }
  me.fig.group.visible = !!cam.fixed || (!cam.first && cam.len >= M.camera.min);
  me.fig.group.position.set(me.x, me.y, me.z); me.fig.group.rotation.y = me.yaw;
  me.fig.pose({ stride: me.stride, walk: me.pace, crouch: me.low, squeeze: me.tuck, swing: me.swing, cast: me.cast });
  camera.updateMatrixWorld();
  room.cut(camera.position);
}

// ---------------------------------------------------------------- fire, blade, interact
// Both act on what the figure faces. With aim, the figure first turns to where the middle of the screen points.
function strike(kind, aim = true, force = false) {
  if (me.wait[kind] > 0 && !force) return null;
  me.wait[kind] = CFG[kind].wait;
  const o = { x: me.x, y: me.y + M.character.eye * 0.8 * me.h / M.character.height, z: me.z };
  if (aim && !cam.fixed) me.yaw = cam.yaw;
  let d = facing(me.yaw);
  if (aim && !cam.fixed) {
    // aim at what the middle of the screen shows, starting level with the figure so nothing behind it counts
    const f = facing(cam.yaw, cam.pitch), from = along(camera.position, f, cam.len), hit = world.ray(from, f, 30);
    d = f;
    if (!hit || hit.t > 0.5) { const to = along(from, f, hit ? hit.t : 30), n = Math.hypot(to.x - o.x, to.y - o.y, to.z - o.z); d = { x: (to.x - o.x) / n, y: (to.y - o.y) / n, z: (to.z - o.z) / n }; }
  }
  if (kind === 'fire') {
    // a short cone of flame: it stops at the first thing it touches, and heats what is close to that point
    me.cast = 1; fx.sound('fire');
    let reach = CFG.fire.range, met = null;
    for (let s = 0.3; s <= CFG.fire.range && !met; s += 0.1) {
      const p = along(o, d, s), near = world.nearest(p.x, p.y, p.z);
      if (near.box && near.d < 0.05 + s * CFG.fire.spread) { met = near.box; reach = s; }
    }
    const at = along(o, d, reach), burnt = new Set();
    fx.flame(along(o, d, 0.35), at);
    for (const b of world.boxes) if (!b.off && b.part?.burn && world.dist(b, at.x, at.y, at.z) < CFG.fire.heat) burnt.add(b.part);
    const order = [...burnt].sort((a, b) => (a.type === 'fold') - (b.type === 'fold'));          // a fold has the last word on screen
    for (const p of order) p.burn(at);
    return { met: met?.name || null, burnt: order.map(p => p.name) };
  }
  me.swing = 0.001; fx.sound('swing');
  const hit = world.ray(o, d, CFG.blade.reach, CFG.blade.pad);
  if (hit) hit.box.part?.cut?.(along(o, d, hit.t), { o, d });
  return { met: hit?.box.name || null, cut: hit?.box.part?.cut ? hit.box.part.name : null };
}
const nearSpot = () => world.spots.filter(s => Math.hypot(s.x - me.x, s.z - me.z) <= s.radius).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] || null;
function interact() {
  const s = nearSpot();
  if (!s) return null;
  if (s.say) toast(s.say);
  s.use?.(s);
  return s.prompt || s.say || 'used';
}

// ---------------------------------------------------------------- explain views and the panel
function explain() {
  const layers = kit.layers();
  if (ui.layer !== null && ui.layer >= layers.length) ui.layer = null;
  kit.show({ roles: ui.roles, upto: ui.layer });
  room.guides.visible = ui.grid;
  const counts = kit.counts().roles, lines = [];
  if (ui.roles) lines.push('<b>Role of each part</b>', ...Object.entries(ROLES).map(([id, r]) =>
    `<span class="swatch" style="background:#${r.colour.toString(16).padStart(6, '0')}"></span>${id}: ${r.says} <i>(${counts[id] || 0})</i>`));
  if (ui.layer !== null) {
    const l = layers[ui.layer];
    lines.push(`<b>Layers, step ${ui.layer + 2} of ${layers.length + 1}</b>`, l ? `+ ${l.id}: ${l.says} <i>(${l.count})</i>` : 'the room only, nothing grown');
  }
  if (ui.grid) lines.push('<b>Grid</b> one square is 1 m. The rod by each door has a band every 0.5 m.');
  $('explain').innerHTML = lines.join('<br>'); $('explain').hidden = !lines.length;
}
function panel() {
  const i = TESTS.indexOf(test), card = COSTS[test.id]?.[variant.key] || {}, pick = ui.picks[test.id];
  $('count').textContent = `Test ${i + 1} of ${TESTS.length}${TESTS.length > 1 ? ' · Tab: next test' : ''}`;
  $('title').textContent = test.title; $('question').textContent = test.question;
  $('variants').innerHTML = test.variants.map((v, n) => `<button data-do="variant ${n}" class="${v === variant ? 'on' : ''}">${n + 1} · ${v.key} · ${v.name}${pick === v.key ? ' ★' : ''}</button>`).join('');
  $('differs').textContent = variant.differs;
  const own = actions();
  for (const a of own) if (KEYS[codeOf(a.key)]) console.warn(`Action "${a.label}" asks for key ${a.key}, which the harness already uses. It still runs from its button and from __flesh.act("${a.key}").`);
  $('actions').innerHTML = own.map(a => `<button data-do="act ${a.key}">${a.key.toUpperCase()} · ${a.label}</button>`).join(''); $('actions').hidden = !own.length;
  $('extra').innerHTML = own.length ? own.map(a => `<b>${a.key.toUpperCase()}</b> ${a.label}`).join(' · ') + '<br>' : '';
  $('card').innerHTML = ['build', 'size', 'risk', 'verdict'].map(f => `<dt>${f}</dt><dd>${card[f] || 'not reviewed yet'}</dd>`).join('');
  $('hud').hidden = !ui.hud;
}
function toast(text) { $('toast').textContent = text; $('toast').style.opacity = 1; toastLeft = 3.2; }
fx.say = toast;
function picksText() {
  return [`The Flesh, round ${CFG.round}: picks`, ...TESTS.map(t => { const v = t.variants.find(x => x.key === ui.picks[t.id]); return `${t.id} (${t.title}): ${v ? `${v.key} · ${v.name}` : 'no pick yet'}`; })].join('\n');
}

// ---------------------------------------------------------------- commands: keys, clicks and touch all end up here
function command(name, arg) {
  if (!AUTO) fx.wake();
  if (name === 'fire' || name === 'blade') strike(name);
  else if (name === 'act') runAction(arg);
  else if (name === 'interact') { if (!interact()) toast('Nothing to use here.'); }
  else if (name === 'crouch') me.crouch = !me.crouch;
  else if (name === 'person') { cam.first = !cam.first; cam.fixed = null; cam.len = Infinity; toast(cam.first ? 'First person, for comparison.' : 'Third person.'); }
  else if (name === 'wide') { if (cam.fixed) { cam.fixed = null; cam.len = Infinity; view = null; } else if (views.wide) { cam.fixed = fixedView(views.wide); view = 'wide'; } }
  else if (name === 'variant') { const v = test.variants[arg]; if (v && v !== variant) build(v); }
  else if (name === 'cycle') build(test.variants[(test.variants.indexOf(variant) + 1) % test.variants.length]);
  else if (name === 'next') { const t = TESTS[(TESTS.indexOf(test) + 1) % TESTS.length]; if (t !== test) select(t.id); else toast('This is the only test so far.'); }
  else if (name === 'roles') { ui.roles = !ui.roles; explain(); }
  else if (name === 'layers') { const n = kit.layers().length; ui.layer = ui.layer === null ? -1 : ui.layer + 1 >= n ? null : ui.layer + 1; explain(); settle(0, true); }
  else if (name === 'grid') { ui.grid = !ui.grid; explain(); }
  else if (name === 'hud') { ui.hud = !ui.hud; $('hud').hidden = !ui.hud; }
  else if (name === 'small') $('panel').classList.toggle('small');
  else if (name === 'pick') { ui.picks[test.id] = variant.key; try { localStorage.setItem(`flesh${CFG.round}.picks`, JSON.stringify(ui.picks)); } catch { /* kept in memory */ } panel(); toast(`Picked ${variant.key} · ${variant.name} for this test. P shows all picks.`); }
  else if (name === 'picks') { const box = $('picks'); box.hidden = !box.hidden; if (!box.hidden) { document.exitPointerLock?.(); box.querySelector('textarea').value = picksText(); box.querySelector('textarea').select(); } }
  else if (name === 'reset') { build(variant); setView('start'); toast('Reset.'); }
}
const press = text => { const [name, arg] = text.split(' '); command(name, arg === undefined || Number.isNaN(+arg) ? arg : +arg); };
const KEYS = { KeyF: 'fire', Space: 'blade', KeyE: 'interact', KeyC: 'crouch', KeyV: 'person', KeyO: 'wide', Tab: 'next', KeyX: 'roles', KeyL: 'layers', KeyG: 'grid', KeyH: 'hud',
               Enter: 'pick', KeyP: 'picks', KeyR: 'reset', Digit1: 'variant 0', Digit2: 'variant 1', Digit3: 'variant 2' };
function controls() {
  const lock = () => { if (!TOUCH) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* the page still works unlocked */ } };
  $('start').addEventListener('click', () => { $('start').hidden = true; running = true; fx.wake(); lock(); });
  canvas.addEventListener('click', () => { if (running && !TOUCH && document.pointerLockElement !== canvas) lock(); });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return;
    cam.yaw -= e.movementX * CFG.cam.mouse; cam.pitch = clamp(cam.pitch - e.movementY * CFG.cam.mouse, CFG.cam.low, CFG.cam.high); });
  addEventListener('mousedown', e => { if (running && document.pointerLockElement === canvas) command(e.button === 2 ? 'fire' : 'blade'); });
  addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA' && e.code !== 'KeyP' && e.code !== 'Escape') return;
    if (e.code === 'Tab' || e.code === 'Space' || e.code === 'Enter') e.preventDefault();
    if (e.code === 'Escape') $('picks').hidden = true;
    if (input.keys[e.code] || e.ctrlKey || e.metaKey) return;
    input.keys[e.code] = true;
    if (!running) return;
    const own = actions().find(a => codeOf(a.key) === e.code);
    if (KEYS[e.code]) press(KEYS[e.code]); else if (own) command('act', own.key);
  });
  addEventListener('keyup', e => { input.keys[e.code] = false; });
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; b.blur(); press(b.dataset.do); });
  if (!TOUCH) return;
  // phone: the left half of the screen is a move stick, the right half looks around
  document.body.classList.add('touch');
  let look = null;
  const nub = $('stick');
  canvas.addEventListener('touchstart', e => { e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth / 2 && !input.stick) { input.stick = { id: t.identifier, x: t.clientX, y: t.clientY }; nub.style.cssText = `display:block;left:${t.clientX}px;top:${t.clientY}px`; }
      else if (!look) look = { id: t.identifier, x: t.clientX, y: t.clientY };
    } }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault();
    for (const t of e.changedTouches) {
      const s = input.stick;
      if (s && t.identifier === s.id) { input.s = clamp((t.clientX - s.x) / 55, -1, 1); input.f = clamp((s.y - t.clientY) / 55, -1, 1); nub.firstElementChild.style.transform = `translate(${input.s * 28}px,${-input.f * 28}px)`; }
      if (look && t.identifier === look.id) { cam.yaw -= (t.clientX - look.x) * CFG.cam.touch; cam.pitch = clamp(cam.pitch - (t.clientY - look.y) * CFG.cam.touch, CFG.cam.low, CFG.cam.high); look.x = t.clientX; look.y = t.clientY; }
    } }, { passive: false });
  const end = e => { for (const t of e.changedTouches) {
    if (input.stick && t.identifier === input.stick.id) { input.stick = null; input.f = input.s = 0; nub.style.display = 'none'; nub.firstElementChild.style.transform = ''; }
    if (look && t.identifier === look.id) look = null; } };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
}

// ---------------------------------------------------------------- time
// tick() moves the world one fixed step. draw() shows it. The automation hooks call them directly.
function tick(dt) {
  time += dt;
  for (const k in me.wait) me.wait[k] = Math.max(0, me.wait[k] - dt);
  settle(dt);
  if (input.world) walk(input.world[0], input.world[1], dt);
  else {
    const K = input.keys, f = input.stick ? input.f : (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), s = input.stick ? input.s : (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
    const yaw = cam.fixed ? cam.fixed.yaw : cam.yaw, sin = Math.sin(yaw), cos = Math.cos(yaw);
    walk(-sin * f + cos * s, -cos * f - sin * s, dt);
  }
  stand(dt);
  kit.step(dt, time); fx.step(dt);
  for (const task of tasks) task(dt, time);
  follow(dt);
  if (toastLeft > 0 && (toastLeft -= dt) <= 0) $('toast').style.opacity = 0;
}
function draw(dt) {
  kit.present(dt, time);
  aimCamera();
  renderer.render(scene, camera);
  const spot = nearSpot();
  $('prompt').textContent = spot?.prompt ? `E: ${spot.prompt}` : '';
  $('dot').hidden = !!cam.fixed;
}
let last = performance.now(), owed = 0;
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  if (running) { owed += real; for (let n = 0; owed >= CFG.step && n < 6; n++) { tick(CFG.step); owed -= CFG.step; } if (owed > CFG.step) owed = 0; }
  draw(real);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- automation: window.__flesh
function report() {
  const c = camera.position, near = world.nearest(c.x, c.y, c.z, b => (b.cam || b.body) && !(cam.fixed && (b.kind === 'wall' || b.kind === 'ceiling')));
  const { parts, roles } = kit.counts();
  return {
    test: test.id, variant: variant.key, view: view || 'free', look: kit.look.id, time: round(time),
    character: { x: round(me.x), y: round(me.y), z: round(me.z), yaw: round(me.yaw), squeezing: me.squeeze, crouching: me.crouch, fits: fits(me.x, me.z, me.squeeze) !== null },
    camera: { x: round(c.x), y: round(c.y), z: round(c.z), mode: cam.fixed ? 'fixed' : cam.first ? 'first person' : 'follow', arm: cam.fixed ? null : round(cam.len),
              inside: near.d === 0 ? near.box.name || near.box.kind : null, clearance: round(near.d), nearest: near.box?.name || null, figureShown: me.fig.group.visible },
    gaps: kit.gaps(), largestPiece: kit.largest(), parts, roles, layers: kit.layers().map(l => l.id),
    explain: { roles: ui.roles, layer: ui.layer, grid: ui.grid }, picks: { ...ui.picks },
    drawn: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles },
  };
}
function hooks() {
  const whenReady = fn => (...args) => { if (!kit) throw new Error('The page is still loading: await __flesh.ready first.'); return fn(...args); };
  const steps = (seconds, each) => { for (let n = Math.max(0, Math.round(seconds / CFG.step)); n > 0; n--) { each?.(); tick(CFG.step); } };
  const all = {
    tests: () => TESTS.map(t => ({ id: t.id, title: t.title, question: t.question, variants: t.variants.map(v => v.key), views: Object.keys(t === test ? views : { start: 1, wide: 1, ...t.views }) })),
    set: (testId, variantKey) => select(testId, variantKey),
    view: name => setView(name),
    // advance in fixed steps, then draw one frame
    step: (seconds = 0) => { steps(seconds); draw(seconds); return round(time); },
    teleport: (x, z, yaw = 0) => { Object.assign(me, { x, z, yaw, squeeze: false }); cam.yaw = yaw; cam.fixed = null; cam.len = Infinity; view = null; settle(0, true); follow(0); return report().character; },
    // walk toward (dx, dz) in the world for some seconds; says where the figure ended up and whether it squeezed
    move: (dx, dz, seconds = 1) => {
      const from = [me.x, me.z]; let squeezed = false;
      input.world = [dx, dz]; steps(seconds, () => { squeezed = squeezed || me.squeeze; }); input.world = null;
      return { ...report().character, squeezed: squeezed || me.squeeze, went: round(Math.hypot(me.x - from[0], me.z - from[1])) };
    },
    // turn the camera without moving the figure
    look: (yaw, pitch = cam.pitch) => { cam.yaw = yaw; cam.pitch = clamp(pitch, CFG.cam.low, CFG.cam.high); cam.fixed = null; cam.len = Infinity; follow(0); return report().camera; },
    fire: () => strike('fire', false, true),
    cut: () => strike('blade', false, true),
    act: key => runAction(key),                // one of the test's own actions
    interact: () => interact(),
    key: name => press(name),                  // any harness command by name: 'roles', 'layers', 'grid', 'pick', 'variant 1' ...
    state: report,
    measure: () => room.measure(),
  };
  return Object.fromEntries(Object.entries(all).map(([name, fn]) => [name, whenReady(fn)]));
}

// ---------------------------------------------------------------- start
// ?test= ?variant= ?view= ?hud=0 ?auto=1, and for builders: ?try=<id> loads tests/<id>.js without the
// registry, ?look=<id> shows every variant in that look, ?room=<kind> opens a bare room.
async function boot() {
  ui.look = Q.get('look');
  const tried = (Q.get('try') || '').split(',').filter(Boolean);
  for (const id of tried) await import(`./tests/${id}.js`).then(t => TESTS.push(t), e => console.error(`tests/${id}.js could not be loaded:`, e));
  await loadLooks();
  fit(); controls();
  const kind = Q.get('room');
  if (kind && ROOMS[kind]) TESTS.unshift({ id: 'room', title: `The empty ${kind}`, question: 'A bare room, to check sizes against the metrics.', room: kind, views: {},
    variants: [{ key: 'A', name: 'Empty', differs: 'Nothing has been placed.', build() {} }] });
  if (!select(Q.get('test') || (kind ? 'room' : tried[0] || ''), Q.get('variant') || '')) select('', '');
  if (Q.get('view')) setView(Q.get('view'));
  $('start').hidden = AUTO;
  if (AUTO) draw(0); else requestAnimationFrame(frame);
}
window.__flesh = { ready: boot(), ...hooks() };
