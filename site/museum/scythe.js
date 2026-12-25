// The Reaper's scythe. It stands along y and turns around z: the middle of the platform is at 0, 0, 0 and nothing but the platform and its handle stays still.
// Material rule: whatever glows is a soul. The wood is dead (no leaves), the steel is a machine and only the souls give light.
// Turning, turning over and standing still are one movement: an angle that follows from run, the seconds since the last order.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, arc, box, grained, lathe, mix, pieceKit, smooth, surface, tube, v3 } from './kit.js';

const W = TAU / 1.7, SPIN = 0, OVER = 1, REST = 2; // W: full speed, one turn in 1.7 seconds
const SOULS = 5, OPEN = 1.42, OUT = 1.72, TRIP = 1.15, BACK = 0.95; // turned over: when the lid opens, when the first soul leaves, how long it travels, how long they need to get back in
const REACH = 5.8, RISE = 0.55, DROP = 0.2, BIG = 1.24, rnd = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); }, mod = (a, n) => ((a % n) + n) % n;
const keys = (list) => (t) => { let k = 1; while (k < list.length - 1 && t > list[k][0]) k++; const [a, p] = list[k - 1], [b, q] = list[k]; return mix(p, q, smooth(a, b, t)); };

// ---- the blade, as numbers: back is the thick side, inside is the direction of the cutting edge
const BACKLINE = new THREE.CatmullRomCurve3([v3(0.4, 5.3), v3(-0.8, 5.72), v3(-2.2, 5.55), v3(-3.5, 4.75), v3(-4.5, 3.45), v3(-5.1, 1.75)], false, 'centripetal'), STEPS = 120;
const BLADE = Array.from({ length: STEPS + 1 }, (_, k) => { const t = k / STEPS, p = BACKLINE.getPointAt(t), d = BACKLINE.getTangentAt(t); return { p, d, n: v3(-d.y, d.x), w: 1.55 * (1 - t) ** 0.6 * (0.56 + 0.44 * smooth(0, 0.3, t)) }; });
const blade = (t, across, z = 0, out = v3()) => { const f = Math.min(1, Math.max(0, t)) * STEPS, k = Math.min(STEPS - 1, Math.floor(f)), a = BLADE[k], b = BLADE[k + 1], u = f - k; out.set(mix(a.p.x, b.p.x, u), mix(a.p.y, b.p.y, u), z); const w = mix(a.w, b.w, u) * across; out.x += mix(a.n.x, b.n.x, u) * w; out.y += mix(a.n.y, b.n.y, u) * w; return out; };
const TIP = Math.atan2(BLADE[STEPS].p.y, BLADE[STEPS].p.x);

