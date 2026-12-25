// The wizard's time machine. It stands along y and the time gate is at y = 1.4, facing the viewer.
// Below the dial everything grew, above it everything was built. Wood, bronze and rope are the wizard's own. Steel and energy came through the gate.
import * as THREE from 'three';
import { TAU, arc, box, grained, lathe, leaf, mix, pieceKit, smooth, surface, tube, v3 } from './kit.js';

const GATE = v3(0, 1.4, 0), PALM = v3(-0.02, -1.86, 0.04), RING = [2.45, 1.98, 1.53], AWAY = [[-5.0, 3.5, 0], [0, 4.9, 0], [4.9, 3.1, 0]];

export function buildMachine(makeMaterial) {
  const { root, parts, owner, part, leafOn, finish, takeApart } = pieceKit(makeMaterial);
  const stud = (p, x, y, z, r = 0.055, group) => p.add('bronze', lathe([[0, r * 0.7], [r * 0.8, r * 0.55], [r, 0], [r, -r * 0.4]], 8), (m) => m.position.set(x, y, z), group);

  // stump: still rooted, still alive
  let p = part('stump', [0, -2.3, 0]);
  p.add('wood', tube([v3(0, -4.55, 0), v3(0.05, -4.1, 0.03), v3(-0.03, -3.5, 0), v3(0, -3.0, 0)], (t, a) => mix(1.5, 1.12, smooth(0, 0.7, t)) * (1 + 0.07 * Math.cos(5 * a + 1) + 0.04 * Math.cos(11 * a + t * 4)), { n: 60, m: 26 }));
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + 0.35, c = Math.cos(a), s = Math.sin(a), far = 2.1 + 0.5 * Math.sin(k * 2.7); p.add('wood', tube([v3(c * 0.85, -3.75, s * 0.85), v3(c * 1.4, -4.15, s * 1.4), v3(c * 1.85, -4.62, s * 1.85), v3(Math.cos(a + 0.22) * far, -4.72, Math.sin(a + 0.22) * far), v3(Math.cos(a + 0.4) * (far + 0.45), -5.0, Math.sin(a + 0.4) * (far + 0.45))], (t, q) => (0.36 * (1 - t) ** 0.8 + 0.03) * (1 + 0.12 * Math.cos(3 * q + t * 7)), { n: 14, m: 34 })); }
  leafOn(p, v3(1.12, -3.65, 0.72), v3(0.8, 0.7, 0.5), 0.55, 0.15); leafOn(p, v3(-1.0, -3.5, 0.85), v3(-0.7, 0.5, 0.7), 0.45, 0.13);

  // dial with a pointer
  p = part('dial', [0, -1.0, 0]);
  p.add('bronze', lathe([[0, -3.02], [1.42, -3.02], [1.56, -2.94], [1.56, -2.8], [1.46, -2.74], [1.32, -2.74], [1.3, -2.78], [0, -2.78]], 48, 0.4));
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; if (k % 2) stud(p, Math.cos(a) * 1.4, -2.72, Math.sin(a) * 1.4, 0.05); }
  p.add('bronze', new THREE.ConeGeometry(0.11, 0.42, 4), (m) => { m.position.set(0.2, -2.68, 1.32); m.rotation.set(Math.PI / 2, 0, -0.15); });

  // wooden hand: catches what falls out. The palm looks up, four fingers rise behind it and the thumb stands on the right
  p = part('hand', [0, -0.25, 0]);
  p.add('wood', tube([v3(0.05, -2.8, 0.05), v3(0.02, -2.6, 0.02), v3(0, -2.42, -0.02), v3(0, -2.2, -0.04)], (t, a) => (0.3 + 0.12 * t * t) * (1 + 0.05 * Math.cos(4 * a)), { n: 20, m: 18 }));
  p.add('wood', surface(34, 20, (i, j) => { const a = (i / 34) * TAU, w = (j / 20) * Math.PI, s = Math.sin(w), up = Math.cos(w) > 0 ? -0.13 * Math.exp(-((s / 0.55) ** 2)) : 0; return v3(Math.cos(a) * s * 0.68, -2.14 + Math.cos(w) * 0.2 + up, Math.sin(a) * s * 0.56 - 0.06); }, (i, j) => [i / 34, (j / 20) * 2]));
  const finger = (list, r) => p.add('wood', tube(list.map((l) => v3(...l)), (t) => (r * (1 - 0.3 * t) + 0.024 * Math.exp(-(((t - 0.42) / 0.05) ** 2)) + 0.02 * Math.exp(-(((t - 0.72) / 0.045) ** 2))) * Math.sqrt(1 - Math.max(0, (t - 0.9) / 0.1) ** 2 * 0.97), { n: 16, m: 60 }));
  for (let k = 0; k < 4; k++) { const x = -0.5 + k * 0.31, l = [0.76, 0.98, 1.04, 0.92][k], lean = 1 + 0.18 * (1 - k / 3); finger([[x * 0.9, -2.14, -0.3], [x * 1.06, -2.02, -0.58], [x * 1.16 * lean, -1.98 + 0.42 * l, -0.76], [x * 1.18 * lean, -1.98 + 0.74 * l, -0.66], [x * 1.12 * lean, -1.98 + 0.94 * l, -0.44]], 0.135); }
  finger([[0.4, -2.18, 0.12], [0.72, -2.08, 0.2], [0.92, -1.8, 0.16], [0.9, -1.48, 0.06]], 0.155);

  // branches grow out of the stump and carry the rings
  const branch = (name, away, list, r) => { const q = part(name, away, 0.1); q.add('wood', tube(list.map((l) => v3(...l)), grained([r, 0.045], { grooves: 3, twist: 2.2, deep: 0.1, knots: [[0.32, 1, 0.07], [0.62, 4, 0.05]] }), { n: 20, m: 90 })); return q; };
  const left = branch('leftBranch', [-1.5, -2.3, 0], [[-0.85, -3.6, -0.35], [-1.75, -3.2, -0.3], [-2.75, -2.1, -0.15], [-3.05, -0.4, 0], [-2.86, 1.4, 0], [-2.95, 2.9, -0.05], [-2.5, 4.0, 0], [-1.7, 4.5, 0.05], [-1.05, 4.32, 0.1]], 0.36);
  const right = branch('rightBranch', [1.7, -2.3, 0], [[0.85, -3.6, -0.35], [1.8, -3.25, -0.3], [2.75, -2.2, -0.15], [3.02, -0.4, 0], [2.86, 1.4, 0], [3.02, 2.4, 0], [3.4, 3.05, 0]], 0.34);
  for (const [q, list, r] of [[left, [[-2.96, 2.7, 0], [-3.35, 3.2, 0.05], [-3.45, 3.75, 0]], 0.09], [right, [[2.95, 0.2, 0], [3.4, 0.55, 0.1], [3.62, 1.05, 0.05]], 0.08]]) q.add('wood', tube(list.map((l) => v3(...l)), (t) => mix(r, 0.018, t), { n: 9, m: 20 }));
  leafOn(left, v3(-3.45, 3.7, 0), v3(-0.35, 1, 0.3), 0.62, 0.17); leafOn(left, v3(-3.32, 3.15, 0.05), v3(-1, 0.25, 0.4), 0.5, 0.14); leafOn(left, v3(-1.08, 4.32, 0.1), v3(1, -0.15, 0.3), 0.55, 0.15); leafOn(left, v3(-2.1, 4.32, 0.05), v3(0.1, 1, 0.35), 0.5, 0.14);
  leafOn(right, v3(3.4, 3.02, 0), v3(0.5, 1, 0.3), 0.6, 0.16); leafOn(right, v3(3.62, 1.02, 0.05), v3(0.6, 1, 0.4), 0.5, 0.14);

  // three rings, one inside the other. They turn like a gimbal: each hangs in the one around it
  const band = (w, d) => [[-w, -d], [w, -d], [w, d], [-w, d]], pin = (q, x, y, len, flat) => q.add('bronze', lathe([[0, -len], [0.06, -len], [0.06, len], [0, len]], 10), (m) => { m.position.set(x, y, 0); if (flat) m.rotation.z = Math.PI / 2; });
  const rings = ['outerRing', 'sunRing', 'moonRing'].map((name, k) => { const q = part(name, AWAY[k], 0.05 * (2 - k)); q.g.position.copy(GATE); q.add('bronze', arc(band(0.075, [0.17, 0.14, 0.11][k]), RING[k], 0, TAU * 0.9999, 90, 0.6)); return q; });
  for (const x of [-1, 1]) { pin(rings[0], x * (RING[0] + 0.2), 0, 0.2, true); pin(rings[1], 0, x * (RING[1] + 0.22), 0.18, false); pin(rings[2], x * (RING[2] + 0.22), 0, 0.17, true); }
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU; rings[0].add('bronze', lathe([[0, 0.07], [0.06, 0.05], [0.075, 0], [0.075, -0.05]], 8), (m) => { m.position.set(Math.cos(a) * (RING[0] + 0.1), Math.sin(a) * (RING[0] + 0.1), 0); m.rotation.z = a - Math.PI / 2; }); }
  { const a = 2.3, x = Math.cos(a) * RING[1], y = Math.sin(a) * RING[1]; rings[1].add('bronze', new THREE.SphereGeometry(0.25, 20, 14), (m) => m.position.set(x, y, 0.05)); for (let k = 0; k < 10; k++) { const q = (k / 10) * TAU; rings[1].add('bronze', new THREE.ConeGeometry(0.075, 0.24, 4), (m) => { m.position.set(x + Math.cos(q) * 0.37, y + Math.sin(q) * 0.37, 0.05); m.rotation.z = q - Math.PI / 2; }); } }
  { const a = -0.7, s = new THREE.Shape(); s.absarc(0, 0, 0.3, 0.9, TAU - 0.9, false); s.absarc(0.163, 0, 0.25, TAU - 1.25, 1.25, true); rings[2].add('bronze', new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 14 }), (m) => { m.position.set(Math.cos(a) * RING[2], Math.sin(a) * RING[2], -0.02); m.rotation.z = -0.5; }); }

  // the time gate: a palm wide, held by nothing
  p = part('gate', [0, 0.35, 0]); p.g.position.copy(GATE);
  p.add('bronze', arc([[-0.05, -0.09], [0.06, -0.09], [0.1, 0], [0.06, 0.09], [-0.05, 0.09]], 0.74, 0, TAU * 0.9999, 48, 0.5));
  for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * TAU; p.add('bronze', box(0.13, 0.17, 0.24, 0.03), (m) => { m.position.set(Math.cos(a) * 0.83, Math.sin(a) * 0.83, 0); m.rotation.z = a - Math.PI / 2; }); }
  const well = p.add('gate', surface(48, 14, (i, j) => { const a = ((i % 48) / 48) * TAU, r = (j / 14) * 0.7; return v3(Math.cos(a) * r, Math.sin(a) * r, 0); }, (i, j) => [i / 48, j / 14]));
  const halos = Array.from({ length: 3 }, () => p.add('beam', new THREE.TorusGeometry(1, 0.022, 8, 60))); for (const h of halos) h.material.uniforms.uHalo.value = 1;

  // drive wheel and the rod that turns the outer ring
  p = part('drive', [3.4, -1.2, 0.4], 0.15); const wheel = new THREE.Group(); wheel.position.set(2.62, -1.15, 0.52); p.g.add(wheel);
  wheel.rotation.z = 0; p.add('bronze', arc(band(0.09, 0.09), 0.62, 0, TAU * 0.9999, 40, 0.6), null, wheel); for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; p.add('bronze', box(0.15, 0.17, 0.17, 0.03), (m) => { m.position.set(Math.cos(a) * 0.77, Math.sin(a) * 0.77, 0); m.rotation.z = a - Math.PI / 2; }, wheel); }
  for (let k = 0; k < 3; k++) p.add('bronze', box(0.12, 1.12, 0.09, 0.03), (m) => (m.rotation.z = (k / 3) * Math.PI), wheel); p.add('bronze', lathe([[0, 0.2], [0.13, 0.2], [0.2, 0.14], [0.2, -0.28], [0, -0.28]], 20), (m) => (m.rotation.x = Math.PI / 2), wheel);
  p.add('bronze', tube([v3(2.66, -1.12, 0.3), v3(2.62, -0.2, 0.34), v3(2.62, 0.9, 0.26), v3(2.68, 1.4, 0.1)], () => 0.05, { n: 10, m: 30 }));

  // the weight on its rope
  p = part('weight', [5.6, -1.2, 0.6], 0.2); const hang = new THREE.Group(), rope = new THREE.Group(); hang.position.set(2.42, -1.15, 0.74); rope.position.copy(hang.position); p.g.add(rope, hang);
  p.add('wrap', tube([v3(0, 0, 0), v3(0.01, -0.35, 0), v3(-0.01, -0.7, 0), v3(0, -1, 0)], () => 0.05, { n: 8, m: 16 }), null, rope);
  p.add('bronze', lathe([[0, 0.02], [0.07, 0.02], [0.07, -0.1], [0.16, -0.16], [0.27, -0.34], [0.27, -0.66], [0.2, -0.78], [0, -0.92]], 8, 0.4), null, hang);

  // regulator: a palm-sized part from the future, strapped to the branch
  p = part('regulator', [-3.4, -0.4, 0.5], 0.2);
  { const g = new THREE.Group(); g.position.set(-2.98, -0.5, 0); g.rotation.set(0, 0.18, 0.02); p.g.add(g);
    p.add('steel', box(0.5, 0.62, 0.22, 0.05), (m) => m.position.set(0, 0, 0.42), g); p.add('steel', box(0.34, 0.14, 0.1, 0.03), (m) => m.position.set(0, 0.17, 0.54), g); p.add('energy', box(0.26, 0.055, 0.03, 0.01), (m) => m.position.set(0, 0.17, 0.605), g);
    for (const x of [-0.12, 0.12]) p.add('energy', lathe([[0, 0.03], [0.055, 0.03], [0.07, 0], [0.07, -0.03]], 18), (m) => { m.position.set(x, -0.12, 0.54); m.rotation.x = Math.PI / 2; }, g);
    for (const y of [0.2, -0.2]) p.add('steel', arc([[-0.02, -0.05], [0.04, -0.05], [0.04, 0.05], [-0.02, 0.05]], 0.345, 0, TAU * 0.999, 30), (m) => { m.position.y = y; m.rotation.x = Math.PI / 2; }, g);
    p.add('energy', tube([v3(0.1, 0.3, 0.42), v3(0.24, 0.7, 0.42), v3(0.16, 1.3, 0.36), v3(0.24, 1.82, 0.24)], () => 0.03, { n: 8, m: 24 }), null, g); }

  // the three kinds of parts that come through. All of them are also on the staff
  const things = [
    (q, g) => { q.add('steel', box(0.42, 0.3, 0.36, 0.06), null, g); for (const s of [-1, 1]) q.add('energy', box(0.05, 0.16, 0.03, 0.01), (m) => m.position.set(s * 0.13, 0, 0.185), g); q.add('steel', lathe([[0, 0.15], [0.1, 0.15], [0.1, 0.22], [0, 0.22]], 12), null, g); },
    (q, g) => { q.add('energy', lathe([[0.05, -0.17], [0.1, -0.15], [0.1, 0.15], [0.05, 0.17]], 14), null, g); for (const s of [-1, 1]) q.add('steel', lathe([[0, -0.06], [0.1, -0.06], [0.125, -0.03], [0.125, 0.05], [0.1, 0.08], [0, 0.08]], 8), (m) => (m.position.y = s * 0.2), g); },
    (q, g) => q.add('steel', arc([[-0.07, -0.1], [0.05, -0.12], [0.09, -0.04], [0.07, 0.08], [-0.02, 0.12], [-0.07, 0.08]], 0.5, 0.95, 2.19, 12), (m) => (m.position.y = -0.46), g),
  ];
  p = part('shelf', [-5.0, -2.6, 0.6], 0.25);
  for (const [k, x, z, r] of [[0, 0.86, 0.86, -0.35], [1, -0.86, 0.9, 0], [2, -0.3, 1.16, 0.25]]) { const g = new THREE.Group(); g.position.set(x, [-2.62, -2.52, -2.62][k], z); g.rotation.y = r; g.scale.setScalar(0.92); p.g.add(g); things[k](p, g); }
  p = part('traveller', [2.1, 1.0, 0.8], 0.3); const mover = new THREE.Group(); p.g.add(mover); const kinds = things.map((make) => { const g = new THREE.Group(); mover.add(g); make(p, g); g.scale.setScalar(1.18); return g; });
  mover.position.copy(PALM); rope.scale.y = 0.875; hang.position.y = -1.15 - 0.875; finish(); // measured the way it hangs when taken apart

  // ---- how it behaves. run: seconds since the trip began
  const TRIP = 3.4, state = { tint: 0, spin: 0, line: 0, open: 0, fall: 0, thing: [0, 0, 0, 1], burst: 0, idle: 1 }, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = v3(1, 0, 0), Y = v3(0, 1, 0);
  let run = 99, going = 0, kind = 0, held = true, queue = []; // going: 0 bring, 1 send
  const trigger = (D, mode) => { if (run < TRIP || queue.length) return; queue = mode ? (held ? [1] : []) : held ? [1, 0] : [0]; };
  const can = (mode) => mode === 0 || held;
  function act(D, dt, together, calm) {
    if (calm) { while (queue.length) { const m = queue.shift(); held = m === 0; if (!m) kind = (kind + 1) % 3; D.mode = 0; D.tint = m ? 2 : 0; D.flow = m ? -1 : 1; } D.line = 1; D.open = 1; D.glow = together ? 1 : 0; D.thing = [...PALM, held ? 1 : 0]; D.kind = kind; D.idle = 0; return; }
    if (!together) { if (run < TRIP) { held = going === 0 ? run > 1.4 : run < 1.8; run = 99; } queue = []; }
    run += dt; if (queue.length && run > TRIP) { going = queue.shift(); run = 0; if (!going) kind = (kind + 1) % 3; D.tint = going ? 2 : 0; D.flow = going ? -1 : 1; }
    const on = run < TRIP + 1; D.line = on ? smooth(0, 1.0, run) * (1 - smooth(2.5, 3.9, run)) : 0; D.spin = on ? smooth(0, 1.12, run) : 0; D.open = on ? smooth(0.95, 1.2, run) * (1 - smooth(2.35, 2.6, run)) : 0; D.fall = on ? smooth(0, 1.15, run) * (1 - smooth(2.4, 4.3, run)) : 0; D.glow = together ? D.open : 0; D.burst = run - 1.0; D.kind = kind;
    const out = v3(GATE.x, GATE.y, 0.85); let x = PALM.x, y = PALM.y, z = PALM.z, s = held ? 1 : 0;
    if (on && going === 0) { const e = smooth(1.15, 1.6, run), f = Math.min(1, Math.max(0, (run - 1.72) / 0.4)), after = Math.max(0, run - 2.12); s = e; x = mix(out.x, PALM.x, f); z = mix(mix(-0.2, out.z, e), PALM.z, f); y = mix(out.y, PALM.y, f * f) + (after > 0 ? Math.abs(Math.sin(after * 9)) * Math.exp(-after * 5) * 0.4 : 0); held = run > 2.1; }
    if (on && going === 1) { const f = smooth(1.1, 1.65, run), e = smooth(1.72, 2.15, run); s = 1 - e; x = mix(PALM.x, out.x, f); y = mix(PALM.y, out.y, f); z = mix(mix(PALM.z, out.z, f), -0.2, e); held = run < 2; }
    D.thing = [x, y, z, s];
  }
  function pose(D, t) {
    const e = parts.outerRing.e, rest = (1 - D.line) * (1 - e), [w1, w2, w3] = [D.spin * TAU, D.spin * TAU * 2, D.spin * TAU * 3];
    q1.setFromAxisAngle(X, rest * (0.5 + 0.12 * Math.sin(t * 0.5)) + w1 + e * 0.25); parts.outerRing.g.quaternion.copy(q1);
    q1.multiply(q2.setFromAxisAngle(Y, rest * (0.85 + 0.25 * Math.sin(t * 0.37)) + w2 + e * 0.35)); parts.sunRing.g.quaternion.copy(q1);
    q1.multiply(q2.setFromAxisAngle(X, rest * (-0.9 + 0.35 * Math.sin(t * 0.43 + 1)) + w3)); parts.moonRing.g.quaternion.copy(q1);
    const r = Math.max(D.open, e, 0.24 + 0.03 * Math.sin(t * 2.2)); well.scale.set(r, r, 1);
    halos.forEach((h, i) => { const u = (D.burst - i * 0.16) / 0.75; h.visible = u > 0 && u < 1 && e < 0.02; h.scale.setScalar(0.8 + 2.4 * smooth(0, 1, u)); h.position.z = 0.15 + u * 0.4; });
    wheel.rotation.z = -D.fall * TAU * 1.25; rope.scale.y = 0.35 + 1.05 * Math.max(D.fall, 0.5 * e); hang.position.y = -1.15 - rope.scale.y;
    kinds.forEach((g, i) => (g.visible = i === (D.kind || 0))); mover.position.set(D.thing[0], D.thing[1], D.thing[2]); mover.scale.setScalar(Math.max(0.001, e > 0.02 ? 1 : D.thing[3])); mover.rotation.set(0.15, 0.5 + (D.thing[1] - PALM.y) * 1.6, (D.thing[1] - PALM.y) * 0.5 + 0.12);
  }
  return {
    root, parts, owner, takeApart, state, trigger, can, act, pose, sway: 0.3, silent: [], heart: () => parts.gate.g, aim: v3(0, 0, 1), lamp: 1.2,
    frame: { whole: { h: 10.9, w: 8.4, narrow: 7.6, x: 0.1, xNarrow: 0.05, y: -0.2 }, apart: { h: 17.2, w: 17, narrow: 16.6, x: 0.1, xNarrow: 0.1, y: 0.6 }, near: [0, 1.0, 0, 1.6] },
  };
}
