// The staff made from a cyclops eye. It stands along y and the middle of the eye is at y = 3.3.
import * as THREE from 'three';
import { TAU, arc, box, grained, lathe, leaf, mix, pieceKit, smooth, surface, tube, v3 } from './kit.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const EYE = v3(0, 3.3, 0), GAZE_TURN = (55 * Math.PI) / 180, GAZE_TILT = 0.13; // where the eye is and where it looks (from x towards z)
export const GAZE = v3(Math.cos(GAZE_TILT) * Math.cos(GAZE_TURN), -Math.sin(GAZE_TILT), Math.cos(GAZE_TILT) * Math.sin(GAZE_TURN));

// ---- parts
// Shape rule: every part from the future (steel, energy) is palm-sized, because nothing bigger fits through the time machine. Whatever looks big is a chain of small parts.
// From the wizard's own age: wood, bronze, forged spikes, wrapping.
export const SPIKES = 6, SPIKE_ANGLE = (k) => ((k * 60 + 30) * Math.PI) / 180, SPIKE_Z = 0.62;
export function buildStaff(makeMaterial) {
  const { root, parts, owner, part, leafOn, finish, takeApart } = pieceKit(makeMaterial);

  // foot
  let p = part('foot', [0, -1.7, 0]);
  p.add('bronze', lathe([[0, -4.0], [0.3, -4.0], [0.34, -4.05], [0.34, -4.22], [0.29, -4.28], [0.24, -4.62], [0.17, -4.7], [0.1, -4.74], [0.012, -5.35], [0, -5.35]], 8));
  p.add('steel', lathe([[0.33, -4.07], [0.38, -4.1], [0.38, -4.17], [0.33, -4.2]], 32));
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5, c = Math.cos(a), s = Math.sin(a); p.add('wood', tube([v3(c * 0.3, -3.92, s * 0.3), v3(c * 0.42, -4.25, s * 0.42), v3(c * 0.3, -4.6, s * 0.3), v3(c * 0.34, -4.9, s * 0.34), v3(c * 0.5, -5.05, s * 0.5)], (t, q) => (0.085 * (1 - t) + 0.012) * (1 + 0.1 * Math.cos(3 * q)), { n: 9, m: 26 })); }

  // lower shaft
  p = part('lowerShaft', [0, -1.15, 0]);
  p.add('wood', tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => v3(Math.sin(t * Math.PI) * 0.16, mix(-4.02, -2.12, t), Math.sin(t * TAU) * 0.05)), grained([0.22, 0.27], { knots: [[0.3, 3.4, 0.12], [0.78, 0.4, 0.08]] }), { n: 26, m: 60 }));
  p.add('bronze', lathe([[0, -2.14], [0.15, -2.14], [0.15, -1.84], [0.12, -1.8], [0, -1.8]], 12));
  leafOn(p, v3(0.36, -2.72, 0.12), v3(0.9, 0.55, 0.4), 0.42, 0.12);

  // clamp: a palm-sized part from the future, strapped to the wood
  p = part('clamp', [-1.7, -1.15, 0.5], 0.15);
  { const inner = new THREE.Group(); inner.position.set(0.15, -3.02, 0); inner.rotation.set(0, -0.3, 0.05); p.g.add(inner); // inner: z is forward, the front of the box faces the camera
    p.add('steel', box(0.44, 0.56, 0.2, 0.05), (m) => m.position.set(0, 0, 0.34), inner); p.add('steel', box(0.3, 0.12, 0.1, 0.03), (m) => m.position.set(0, 0.17, 0.45), inner);
    p.add('energy', box(0.24, 0.05, 0.03, 0.01), (m) => m.position.set(0, 0.17, 0.51), inner); p.add('energy', lathe([[0, 0.03], [0.06, 0.03], [0.075, 0], [0.075, -0.03]], 18), (m) => { m.position.set(0, -0.09, 0.45); m.rotation.x = Math.PI / 2; }, inner);
    for (const [x, y] of [[-0.15, -0.2], [0.15, -0.2]]) p.add('bronze', lathe([[0, 0.025], [0.03, 0.02], [0.036, 0]], 8), (m) => { m.position.set(x, y, 0.445); m.rotation.x = Math.PI / 2; }, inner);
    for (const y of [0.18, -0.18]) p.add('steel', arc([[-0.02, -0.045], [0.035, -0.045], [0.035, 0.045], [-0.02, 0.045]], 0.285, 0, TAU * 0.999, 30), (m) => { m.position.y = y; m.rotation.x = Math.PI / 2; }, inner);
    p.add('energy', tube([v3(0.12, 0.27, 0.36), v3(0.2, 0.5, 0.4), v3(0.12, 0.74, 0.36), v3(0.02, 0.9, 0.34)], () => 0.028, { n: 8, m: 22 }), null, inner); }

  p = part('lowerBand', [0, -0.62, 0]);
  p.add('bronze', lathe([[0.16, -2.16], [0.3, -2.16], [0.36, -2.1], [0.36, -1.96], [0.3, -1.9], [0.16, -1.9]], 32));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; p.add('bronze', lathe([[0, 0.04], [0.045, 0.03], [0.055, 0], [0.055, -0.02]], 8), (m) => { m.position.set(Math.cos(a) * 0.36, -2.03, Math.sin(a) * 0.36); m.rotation.set(0, -a, -Math.PI / 2, 'YXZ'); }); }

  // grip
  p = part('grip', [0, 0, 0]);
  p.add('wood', lathe([[0, -1.92], [0.2, -1.92], [0.22, -1.5], [0.23, -1.08], [0.21, -0.6], [0.2, -0.24], [0, -0.24]], 24));
  { const tur = 11.5, n = 260, L = []; for (let k = 0; k <= n; k++) { const t = k / n, a = t * tur * TAU, r = 0.235 + 0.03 * Math.sin(t * Math.PI); L.push(v3(Math.cos(a) * r, mix(-1.84, -0.32, t), Math.sin(a) * r)); } p.add('wrap', tube(L, () => 0.075, { n: 9, m: 420 })); }

  // power selector: three small plates on a bronze band. The symbol of the chosen power turns to the front: triangle burns, ring enlarges, dot shrinks
  p = part('selector', [0, 0.62, 0]);
  p.add('bronze', lathe([[0.16, -0.27], [0.33, -0.27], [0.4, -0.22], [0.37, -0.17], [0.37, 0.05], [0.4, 0.1], [0.33, 0.15], [0.16, 0.15]], 36, 0.4));
  const drum = new THREE.Group(); p.g.add(drum);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU, face = new THREE.Group(); face.rotation.y = a; drum.add(face); p.add('steel', box(0.42, 0.34, 0.12, 0.04), (m) => m.position.set(0, -0.06, 0.4), face); const place = (m) => m.position.set(0, -0.06, 0.47);
    if (k === 0) p.add('energy', new THREE.CylinderGeometry(0.115, 0.115, 0.05, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), (m) => m.position.set(0, -0.075, 0.47), face); if (k === 1) p.add('energy', new THREE.TorusGeometry(0.09, 0.025, 8, 28), place, face); if (k === 2) p.add('energy', new THREE.SphereGeometry(0.045, 14, 10), place, face); }

  // woven shaft and the three-cell core inside it
  p = part('weave', [0, 1.25, 0]);
  for (let k = 0; k < 3; k++) { const L = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = (k / 3) * TAU + t * 3.5, r = 0.1 + 0.17 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.7; L.push(v3(Math.cos(a) * r, mix(0.06, 1.84, t), Math.sin(a) * r)); } p.add('wood', tube(L, grained([0.125, 0.115], { deep: 0.1, twist: 1.5, knots: k === 1 ? [[0.45, 1.2, 0.07]] : [] }), { n: 14, m: 56 })); }
  leafOn(p, v3(-0.24, 0.72, 0.12), v3(-0.9, 0.45, 0.35), 0.62, 0.17); leafOn(p, v3(0.24, 1.25, 0.1), v3(0.9, 0.7, 0.4), 0.5, 0.14);
  p = part('core', [1.4, 1.25, 0], 0.15);
  for (let k = 0; k < 3; k++) { const y = 0.14 + k * 0.56; p.add('energy', lathe([[0.05, y + 0.08], [0.088, y + 0.1], [0.088, y + 0.42], [0.05, y + 0.44]], 14)); for (const u of [y, y + 0.42]) p.add('steel', lathe([[0, u], [0.085, u], [0.1, u + 0.02], [0.1, u + 0.08], [0.085, u + 0.1], [0, u + 0.1]], 8)); }

  p = part('collar', [0, 1.95, 0]);
  p.add('bronze', lathe([[0.12, 1.72], [0.33, 1.72], [0.42, 1.8], [0.42, 1.98], [0.36, 2.06], [0.3, 2.14], [0.12, 2.14]], 6, 0.4));
  for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * TAU; p.add('bronze', lathe([[0, 0.04], [0.04, 0.03], [0.05, 0], [0.05, -0.02]], 8), (m) => { m.position.set(Math.cos(a) * 0.37, 1.89, Math.sin(a) * 0.37); m.rotation.set(0, -a, -Math.PI / 2, 'YXZ'); }); }

  // branches hold the eye. [distance from the axis, y, angle offset]
  const branch = (name, angle, list, r, away) => {
    const q = part(name, away, 0.1), at = ([u, y, k = 0]) => v3(Math.cos(angle + k) * u, y, Math.sin(angle + k) * u), L = list.map(at);
    q.add('wood', tube(L, (t, a) => (mix(r, 0.03, t ** 1.25) + 0.05 * Math.exp(-(((t - 0.4) / 0.045) ** 2)) * Math.max(0, Math.cos(a - 1)) ** 2) * (1 + 0.12 * Math.cos(3 * a + t * 13) + 0.04 * Math.sin(5 * a + 9 * t)), { n: 18, m: 80 })); return { q, at };
  };
  const back = branch('greatBranch', GAZE_TURN + Math.PI, [[0.1, 1.98], [0.55, 2.08], [1.12, 2.5, 0.05], [1.36, 3.25, 0.1], [1.22, 4.1, 0.08], [0.76, 4.76, 0], [0.12, 5.02], [-0.34, 5.0], [-0.62, 4.82], [-0.7, 4.62]], 0.2, [-2.3, 3.7, -0.6]);
  const right = branch('rightBranch', GAZE_TURN - 1.72, [[0.1, 1.98], [0.55, 2.1], [1.1, 2.45], [1.34, 3.1, -0.05], [1.3, 3.75, -0.1], [1.42, 4.2, -0.15], [1.72, 4.45, -0.2]], 0.17, [2.5, 1.0, -0.4]);
  const left = branch('leftBranch', GAZE_TURN + 1.8, [[0.1, 1.98], [0.5, 2.06], [1.05, 2.3], [1.32, 2.75, 0.05], [1.32, 3.2, 0.12], [1.48, 3.6, 0.2]], 0.15, [-1.7, 2.35, 0.6]);
  for (const [k, list, r] of [[back, [[1.3, 3.65, 0.09], [1.6, 3.95, 0.05], [1.72, 4.35, 0]], 0.075], [back, [[0.98, 4.46, 0.05], [1.12, 4.84, 0], [1.05, 5.14, -0.1]], 0.06], [right, [[1.31, 2.95, 0], [1.6, 3.05, -0.1], [1.78, 3.3, -0.2]], 0.06]]) k.q.add('wood', tube(list.map(k.at), (t) => mix(r, 0.015, t), { n: 9, m: 20 }));
  leafOn(back.q, back.at([1.7, 4.3, 0]), v3(-0.6, 1, 0.3), 0.6, 0.17); leafOn(back.q, back.at([1.58, 3.92, 0.05]), v3(-1, -0.15, 0.4), 0.5, 0.14); leafOn(back.q, back.at([1.06, 5.09, -0.1]), v3(0.35, 1, 0.3), 0.5, 0.14);
  leafOn(right.q, right.at([1.76, 3.27, -0.2]), v3(1, 0.5, 0.35), 0.55, 0.15); leafOn(left.q, left.at([1.47, 3.58, 0.2]), v3(-0.55, 1, 0.5), 0.45, 0.13);

  // ---- the eye and what surrounds it, in its own space: +z is the gaze
  const facing = (q) => { q.g.position.copy(EYE); q.g.rotation.set(GAZE_TILT, Math.PI / 2 - GAZE_TURN, 0, 'YXZ'); return q; }, apart = [0, 3.05, 0], R = 0.92;
  // optic nerve: torn vessels that hang at the back and run into the collar
  p = part('nerve', [-2.7, -0.5, 0.2], 0.12);
  { const rear = GAZE.clone().multiplyScalar(-1), side = v3(-rear.z, 0, rear.x).normalize(), place = (u, y, s = 0) => v3(0, y, 0).addScaledVector(rear, u).addScaledVector(side, s);
    p.add('flesh', tube([place(0.78, 3.4), place(1.02, 3.3), place(1.02, 2.95), place(0.72, 2.62), place(0.36, 2.36), place(0.14, 2.08)], (t, a) => mix(0.23, 0.1, t) * (1 + 0.1 * Math.cos(4 * a + t * 8)), { n: 16, m: 50 }));
    for (const [s, r, u] of [[0.2, 0.05, 0.92], [-0.22, 0.06, 0.88], [0.05, 0.04, 1.16]]) p.add('flesh', tube([place(0.8, 3.45, s * 0.8), place(u + 0.14, 3.2, s * 1.4), place(u - 0.06, 2.85, s * 1.7), place(0.55, 2.42, s * 1.2), place(0.2, 2.1, s * 0.5)], () => r, { n: 9, m: 36 })); }

  p = facing(part('eye', apart)); const eye = new THREE.Group(); p.g.add(eye); // inner group: only this turns when the eye tries to look away
  { const n = 56, m = 48; p.add('eye', surface(n, m, (i, j) => { const a = (i / n) * TAU, w = (j / m) * Math.PI, r = R + 0.075 * smooth(0.52, 0.1, w); return v3(Math.cos(a) * Math.sin(w) * r, Math.sin(a) * Math.sin(w) * r, Math.cos(w) * r); }, (i, j) => [i / n, (j / m) * Math.PI]), null, eye); }

  // lens ring, from six small pieces
  p = facing(part('lens', [2.1, apart[1] - 0.75, 0.9], 0.25));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; p.add('steel', arc([[-0.07, 0.76], [0.035, 0.7], [0.075, 0.76], [0.065, 0.88], [-0.005, 0.94], [-0.065, 0.92]], 0.525, a + 0.1, a + TAU / 6 - 0.1, 8)); p.add(k % 2 ? 'energy' : 'bronze', box(0.15, 0.1, 0.13, 0.025), (m) => { m.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.85); m.rotation.z = a; }); }

  // eyelids: the skin of the cyclops. The back edge is torn, the spikes hold the front edge open
  const lid = (q, w0, w1, sign) => {
    const nv = 60, N = 16, inner = 0.95, outer = 1.05, section = []; for (let k = 0; k <= N; k++) section.push([k / N, 1]); for (let k = N; k >= 0; k--) section.push([k / N, 0]); section.push(section[0]);
    const torn = (s) => 0.16 * Math.sin(s * 31) + 0.1 * Math.sin(s * 53 + 1) + 0.07 * Math.sin(s * 97), taut = (s) => { let g = 0; for (const c of [0.5, 0.2, 0.8]) g += (c === 0.5 ? 0.12 : 0) * Math.exp(-(((s - c) / 0.07) ** 2)); return g; };
    q.add('skin', toCreasedNormals(surface(section.length - 1, nv, (i, j) => { const s = j / nv, [t, d] = section[i], w = mix(w0 + taut(s), w1 + torn(s), t), r = d ? outer + 0.055 * Math.exp(-((t / 0.08) ** 2)) + 0.02 * Math.cos(t * TAU * 4 + 3 * Math.sin(s * 5)) - 0.05 * t * t : inner, u = mix(0.035, 0.965, s) * Math.PI, b = sign * w; return v3(Math.cos(u) * r * 1.03, Math.sin(u) * Math.sin(b) * r, Math.sin(u) * Math.cos(b) * r); }, (i, j) => [j / nv, section[i][0] * (w1 - w0) * R], false), 0.7));
  };
  p = facing(part('upperLid', [0, apart[1] + 1.4, 0], 0.2)); lid(p, 0.72, 2.45, 1);
  p = facing(part('lowerLid', [0, apart[1] - 0.95, 0], 0.2)); lid(p, 0.8, 2.3, -1);

  // spike ring: twelve small modules. The even ones are pistons that push the spikes
  const HR = 1.46, ringAway = [3.7, apart[1] + 1.7, 0];
  p = facing(part('ring', ringAway, 0.05));
  for (let k = 0; k < 12; k++) { const a = ((k * 30 + 30) * Math.PI) / 180, place = (dr, dz = 0) => (m) => { m.position.set(Math.cos(a) * (HR + dr), Math.sin(a) * (HR + dr), SPIKE_Z + dz); m.rotation.z = a - Math.PI / 2; };
    if (k % 2 === 0) { p.add('steel', box(0.42, 0.3, 0.36, 0.06), place(0)); for (const s of [-1, 1]) p.add('energy', box(0.05, 0.16, 0.03, 0.01), (m) => { place(0, 0.185)(m); m.translateX(s * 0.13); }); }
    else p.add('steel', box(0.24, 0.13, 0.16, 0.03), place(0)); const o = a + (k % 2 ? 0.231 : 0.2925); p.add('bronze', arc([[-0.045, SPIKE_Z - 0.05], [0.045, SPIKE_Z - 0.05], [0.045, SPIKE_Z + 0.05], [-0.045, SPIKE_Z + 0.05]], HR, o - 0.17, o + 0.17, 5)); }

  // spikes: rough, forged by the wizard, the tips are always bloody
  p = facing(part('spikes', ringAway, 0.05)); const spikes = [];
  for (let k = 0; k < SPIKES; k++) { const a = SPIKE_ANGLE(k), g = new THREE.Group(); g.rotation.z = a - Math.PI / 2; p.g.add(g); spikes.push({ g, a });
    p.add('blood', lathe([[0, 0], [0.045, 0.12], [0.075, 0.26]], 4, 0.3), null, g); p.add('bronze', lathe([[0.075, 0.26], [0.1, 0.5], [0.105, 1.08]], 4, 0.3), null, g); p.add('bronze', lathe([[0, 1.06], [0.16, 1.06], [0.195, 1.12], [0.17, 1.21], [0.08, 1.26], [0, 1.26]], 8, 0.3), null, g); }
  // sink: 0 touches the eye, 1 is driven in
  const drive = (sink, pull = 0) => { for (const c of spikes) { const r = 0.73 - 0.2 * sink + 0.12 * pull; c.g.position.set(Math.cos(c.a) * r, Math.sin(c.a) * r, SPIKE_Z); } };

  // ---- beam and blood: hidden while the staff is apart
  p = facing(part('beam', apart)); p.add('beam', surface(20, 160, (i, j) => { const a = ((i % 20) / 20) * TAU; return v3(Math.cos(a), Math.sin(a), j / 160); }, (i, j) => [i / 20, j / 160]));
  const halos = Array.from({ length: 6 }, () => p.add('beam', new THREE.TorusGeometry(1, 0.075, 8, 44))); for (const h of halos) h.material.uniforms.uHalo.value = 1;
  p = part('blood', apart); const drops = Array.from({ length: 26 }, () => p.add('drop', new THREE.SphereGeometry(1, 10, 8)));
  drive(0); finish();

  // ---- how it behaves
  const state = { lean: 0.13, ray: 1, blood: 0.45, sink: 0, gaze: [0, 0], pupil: 1, drum: 0, burst: 99 }, UP = v3(0, 1, 0), a = v3(), b = v3(), toLocal = (m, w) => m.parent.worldToLocal(w);
  const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
  let shot = 99, escape = 99, wait = 5, dir = [0.5, 0.2], hit = true; // shot: seconds since the last shot. escape: seconds since the eye tried to look away
  const trigger = (D, mode) => { D.mode = D.tint = mode; if (shot < 1.9) return; shot = 0; escape = 99; hit = false; };
  function act(D, dt, together, calm) {
    if (calm) { D.glow = together ? 1 : 0; D.sink = together ? 1 : 0; D.blood = 0.6; D.pupil = [1, 1.55, 0.5][D.mode]; D.drum = -(D.mode * TAU) / 3; return; }
    shot += dt; escape += dt; D.burst += dt; wait -= dt;
    if (together && shot > 3 && wait < 0 && escape > 4) { escape = 0; hit = false; wait = 6 + Math.random() * 5; const q = Math.random() * TAU; dir = [Math.cos(q) * 0.55, Math.sin(q) * 0.32]; }
    // a shot: the spikes strike, the eye flinches, the beam leaves, the spikes pull back
    const byShot = smooth(0.18, 0.26, shot) * (1 - smooth(1.75, 2.4, shot)), byEscape = smooth(1.55, 1.62, escape) * (1 - smooth(2.0, 2.7, escape));
    D.sink = Math.max(byShot, byEscape) - 0.35 * smooth(0, 0.18, shot) * (1 - smooth(0.18, 0.2, shot)); D.glow = together ? smooth(0.27, 0.36, shot) * (1 - smooth(1.6, 1.85, shot)) : 0;
    if (!hit && ((shot > 0.24 && shot < 1) || (escape > 1.6 && escape < 2))) { hit = true; D.burst = 0; D.blood = Math.min(1, D.blood + (shot < 1 ? 0.4 : 0.28)); } D.blood = Math.max(0.3, D.blood - dt * 0.035);
    const away = smooth(0.1, 1.3, escape) * (1 - smooth(1.62, 1.74, escape)), shake = Math.max(D.sink, 0) * 0.035; D.gaze = [dir[0] * away + Math.sin(D.time * 61) * shake, dir[1] * away + Math.sin(D.time * 47) * shake];
    D.pupil += ((shot > 0.2 && shot < 1.9 ? [0.85, 1.6, 0.42][D.mode] : byEscape > 0.5 ? 0.6 : 1) - D.pupil) * (1 - Math.exp(-dt * 16)); const f = -(D.mode * TAU) / 3 - D.drum; D.drum += Math.atan2(Math.sin(f), Math.cos(f)) * (1 - Math.exp(-dt * 12));
  }
  function pose(D, t) {
    parts.blood.g.visible = D.apart < 0.02; parts.beam.g.visible = D.apart < 0.02 && D.glow > 0.01; drive(D.sink, parts.spikes.e); eye.rotation.set(-D.gaze[1], D.gaze[0], 0); drum.rotation.y = D.drum;
    // rings around the beam: they open up when it enlarges and close in when it shrinks
    halos.forEach((h, i) => { h.visible = D.mode > 0 && D.glow > 0.3; if (!h.visible) return; const n = halos.length, f = ((((i + t * (D.mode === 1 ? 1.5 : -1.5)) % n) + n) % n) / n, x = 1.5 + f * 8, r = D.mode === 1 ? 0.24 + 0.17 * x : 0.24 + 0.95 * f; h.position.z = 0.9 + x; h.scale.setScalar(Math.max(0.001, r * D.glow)); });
    if (!parts.blood.g.visible) return;
    // the first seven drops fall from the lower lid, the others spray when the spikes hit
    drops.forEach((m, i) => {
      m.visible = false;
      if (i < 7) { if (D.blood < 0.15) return; const span = 1.5 + rnd(i) * 1.3, u = ((t + rnd(i + 9) * 9) % span) / span, q = SPIKE_ANGLE([3, 4, 3, 4, 5, 2, 3][i]), fall = Math.max(0, u - 0.35) / 0.65; a.set(Math.cos(q) * 0.78 + (rnd(i + 3) - 0.5) * 0.3, Math.sin(q) * 0.9 - 0.12, 0.42 + rnd(i + 5) * 0.2); parts.eye.g.localToWorld(a); a.y -= fall * fall * 4.6; m.position.copy(toLocal(m, a)); const r = 0.06 * Math.min(1, u * 5) * (0.8 + 0.5 * rnd(i + 2)) * (1 - fall ** 4); m.quaternion.identity(); m.scale.set(r, r * (1 + fall * 2.6), r); m.visible = u < 0.98; return; }
      const f0 = D.burst - rnd(i) * 0.05; if (f0 < 0 || f0 > 0.75) return; const q = SPIKE_ANGLE(i % SPIKES), speed = 1.3 + rnd(i + 40) * 2.2, at = (v, f) => { v.set(Math.cos(q) * 0.72 + (Math.cos(q) * 0.7 + (rnd(i + 20) - 0.5) * 1.3) * speed * f, Math.sin(q) * 0.72 + (Math.sin(q) * 0.7 + (rnd(i + 30) - 0.5) * 1.3) * speed * f, SPIKE_Z + 0.1 + (0.4 + rnd(i + 50) * 1.4) * f); parts.eye.g.localToWorld(v); v.y -= 4.6 * f * f; return toLocal(m, v); };
      at(a, f0); at(b, f0 + 0.03); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, b.sub(a).normalize()); const r = 0.05 * (0.45 + rnd(i + 60) * 0.8) * (1 - f0 / 0.8); m.scale.set(r, r * (2.2 + speed * 0.7), r); m.visible = true; // stretched along its flight
    });
  }
  return {
    root, parts, owner, takeApart, state, trigger, act, pose, sway: 1, silent: ['beam', 'blood'], stain: STAIN, heart: () => parts.eye.g, aim: GAZE, lamp: 1.75,
    frame: { whole: { h: 11.5, w: 9, narrow: 6, x: 2.7, xNarrow: 0.25, y: 0.1 }, apart: { h: 19.9, w: 9, narrow: 12, x: 0.5, xNarrow: 0.35, y: 1.95 }, near: [0.1, 3.1, 0.6, 6.3] },
  };
}

// blood where a spike goes in, running down from there. q: position in the eye's own space, uBlood: 0 to 1
const STAIN = `
float stain(vec3 q) {
  if (q.z < 0.0) return 0.0; float m = 0.0;
  for (int k = 0; k < ${SPIKES}; k++) { float a = float(k) * ${(Math.PI / 3).toFixed(6)} + ${SPIKE_ANGLE(0).toFixed(6)}, f = float(k); vec2 d = q.xy - vec2(cos(a), sin(a)) * 0.7;
    m = max(m, step(length(d * vec2(1.0, 0.85)), 0.1 + 0.05 * uBlood + 0.018 * sin(atan(d.y, d.x) * 5.0 + f)));
    for (int j = 0; j < 2; j++) { float g = f + float(j) * 7.0, L = uBlood * (0.24 + 0.5 * h1(g + 1.0)), y = -d.y, x = d.x + (float(j) - 0.5) * 0.09 + 0.022 * sin(q.y * 13.0 + g * 2.0); float w = 0.028 + 0.02 * smoothstep(L - 0.12, L - 0.02, y); if (y > 0.0 && length(vec2(x, max(y - L + w, 0.0))) < w) m = 1.0; } }
  return m * step(0.56, length(q.xy));
}`;