export function buildScythe(makeMaterial) {
  const { root, parts, owner, part, finish, takeApart } = pieceKit(makeMaterial);
  const bolt = (p, x, y, z, r = 0.07, group) => p.add('steel', lathe([[0, r * 0.7], [r * 0.75, r * 0.6], [r, 0.1 * r], [r, -r * 0.5]], 6).rotateX(Math.PI / 2), (m) => m.position.set(x, y, z), group);

  // ---- head
  let p = part('blade', [-1.8, 1.7, 0]);
  const strip = (d0, d1, section) => { const m = section.length, n = 70; return surface(m, n, (i, j) => { const t = j / n, [d, z] = section[i % m]; return blade(t, mix(typeof d0 === 'function' ? d0(t) : d0, typeof d1 === 'function' ? d1(t) : d1, d), z * mix(1, 0.35, t)); }, (i, j) => [i / m, (j / n) * 6]); };
  const temper = (t) => 0.62 + 0.045 * Math.sin(t * 27) * (1 - t); // where the ground edge begins: a wavy line, like on a sword
  p.add('steel', strip(0, temper, [[0, -0.1], [0, 0.1], [0.12, 0.14], [1, 0.12], [1, -0.12], [0.12, -0.14]])); p.add('steel', strip(temper, 1, [[0, -0.1], [0, 0.1], [1, 0.004], [1, -0.004]]));
  for (let k = 0; k < 4; k++) { const t = 0.2 + k * 0.105, at = blade(t, 0.33), d = BLADE[Math.round(t * STEPS)].d; for (const z of [0.125, -0.125]) p.add('energy', box(0.15, 0.56 - k * 0.08, 0.05, 0.02), (m) => { m.position.set(at.x, at.y, z * mix(1, 0.4, t)); m.rotation.z = Math.atan2(d.y, d.x) + Math.PI / 2 - 0.45; }); }

  p = part('edge', [-1.8, -0.4, 0.4], 0.1); // the line of light the souls keep sharp
  p.add('energy', strip((t) => 0.985 - 0.02 * t, (t) => 1.05 + 0.06 * t, [[0, -0.05], [0, 0.05], [1, 0.012], [1, -0.012]]));

  p = part('spine', [-2.5, 2.9, 0], 0.05); // vertebrae along the back of the blade
  for (let k = 0; k < 9; k++) { const t = 0.13 + k * 0.095, s = mix(0.36, 0.13, k / 8), at = blade(t, 0), d = BLADE[Math.round(t * STEPS)].d, g = new THREE.Group(); g.position.copy(at); g.rotation.z = Math.atan2(d.y, d.x) - Math.PI / 2; p.g.add(g); // in here +x points away from the blade
    p.add('bone', lathe([[0, -s * 0.62], [s * 0.72, -s * 0.62], [s * 0.78, -s * 0.45], [s * 0.52, 0], [s * 0.78, s * 0.45], [s * 0.72, s * 0.62], [0, s * 0.62]], 12), null, g); p.add('bone', tube([v3(s * 0.3, 0, 0), v3(s * 1.0, s * 0.1, 0), v3(s * 1.75, s * 0.75, 0)], (u) => s * (0.3 - 0.27 * u), { n: 8, m: 10 }), null, g); }

  p = part('collar', [1.4, 1.5, 0.2], 0.05);
  p.add('steel', lathe([[0, -0.56], [0.34, -0.56], [0.44, -0.46], [0.44, -0.3], [0.38, -0.24], [0.38, 0.3], [0.44, 0.36], [0.44, 0.5], [0.3, 0.62], [0, 0.62]], 8, 0.4), (m) => m.position.set(0.22, 4.52, 0)); for (const y of [4.4, 4.72]) for (const z of [0.38, -0.38]) bolt(p, 0.1, y, z, 0.085);

  // raven skull: ravens show the dead the way. Seen from the side, so the beak counts in the outline
  p = part('skull', [3.3, 1.5, 0.3], 0.15); const raven = new THREE.Group(); raven.position.set(0.72, 4.66, 0); p.g.add(raven);
  { const high = keys([[0, 0.12], [0.1, 0.36], [0.28, 0.45], [0.44, 0.27], [0.62, 0.21], [0.86, 0.12], [1, 0.012]]), wide = keys([[0, 0.1], [0.12, 0.34], [0.26, 0.38], [0.44, 0.19], [0.62, 0.13], [0.86, 0.07], [1, 0.01]]);
    p.add('bone', tube([v3(-0.28, 0.02), v3(0.12, 0.12), v3(0.55, 0.08), v3(1.0, 0.02), v3(1.5, -0.12), v3(1.86, -0.52)], (t, a) => 1 / Math.hypot(Math.cos(a) / high(t), Math.sin(a) / wide(t)), { n: 24, m: 60 }), null, raven);
    for (const s of [1, -1]) { p.add('black', new THREE.SphereGeometry(0.17, 18, 12), (m) => { m.position.set(0.28, 0.13, s * 0.3); m.scale.set(1, 1.05, 0.55); }, raven); p.add('energy', new THREE.SphereGeometry(0.07, 12, 8), (m) => m.position.set(0.3, 0.13, s * 0.39), raven); p.add('black', new THREE.SphereGeometry(0.08, 12, 8), (m) => { m.position.set(0.86, 0.09, s * 0.14); m.scale.set(1.5, 0.55, 0.5); m.rotation.z = -0.15; }, raven); } }
  const jaw = new THREE.Group(); jaw.position.set(0.12, -0.2, 0); raven.add(jaw); p.add('bone', tube([v3(-0.05, 0.05), v3(0.45, -0.1), v3(0.95, -0.14), v3(1.42, -0.34)], (t) => 0.115 * (1 - t) ** 0.6 + 0.008, { n: 10, m: 26 }), null, jaw);

  // paper charms on threads. The ink marks sit on both sides
  p = part('charms', [2.6, 0.3, 0.6], 0.2); const PIN = [[0.42, 3.95, 0.34], [0.58, 3.74, 0.12], [0.4, 3.56, 0.4]];
  p.add('wrap', tube(Array.from({ length: 90 }, (_, k) => { const a = (k / 89) * TAU * 4; return v3(0.14 + Math.cos(a) * 0.34, 3.45 + (k / 89) * 0.42, Math.sin(a) * 0.34); }), () => 0.06, { n: 7, m: 150 }));
  const charms = PIN.map((at, i) => { const g = new THREE.Group(), h = [1.15, 0.95, 0.8][i], w = 0.4; g.position.set(...at); p.g.add(g); p.add('wrap', new THREE.CylinderGeometry(0.022, 0.022, 0.3, 6).translate(0, -0.12, 0), null, g); p.add('bone', box(w, h, 0.03, 0.008), (m) => (m.position.y = -0.26 - h / 2), g);
    const mark = [new THREE.TorusGeometry(0.1, 0.024, 6, 20).translate(0, -0.26 - h * 0.24, 0), new THREE.BoxGeometry(0.045, h * 0.42, 0.045).translate(0, -0.26 - h * 0.66, 0), ...[0.54, 0.68, 0.8].slice(0, 3 - (i % 2)).map((y, k) => new THREE.BoxGeometry(0.24 - 0.05 * k, 0.04, 0.045).rotateZ(0.18).translate(0, -0.26 - h * y, 0))]; p.add(i === 1 ? 'red' : 'black', mergeGeometries(mark.map((q) => q.toNonIndexed())), null, g); return g; });

  // ---- shaft: dead wood, in two halves. The platform sits between them
  const upLine = [v3(0, 0.6), v3(0.16, 1.5), v3(-0.14, 2.7), v3(0.14, 3.9), v3(0.22, 4.95)], lowLine = [v3(0, -0.6), v3(-0.16, -1.35), v3(0.1, -2.1), v3(0, -2.8)], up = new THREE.CatmullRomCurve3(upLine, false, 'centripetal'), low = new THREE.CatmullRomCurve3(lowLine, false, 'centripetal');
  p = part('upperShaft', [0, 1.15, 0]); p.add('wood', tube(upLine, grained([0.36, 0.27], { grooves: 4, twist: 1.4, deep: 0.11, knots: [[0.3, 2.6, 0.16], [0.62, 0.3, 0.15]] }), { n: 26, m: 90 }));
  for (const [t, s, l] of [[0.36, 1, 0.78], [0.6, -1, 0.55]]) { const at = up.getPointAt(t); p.add('wood', tube([at, at.clone().add(v3(s * 0.42, 0.14, 0.05)), at.clone().add(v3(s * l, 0.5, 0.02))], (u) => 0.13 - 0.09 * u, { n: 9, m: 16 })); } // stumps of branches that broke off
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5, c = Math.cos(a), s = Math.sin(a); p.add('wood', tube([v3(0.12 + c * 0.2, 3.95, s * 0.2), v3(0.18 + c * 0.42, 4.3, s * 0.42), v3(0.22 + c * 0.53, 4.75, s * 0.53), v3(0.22 + c * 0.5, 5.35, s * 0.5)], (t) => 0.115 * (1 - t) ** 0.7 + 0.018, { n: 9, m: 24 })); } // fingers that hold the collar
  p = part('lowerShaft', [0, -0.95, 0]); p.add('wood', tube(lowLine, grained([0.36, 0.3], { grooves: 4, twist: 0.9, deep: 0.11, knots: [[0.5, 3.4, 0.14]] }), { n: 26, m: 60 }));
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.6, c = Math.cos(a), s = Math.sin(a); p.add('wood', tube([v3(c * 0.16, -2.25, s * 0.16), v3(c * 0.48, -2.65, s * 0.48), v3(c * 0.68, -2.98, s * 0.68), v3(c * 0.86, -3.42, s * 0.86)], (t) => 0.135 * (1 - t) ** 0.7 + 0.018, { n: 9, m: 24 })); }

  // the light of the souls climbs around the wood, from the cage to the blade
  p = part('vein', [1.75, 0.1, 0.5], 0.15); const climb = (line, t, a0, turns, r) => { const q = line.getPointAt(t), a = a0 + t * turns * TAU; return q.add(v3(Math.cos(a) * r, 0, Math.sin(a) * r)); }, veinLow = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, k) => climb(low, 1 - (k / 15) * 0.88, 0.4, 0.9, 0.4))), veinUp = new THREE.CatmullRomCurve3(Array.from({ length: 34 }, (_, k) => climb(up, 0.12 + (k / 33) * 0.72, 1.1, 1.6, mix(0.42, 0.35, k / 33))));
  for (const [c, m] of [[veinLow, 50], [veinUp, 110]]) p.add('energy', tube(c.points, () => 0.052, { n: 8, m })); const pulses = Array.from({ length: 5 }, () => p.add('energy', new THREE.SphereGeometry(0.105, 12, 8)));

  // ---- the platform. The plate behind it stays still, the rotor in front carries both halves of the shaft
  p = part('platform', [-4.1, -1.0, -0.3], 0.1); const pads = [];
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; p.add('steel', arc([[-0.2, -0.17], [0.17, -0.17], [0.25, -0.07], [0.25, 0.05], [0.15, 0.16], [-0.2, 0.16]], 1.52, a + 0.035, a + TAU / 12 - 0.035, 6), (m) => (m.position.z = -0.46)); pads.push(p.add('energy', box(0.2, 0.13, 0.08, 0.02), (m) => { const b = a + TAU / 24; m.position.set(Math.cos(b) * 1.52, Math.sin(b) * 1.52, -0.29); m.rotation.z = b - Math.PI / 2; })); }
  p.add('energy', arc([[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], 1.2, 0, TAU * 0.9999, 60, 0.6), (m) => (m.position.z = -0.4)); p.add('steel', lathe([[0, 0.08], [1.3, 0.08], [1.36, 0.02], [1.36, -0.1], [1.1, -0.16], [0.5, -0.16], [0.42, -0.24], [0, -0.24]], 36, 0.4).rotateX(Math.PI / 2), (m) => (m.position.z = -0.55));
  p = part('handle', [3.4, -1.75, 0.6], 0.2); // behind the plate: the one thing that can be held while the rest turns
  for (const s of [-1, 1]) { p.add('steel', box(0.24, 0.42, 0.95, 0.05), (m) => m.position.set(s * 0.82, 0, -1.16)); p.add('bone', new THREE.SphereGeometry(0.2, 16, 12), (m) => { m.position.set(s * 1.08, 0, -1.5); m.scale.set(0.8, 1, 1); }); } p.add('wrap', tube([v3(-0.98, 0, -1.5), v3(0, 0.05, -1.56), v3(0.98, 0, -1.5)], (t, a) => 0.145 + 0.02 * Math.cos(t * TAU * 11 + a), { n: 14, m: 120 }));

  p = part('rotor', [0, 0, 0]);
  p.add('steel', lathe([[0, 0.18], [0.5, 0.18], [0.6, 0.1], [0.94, 0.1], [1.04, 0.02], [1.04, -0.14], [0.94, -0.22], [0, -0.22]], 8, 0.4).rotateX(Math.PI / 2).rotateZ(TAU / 16)); for (const s of [-1, 1]) { p.add('steel', box(1.0, 0.6, 0.98, 0.12), (m) => m.position.set(0, s * 0.92, 0)); p.add('black', box(0.62, 0.08, 1.02, 0.02), (m) => m.position.set(0, s * 0.92, 0)); } for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + TAU / 8; bolt(p, Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.13, 0.1); }
  p = part('core', [2.95, 0.15, 0.6], 0.2); const core = new THREE.Group(); core.position.set(0, 0, 0.32); p.g.add(core); const ember = p.add('energy', new THREE.SphereGeometry(0.31, 26, 18), null, core); p.add('steel', arc([[-0.06, -0.1], [0.07, -0.1], [0.07, 0.03], [0, 0.09], [-0.06, 0.06]], 0.42, 0, TAU * 0.9999, 40, 0.5), null, core);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + Math.PI / 2; p.add('steel', tube([v3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0), v3(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.22), v3(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.36)], (t) => 0.07 - 0.045 * t, { n: 8, m: 14 }), null, core); }

  // ---- prayer beads: the Reaper keeps count on them
  p = part('beads', [-2.2, -1.6, 0.5], 0.2); { const bone = [], dark = []; for (let k = 0; k < 24; k++) { const u = k / 23, a = u * TAU * 2 + 0.3, c = low.getPointAt(0.46 + 0.13 * u); (k % 8 === 3 ? dark : bone).push(new THREE.SphereGeometry(k % 8 === 3 ? 0.115 : 0.093, 12, 9).translate(c.x + Math.cos(a) * 0.45, c.y, c.z + Math.sin(a) * 0.45)); } p.add('bone', mergeGeometries(bone)); p.add('black', mergeGeometries(dark)); }
  const tail = new THREE.Group(); tail.position.set(-0.36, -2.0, 0.34); p.g.add(tail); p.add('wrap', new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6).translate(0, -0.34, 0), null, tail); p.add('bone', mergeGeometries([0.12, 0.3, 0.48].map((y) => new THREE.SphereGeometry(0.09, 12, 9).translate(0, -y, 0))), null, tail); p.add('wrap', lathe([[0, 0.05], [0.05, 0.02], [0.075, -0.08], [0.11, -0.36], [0, -0.33]], 8), (m) => (m.position.y = -0.64), tail);

  // ---- the cage is a rib cage
  p = part('neck', [0, -1.95, 0], 0.05); p.add('steel', lathe([[0, -2.5], [0.33, -2.5], [0.4, -2.56], [0.4, -2.72], [0.34, -2.78], [0.34, -2.84], [0.6, -2.96], [0.68, -3.02], [0.68, -3.14], [0.6, -3.2], [0, -3.2]], 24, 0.4)); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.52; p.add('energy', box(0.1, 0.12, 0.06, 0.02), (m) => { m.position.set(Math.cos(a) * 0.4, -2.64, Math.sin(a) * 0.4); m.rotation.y = Math.PI / 2 - a; }); }
  p = part('cage', [0, -2.95, 0]); const RIBS = [[-3.42, 1.0], [-3.86, 1.2], [-4.32, 1.16], [-4.76, 0.92]];
  for (const [y, r] of RIBS) for (const s of [-1, 1]) p.add('bone', tube(Array.from({ length: 12 }, (_, k) => { const a = mix(-Math.PI / 2 + 0.06, Math.PI / 2 - 0.12, k / 11); return v3(s * r * Math.cos(a) ** 0.85, y + 0.17 - 0.3 * smooth(0, 1, k / 11), r * 0.94 * Math.sin(a)); }), (t, a) => (0.095 - 0.02 * t) * (1 + 0.12 * Math.cos(2 * a)), { n: 10, m: 44 }));
  p.add('bone', tube([v3(0, -3.14, 0.56), v3(0, -3.55, 0.96), v3(0, -4.05, 1.1), v3(0, -4.5, 1.0)], (t, a) => (0.13 - 0.05 * t + 0.03 * Math.cos(t * TAU * 3)) * (1 + 0.2 * Math.cos(2 * a)), { n: 12, m: 40 })); for (let k = 0; k < 6; k++) { const y = -3.2 - k * 0.34, z = -0.62 - 0.5 * Math.sin(((k + 0.4) / 6) * Math.PI); p.add('bone', lathe([[0, -0.15], [0.17, -0.15], [0.13, 0], [0.17, 0.15], [0, 0.15]], 10), (m) => m.position.set(0, y, z)); }

  // souls: a face and a tail. The tail bends, so its points move every frame
  p = part('souls', [-3.7, -2.4, 0.4], 0.15); const NU = 14, NV = 20, line = Array.from({ length: NV + 1 }, (_, j) => { const s = j / NV; if (s < 0.42) { const a = (s / 0.42) * 2.0; return [Math.sin(a) * 0.3, Math.cos(a) * 0.32, 0]; } const u = (s - 0.42) / 0.58; return [0.273 * Math.max(0, 1 - u) ** 0.75 * (1 + 0.1 * Math.sin(u * 10)), -0.133 - u * 1.12, u]; });
  const souls = Array.from({ length: SOULS }, () => { const g = new THREE.Group(); p.g.add(g); const m = p.add('energy', surface(NU, NV, (i, j) => { const a = ((i % NU) / NU) * TAU; return v3(Math.cos(a) * line[j][0], line[j][1], Math.sin(a) * line[j][0] * 0.85); }, (i, j) => [i / NU, j / NV]), null, g); for (const s of [1, -1]) p.add('black', new THREE.SphereGeometry(0.08, 12, 9), (q) => { q.position.set(s * 0.115, 0.06, 0.235); q.scale.set(0.95, 1.35, 0.6); q.rotation.z = s * 0.25; }, g); const mouth = p.add('black', new THREE.SphereGeometry(0.075, 12, 9), (q) => { q.position.set(0, -0.13, 0.225); q.scale.set(0.8, 1.4, 0.6); }, g); return { g, m, mouth, base: Float32Array.from(m.geometry.attributes.position.array) }; });

  // lid: six petals of steel. Closed they make a point
  p = part('lid', [3.3, -1.1, 0.3], 0.2); p.add('steel', lathe([[0.46, -4.96], [0.72, -4.96], [0.78, -5.02], [0.78, -5.1], [0.7, -5.17], [0.46, -5.17]], 36, 0.4));
  const facets = (list) => { const g = new THREE.BufferGeometry(), P = list.flat(2); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.map(() => 0).slice(0, (P.length / 3) * 2), 2)); g.computeVertexNormals(); return g; }, petal = facets((() => { const L = [-0.32, 0, 0.03], R = [0.32, 0, 0.03], T = [0, -0.44, -0.58], M = [0, -0.1, 0.09], N = [0, -0.02, -0.1]; return [[L, T, M], [M, T, R], [L, M, R], [L, N, T], [N, R, T], [L, R, N]]; })()); // z points away from the axis
  const petals = Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU, turn = new THREE.Group(), hinge = new THREE.Group(); turn.rotation.y = a; turn.position.y = -5.14; hinge.position.z = 0.6; turn.add(hinge); p.g.add(turn); p.add('steel', petal, null, hinge); return hinge; });

  // ---- things that only exist while something happens
  p = part('magic', [0, 0, 0]);
  const ribbon = () => { const n = 44, m = p.add('beam', surface(3, n, () => v3(), (i, j) => [i / 3, j / n], false)), N = m.geometry.attributes.normal; for (let j = 0; j <= n; j++) [0.35, 0.7, 1, 1].forEach((z, i) => N.setXYZ(j * 4 + i, Math.sqrt(1 - z * z), 0, z)); return Object.assign(m, { n }); }; // a curved streak behind something that turns. Its shape is set every frame
  const trails = [[TIP, REACH, 1.0, 2.5, 0], [TIP - 0.2, 4.4, 0.16, 1.7, 0.02], [TIP - 0.5, 3.5, 0.1, 1.2, 0.02], [-Math.PI / 2, 5.95, 0.42, 1.9, 0], [-Math.PI / 2, 4.75, 0.13, 1.3, 0.02]].map((s) => ({ m: ribbon(), s })); // where it begins, how far out, how wide, how long
  const halos = Array.from({ length: 3 }, () => p.add('beam', new THREE.TorusGeometry(1, 0.035, 8, 60))), sparks = Array.from({ length: 24 }, () => p.add('beam', new THREE.ConeGeometry(0.075, 0.6, 4))), star = (() => { const L = []; for (let k = 0; k < 8; k++) { const r = (i) => (i % 2 ? 0.09 : i % 4 ? 0.34 : 0.62), at = (i) => [Math.cos((i / 8) * TAU) * r(i), Math.sin((i / 8) * TAU) * r(i), 0]; L.push([[0, 0, 0], at(k), at(k + 1)]); } return p.add('beam', facets(L)); })();
  // a rival's arrow, in two halves
  const arrow = [0, 1].map((k) => { const g = new THREE.Group(); p.g.add(g); p.add('wood', new THREE.CylinderGeometry(0.055, 0.055, 1.0, 8).rotateZ(Math.PI / 2).translate(k ? 0.5 : -0.5, 0, 0), null, g); if (k) for (const a of [0, 2.1, 4.2]) p.add('red', new THREE.BoxGeometry(0.42, 0.2, 0.03).translate(0.75, 0.13, 0).rotateX(a), null, g); else p.add('steel', new THREE.ConeGeometry(0.14, 0.42, 4).rotateZ(Math.PI / 2).translate(-1.15, 0, 0), null, g); return g; });
  for (const m of [...trails.map((q) => q.m), ...halos, ...sparks, star]) m.material.uniforms.uHalo.value = 1;
  const turning = ['blade', 'edge', 'spine', 'collar', 'skull', 'charms', 'upperShaft', 'lowerShaft', 'vein', 'rotor', 'core', 'beads', 'neck', 'cage', 'souls', 'lid', 'magic'].map((n) => parts[n].g);
  const PLACE = (i) => [0.19, 0.385, 0.55, 0.7, 0.83][i]; // where each soul works along the blade
  const swirl = (i, t, face, out) => { const a = (i / SOULS) * TAU + t * 0.8, up_ = Math.cos(face); return out.set(Math.cos(a) * 0.76, -4.6 + 0.4 * up_ + 0.52 * Math.sin(t * 0.6 + i * 2.5), Math.sin(a) * 0.7); };
  souls.forEach((s, i) => { s.g.position.copy(swirl(i, 0, 0, v3())); s.g.scale.setScalar(0.76); }); { const c = v3(); pulses.forEach((m, i) => m.position.copy(veinUp.getPointAt(i / 5, c))); }
  // the platform is drawn at 1 and set smaller, the head and the cage sit further out than they were drawn
  for (const n of ['platform', 'handle', 'rotor', 'core']) parts[n].g.scale.setScalar(0.84); for (const n of ['collar', 'skull', 'charms']) for (const m of parts[n].g.children) m.position.y += RISE; for (const m of parts.neck.g.children) m.position.y -= DROP; for (const n of ['cage', 'lid']) for (const m of parts[n].g.children) { m.scale.setScalar(BIG); m.position.y = m.position.y * BIG + 3.2 * (BIG - 1) - DROP; }
  finish();

  // ---- how it behaves. now: the order it is following. run: seconds since then. from, speed: angle and speed at that moment. left: how long the souls had been out
  const state = { mode: REST, now: REST, run: 99, from: 0, speed: 0, left: 0, tint: 1, still: false };
  const trigger = (D, mode) => { D.mode = mode; };
  const goal = (now, from, speed) => { let d = mod((now === OVER ? Math.PI : 0) - from, TAU); if (d > TAU - 0.02) d = 0; if (speed > 0.3 && d < 1.7) d += TAU; return d; }, wait = (left) => (left > OUT ? BACK : 0);
  const lands = (d, speed) => Math.min(3.2, Math.max(d ? 1.25 : 0, speed > 0.3 ? (2 * d) / speed : 0)); // how long it needs to come to a stop
  function angleAt(now, from, speed, left, run) {
    const r = Math.max(0, run - wait(left)); if (now === SPIN) { const s = Math.max(0, r - 0.32 * (1 - Math.min(1, speed / W))); return from + W * (s - 0.55 * (1 - Math.exp(-s / 0.55))) + speed * 0.5 * (1 - Math.exp(-r / 0.5)) - 0.34 * (1 - Math.min(1, speed / W)) * Math.sin(Math.PI * Math.min(1, r / 0.62)); }
    const d = goal(now, from, speed); if (!d) return from; const T = lands(d, speed), u = Math.min(1, r / T), after = r - T; return from + d * u * u * (3 - 2 * u) + speed * T * u * (1 - u) * (1 - u) - (speed < 0.3 ? 0.13 * Math.sin(Math.PI * Math.min(1, r / 0.5)) : 0) + (after > 0 ? 0.07 * Math.exp(-after * 6) * Math.sin(after * 24) : 0); // leans back, swings over, clicks into place
  }
  const angle = (D, run) => (D.still && D.now === SPIN ? 0 : angleAt(D.now, D.from, D.speed, D.left, run)), speedOf = (D, run) => (D.still ? (D.now === SPIN ? W : 0) : (angle(D, run + 0.01) - angle(D, Math.max(0, run - 0.01))) / (run > 0.01 ? 0.02 : 0.01 + run));
  const travel = (r, i) => smooth(OUT + i * 0.17, OUT + i * 0.17 + TRIP, r), away = (D, r, i) => (D.now === OVER ? travel(r, i) : D.left > OUT ? travel(D.left, i) * (1 - smooth(i * 0.04, 0.62 + i * 0.04, r)) : 0), opened = (r) => smooth(OPEN, OPEN + 0.16, r) + 0.16 * Math.exp(-Math.max(0, r - OPEN - 0.16) * 7) * Math.sin(Math.max(0, r - OPEN - 0.16) * 20);
  function act(D, dt, together, calm) {
    const want = D.selected ? REST : D.mode; D.still = calm; // it stops when you look at a part, and carries on afterwards
    if (calm) { D.now = want; D.run = want === OVER ? 6.15 : 99; D.from = D.speed = D.left = 0; D.glow = want === REST ? 0.3 : 1; return; }
    if (!together) { if (D.apart > 0.5) { D.now = D.mode; D.run = D.from = D.speed = D.left = 0; } return; }
    if (want !== D.now) { const s = speedOf(D, D.run), a = mod(angle(D, D.run), TAU); D.left = D.now === OVER ? D.run : 0; D.from = a; D.speed = Math.max(0, s); D.now = want; D.run = 0; }
    D.run += dt; const target = Math.max(0.3, Math.min(1, Math.abs(speedOf(D, D.run)) / W), D.now === OVER ? smooth(OPEN, OUT, D.run) : 0); D.glow += (target - D.glow) * (1 - Math.exp(-dt * 9));
  }
  const a = v3(), b = v3(), c = v3(), P = [v3(), v3(0, -7.6, 0.2), v3(-6.4, -5.0, 0.6), v3()], Z = v3(0, 0, 1), hide = (list) => list.forEach((m) => (m.visible = false));
  // which way something loose hangs, inside the turning scythe: gravity, plus the pull outwards, plus the wind
  const hang = (turn, k, out, wind) => Math.atan2(-Math.sin(turn) + wind * k, Math.cos(turn) - out * 2.4 * k * k);
  function pose(D, t) {
    const live = D.apart < 0.02, lag = Math.max(0, D.time - t), r = D.run >= 99 ? D.run : Math.max(0, D.run - lag), loose = 1 - smooth(0, 0.45, D.apart), raw = angle(D, r), turn = (raw - TAU * Math.round(raw / TAU)) * loose, full = live ? raw : turn, k = live ? Math.min(1.1, speedOf(D, r) / W) : 0, over = D.now === OVER;
    for (const g of turning) g.rotation.z = full;
    // it clicks into place
    const land = D.now === SPIN || !goal(D.now, D.from, D.speed) ? 99 : r - wait(D.left) - lands(goal(D.now, D.from, D.speed), D.speed), knock = live && land > 0 && land < 1 ? 0.09 * Math.exp(-land * 8) : 0; root.position.set(Math.sin(land * 70) * knock, Math.cos(land * 57) * knock, 0);

    // loose things
    charms.forEach((g, i) => { g.rotation.z = hang(turn, k, 1, 0.9) + (0.07 + 0.05 * i) * Math.sin(t * (1.5 + 0.35 * i) + i * 2) + 0.13 * k * Math.sin(t * 19 + i * 2) + 0.12 * (i - 1); g.rotation.y = 0.28 * Math.sin(t * 0.9 + i * 1.7); }); tail.rotation.z = hang(turn, k, -1, -0.9) + 0.09 * Math.sin(t * 1.7) + 0.1 * k * Math.sin(t * 17);
    const cry = Math.max(0.85 * smooth(0.35, 0.9, k), over ? 0.7 * smooth(OPEN, OPEN + 0.2, r) * (1 - smooth(OUT + 0.9, OUT + 1.5, r)) : 0); jaw.rotation.z = -0.04 - 0.05 * Math.max(0, Math.sin(t * 0.8)) - 0.42 * cry;
    ember.scale.setScalar(1 + 0.05 * Math.sin(t * 2.4) + 0.12 * Math.min(1, D.glow) * Math.abs(Math.sin(t * 5))); pads.forEach((m, i) => { const f = mod(t * 4.2 - i, 12) / 12; m.scale.setScalar(0.62 + 0.75 * (1 - Math.min(1, f * 2.4)) + 0.25 * k); });
    const flow = live ? (over ? 1 - smooth(OUT, OUT + 0.4, r) : 1) : 1; pulses.forEach((m, i) => { const u = mod(t * 0.16 + i / 5, 1); if (u < 0.34) veinLow.getPointAt(u / 0.34, a); else veinUp.getPointAt((u - 0.34) / 0.66, a); m.position.copy(a); m.scale.setScalar(Math.max(0.001, flow * (0.7 + 0.5 * Math.sin(u * Math.PI)))); });

    // lid and souls
    const lid = (over ? opened(r) : D.left > OPEN ? 1 - smooth(BACK - 0.2, BACK, r) : 0) * loose; petals.forEach((h, i) => (h.rotation.x = -2.0 * lid - 0.02 * Math.sin(t * 2 + i)));
    const beat = r * 1.05, s = beat - Math.floor(beat), push = smooth(0.0, 0.42, s) - smooth(0.55, 1, s), rub = over && live ? smooth(OUT + SOULS * 0.17 + TRIP - 0.1, OUT + SOULS * 0.17 + TRIP + 0.5, r) : 0, sit = hang(turn, k, -1, -0.5);
    souls.forEach((q, i) => {
      const u = away(D, r, i) * loose, at = PLACE(i) + rub * (push - 0.5) * 0.06, e = blade(at, 1, 0, b), n = BLADE[Math.round(at * STEPS)].n, size = mix(0.76, [0.88, 0.88, 0.92, 0.88, 0.8][i], smooth(0, 0.35, u)); swirl(i, t, sit, P[0]); P[0].y -= 0.2 * k; P[3].copy(e).addScaledVector(n, 0.31 * size + 0.05); P[3].z = 0.12;
      const v = 1 - u; q.g.position.set(0, 0, 0).addScaledVector(P[0], v * v * v).addScaledVector(P[1], 3 * v * v * u).addScaledVector(P[2], 3 * v * u * u).addScaledVector(P[3], u * u * u); q.g.scale.setScalar(size);
      a.copy(P[1]).sub(P[0]).multiplyScalar(v * v).addScaledVector(c.copy(P[2]).sub(P[1]), 2 * v * u).addScaledVector(c.copy(P[3]).sub(P[2]), u * u); // the head goes first
      const go_ = Math.atan2(-a.x, a.y), work = Math.atan2(n.x, -n.y), near = (x, y) => y + TAU * Math.round((x - y) / TAU); let z = near(Math.PI, sit) + 0.12 * Math.sin(t * 1.3 + i); z = mix(z, near(z, go_), smooth(0.02, 0.16, u)); z = mix(z, near(z, work - 0.3 * rub * (push - 0.5)), smooth(0.72, 0.98, u)); q.g.rotation.set(0, (1 - smooth(0, 0.2, u)) * 0.35 * Math.sin(t * 0.8 + i), z);
      q.mouth.scale.set(0.8, 1.4 + 0.9 * Math.max(cry * 0.8, rub * push), 0.6); const X = q.m.geometry.attributes.position, wild = mix(0.2, 0.3, u) + 0.12 * k; for (let j = 0; j <= NV; j++) { const f = line[j][2]; if (!f) continue; const dx = wild * f * Math.sin(t * 5.5 - f * 4.2 + i * 1.9), dz = 0.1 * f * Math.cos(t * 4.1 - f * 3 + i); for (let m = 0; m <= NU; m++) { const o = (j * (NU + 1) + m) * 3; X.array[o] = q.base[o] + dx; X.array[o + 2] = q.base[o + 2] + dz; } } X.needsUpdate = true;
    });

    // streaks behind the blade and the cage
    parts.magic.g.visible = live; if (!live) return; const fast = smooth(0.45, 0.95, k);
    for (const { m, s: [a0, out, wide, long, z] } of trails) { m.visible = fast > 0.02; if (!m.visible) continue; const X = m.geometry.attributes.position; for (let j = 0; j <= m.n; j++) { const u = j / m.n, q = a0 - long * fast * u, w = wide * fast * (1 - u) ** 0.8 * smooth(-0.02, 0.16, u) * (1 + 0.1 * Math.sin(u * 23 + t * 9)); for (let i = 0; i < 4; i++) { const R = out - w * (1 - i / 3) - 0.15 * wide * u; X.setXYZ(j * 4 + i, Math.cos(q) * R, Math.sin(q) * R, -0.32 + z); } } X.needsUpdate = true; }

    // a rival shoots. The arrow gets as far as the blade
    hide(arrow); hide(halos); hide(sparks); star.visible = false; const place = (m, x, y, z = 0.4) => m.position.set(x, y, z).applyAxisAngle(Z, -full); // from the room into the turning scythe
    if (D.now === SPIN && !D.still && r > 1.6) {
      const HIT = 0.16, way = 2 * TAU, since = mod(full - (HIT - TIP), way) / W, next = way / W - since, seed = Math.floor((full - (HIT - TIP)) / way), hx = Math.cos(HIT) * 5.2, hy = Math.sin(HIT) * 5.2;
      if (next < 0.5 && r + next > 2.2) arrow.forEach((g) => { const tilt = 0.1 + 0.12 * rnd(seed + 1); g.visible = true; place(g, hx + 1.1 + Math.cos(tilt) * next * 17, hy + Math.sin(tilt) * next * 17); g.rotation.set(0, 0, tilt - full); g.scale.setScalar(1.15); });
      else if (since < 1.05 && r - since > 2.2) { arrow.forEach((g, i) => { const vx = i ? 3.4 : 1.6, vy = i ? 5.4 : 7.4; g.visible = true; place(g, hx + 1.1 + vx * since, hy + vy * since - 9.5 * since * since, 0.6 + since); g.rotation.set(0, 0, (i ? 7 : -11) * since - full); g.scale.setScalar(1.15 * (1 - smooth(0.8, 1.05, since))); }); if (since < 0.4) { halos[0].visible = true; place(halos[0], hx + 0.4, hy, 0.7); halos[0].scale.setScalar(0.25 + 3.2 * since); star.visible = since < 0.22; place(star, hx + 0.4, hy, 0.8); star.rotation.z = -full + 0.4; star.scale.setScalar(2.1 * (1 - since / 0.24)); } }
    }
    // turned over: the lid springs open, the souls grind the edge
    if (over && r > OPEN && r < OPEN + 1.1) halos.forEach((h, i) => { const u = (r - OPEN - i * 0.13) / 0.75; h.visible = u > 0 && u < 1; h.position.set(0, -6.2 - 0.5 * u, 0); h.rotation.set(Math.PI / 2 - 0.35, 0, 0); h.scale.setScalar(0.5 + 1.5 * smooth(0, 1, u)); }); else halos.forEach((h) => h.rotation.set(0, 0, 0));
    if (rub > 0.5) { sparks.forEach((m, i) => { const q = i % SOULS, f = (s - 0.06 - 0.09 * rnd(i)) / (0.34 + 0.2 * rnd(i + 7)); if (f < 0 || f > 1) return; const at = PLACE(q), side = i % 2 ? 1 : -1, e = blade(at, 1, 0.25, a), n = BLADE[Math.round(at * STEPS)].n, d = BLADE[Math.round(at * STEPS)].d, l = 0.3 + f * (0.35 + 0.5 * rnd(i + 12)); m.visible = true; b.copy(d).multiplyScalar(side).addScaledVector(n, 0.25 + 0.5 * rnd(i + 30)).normalize(); m.position.copy(e).addScaledVector(b, l); m.rotation.z = Math.atan2(-b.x, b.y); m.scale.set(1 - f * 0.5, 0.6 * (1 - f) + 0.15, 1); }); }
    { const u = over ? (s - 0.62) / 0.36 : D.now === REST ? mod(t, 4.6) / 0.8 : 9; if (u > 0 && u < 1 && (over ? rub > 0.9 : k < 0.02)) { star.visible = true; blade(mix(0.12, 0.93, u), 1, 0.3, star.position); star.rotation.z = -full + u * 0.8; star.scale.setScalar(1.15 * Math.sin(u * Math.PI)); } } // light runs along the edge
  }
  return {
    root, parts, owner, takeApart, state, trigger, act, pose, silent: ['magic'], sway: 1, start: -0.24, heart: () => core, aim: v3(0, 0, 1), lamp: 1.1,
    frame: { whole: { h: 13.2, w: 12.8, narrow: 12, x: 0, xNarrow: 0, y: 0 }, apart: { h: 19.4, w: 14.4, narrow: 14, x: -0.6, xNarrow: -0.6, y: 0.2 }, near: [0, 0, -0.4, 0.3] },
  };
}
