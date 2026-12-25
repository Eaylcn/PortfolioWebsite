// The gambler's bow. It stands along y and shoots along +x. Cards travel in front of the wood, facing you, so you can always read them.
// Everything that happens in a shot is a function of one number: run, the seconds since the shot began.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, arc, box, lathe, leaf, mix, pieceKit, plate, sheet, smooth, surface, tube, v3 } from './kit.js';

const SUITS = ['spade', 'heart', 'diamond', 'club'], LANE = 0.5, FRONT = 0.4, REST = -1.72, GO = 1.2, END = [3.3, 4.0, 6.0], HOLD = v3(1.86, 1.85, 0.3), SHOE = v3(-0.3, 1.66, 0.34);
const UP = [[0.62, 1.35], [0.98, 1.95], [0.92, 2.8], [0.25, 3.7], [-0.8, 4.3], [-1.6, 4.6], [-1.95, 5.05], [-1.7, 5.6]], DOWN = UP.map(([x, y]) => [x, -y * 0.94]), HINGE = [v3(0.65, 1.5), v3(0.65, -1.42)];
const rnd = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
const oval = (thin, wide) => (t, a) => 1 / Math.hypot(Math.cos(a) / thin(t), Math.sin(a) / wide(t));

const spadeShape = (k) => { const s = new THREE.Shape(); s.moveTo(0, 0.62 * k); s.bezierCurveTo(0.1 * k, 0.36 * k, 0.5 * k, 0.2 * k, 0.5 * k, -0.08 * k); s.bezierCurveTo(0.5 * k, -0.33 * k, 0.2 * k, -0.38 * k, 0.07 * k, -0.18 * k); s.lineTo(0.15 * k, -0.52 * k); s.lineTo(-0.15 * k, -0.52 * k); s.lineTo(-0.07 * k, -0.18 * k); s.bezierCurveTo(-0.2 * k, -0.38 * k, -0.5 * k, -0.33 * k, -0.5 * k, -0.08 * k); s.bezierCurveTo(-0.5 * k, 0.2 * k, -0.1 * k, 0.36 * k, 0, 0.62 * k); return s; };
const heartShape = (k) => { const s = new THREE.Shape(); s.moveTo(0, -0.6 * k); s.bezierCurveTo(-0.1 * k, -0.36 * k, -0.55 * k, -0.12 * k, -0.55 * k, 0.18 * k); s.bezierCurveTo(-0.55 * k, 0.52 * k, -0.13 * k, 0.55 * k, 0, 0.24 * k); s.bezierCurveTo(0.13 * k, 0.55 * k, 0.55 * k, 0.52 * k, 0.55 * k, 0.18 * k); s.bezierCurveTo(0.55 * k, -0.12 * k, 0.1 * k, -0.36 * k, 0, -0.6 * k); return s; };
// flat triangles, the way folded paper looks
function folded(list, cx = 0, cy = 0) { // cx, cy: which point of the picture on the paper sits in the middle
  const P = [], T = []; for (const t of list) for (const [x, y, z] of t) { P.push(x, y, z); T.push(0.5 + (x - cx) * 0.42, 0.5 + (y - cy) * 0.42); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.computeVertexNormals(); return g;
}
// one gambling chip lying in the xy plane: the coloured disc and its pale marks
const chipBody = (r = 0.34, d = 0.085) => lathe([[0, -d / 2], [r - 0.015, -d / 2], [r, -d / 2 + 0.015], [r, d / 2 - 0.015], [r - 0.015, d / 2], [r * 0.7, d / 2], [r * 0.68, d / 2 - 0.012], [0, d / 2 - 0.012]], 28).rotateX(Math.PI / 2);
const chipMarks = (r = 0.34, d = 0.085) => mergeGeometries(Array.from({ length: 6 }, (_, k) => new THREE.BoxGeometry(0.075, 0.13, d + 0.012).translate(r - 0.03, 0, 0).rotateZ((k / 6) * TAU)));

export function buildBow(makeMaterial) {
  const { root, parts, owner, part, leafOn, finish, takeApart } = pieceKit(makeMaterial);
  const card = (p, kind, group, w = 0.62, h = 0.87, bend = 0.05) => p.add(kind, sheet(w, h, bend), null, group);
  const hinge = (p, k) => { const g = new THREE.Group(), i = new THREE.Group(); g.position.copy(HINGE[k]); i.position.copy(HINGE[k]).negate(); g.add(i); p.g.add(g); return Object.assign(i, { turn: (a) => (g.rotation.z = a) }); };

  // handle: carved in the middle, grown towards both ends
  let p = part('handle', [0, 0, 0]);
  p.add('wood', tube([v3(0.6, -1.5), v3(0.98, -1.02), v3(0.78, -0.42), v3(0.86, 0.12), v3(1.12, 0.6), v3(1.0, 1.06), v3(0.6, 1.5)], (t, a) => oval((u) => 0.16 + 0.05 * Math.sin(u * Math.PI), (u) => 0.24 + 0.05 * Math.sin(u * TAU * 1.5))(t, a) * (1 + 0.05 * Math.cos(4 * a + t * 9)), { n: 22, m: 60 }));
  p = part('grip', [-3.0, -0.8, 0.6], 0.1);
  p.add('wrap', tube([v3(0.945, -0.92), v3(0.84, -0.66), v3(0.785, -0.4), v3(0.81, -0.12), v3(0.86, 0.06)], (t, a) => oval(() => 0.245, () => 0.31)(t, a) + 0.018 * Math.cos(t * TAU * 11 + a), { n: 22, m: 110 }));

  // limbs: thin in the direction they bend, wide like a blade of grass from the side
  const limb = (name, away, pts, k) => { const q = part(name, away, 0.05), g = hinge(q, k); q.add('wood', tube(pts.map(([x, y]) => v3(x, y)), oval((t) => 0.2 - 0.12 * t + 0.03 * Math.sin(Math.PI * t), (t) => 0.24 + 0.19 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 1.5 - 0.12 * t), { n: 20, m: 90 }), null, g);
    const s = k ? -0.94 : 1; q.add('wood', tube([v3(0.55, 1.5 * s, 0), v3(0.36, 2.15 * s, 0.05), v3(0.12, 2.85 * s, 0.04), v3(-0.45, 3.62 * s, 0), v3(-1.25, 4.42 * s, 0)], (u) => 0.1 - 0.05 * u + 0.02 * Math.sin(u * Math.PI), { n: 12, m: 60 }), null, g); return [q, g]; }; // a second strand leaves the limb and comes back to it, so each limb has a leaf-shaped window
  const [upper, upperG] = limb('upperLimb', [0.2, 1.9, 0], UP, 0), [lower, lowerG] = limb('lowerLimb', [0.2, -1.9, 0], DOWN, 1);
  for (const [q, g, at, dir, l] of [[upper, upperG, [1.05, 2.45, 0.15], [1, 0.5, 0.4], 0.66], [upper, upperG, [-0.6, 4.25, 0.1], [0.4, 1, 0.3], 0.62], [lower, lowerG, [0.8, -2.85, 0.15], [1, -0.35, 0.4], 0.62], [lower, lowerG, [-0.75, -4.12, 0.1], [0.9, -0.7, 0.4], 0.5]]) q.add('leaf', leaf(l, l * 0.27), (m) => { m.position.set(...at); m.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(...dir).normalize()); }, g);

  // tips: a spade above, a heart below. The string hooks into them
  const tips = [['upperTip', [-0.9, 2.3, 0], [-1.5, 5.95], spadeShape(0.78), -0.35, 0], ['lowerTip', [-0.9, -2.3, 0], [-1.52, -5.6], heartShape(0.78), 0.35, 1]].map(([name, away, at, shape, turn, k]) => { const q = part(name, away, 0.12), g = hinge(q, k); q.add('bronze', plate(shape, 0.2, 0.035), (m) => { m.position.set(at[0], at[1], 0); m.rotation.z = turn; }, g); q.add('bronze', lathe([[0, -0.1], [0.13, -0.1], [0.16, 0], [0.13, 0.1], [0, 0.1]], 14), (m) => { m.position.set(-1.7, k ? -5.24 : 5.58, 0); m.rotation.z = turn * 1.3; }, g); return g; });

  // string: two halves that always meet at the card
  p = part('string', [-3.2, 0, 0], 0.15); const ropes = [0, 1].map(() => { const g = new THREE.Group(); p.g.add(g); p.add('wrap', new THREE.CylinderGeometry(0.032, 0.032, 1, 8).translate(0, 0.5, 0), null, g); return g; }), knot = p.add('bronze', lathe([[0, -0.2], [0.055, -0.2], [0.07, 0], [0.055, 0.2], [0, 0.2]], 10));
  const HOOK = [v3(-1.8, 4.78), v3(-1.8, -4.5)];

  // dealer's shoe: the deck waits here
  p = part('shoe', [-2.6, 1.0, 0.8], 0.15); p.add('bronze', box(0.86, 1.1, 0.12, 0.03), (m) => m.position.copy(SHOE).add(v3(0, 0, -0.17)));
  for (const s of [-1, 1]) { p.add('bronze', box(0.1, 1.14, 0.38, 0.03), (m) => m.position.copy(SHOE).add(v3(s * 0.4, 0, 0))); } p.add('bronze', box(0.86, 0.1, 0.38, 0.03), (m) => m.position.copy(SHOE).add(v3(0, 0.53, 0))); p.add('bronze', tube([SHOE.clone().add(v3(0.36, -0.1, -0.18)), v3(0.55, 1.5, 0.1), v3(0.78, 1.32, 0.05)], () => 0.07, { n: 10, m: 12 }));
  const deck = Array.from({ length: 6 }, (_, k) => { const m = p.add('back', sheet(0.62, 0.87, 0.02), (q) => { q.position.copy(SHOE).add(v3(rnd(k) * 0.03 - 0.015, -0.03 - k * 0.008, -0.08 + k * 0.034)); q.rotation.z = (rnd(k + 5) - 0.5) * 0.05; }); return m; });

  // rail the card slides on, and the two rollers that make it spin
  p = part('rail', [4.0, -0.9, 1.0], 0.2); p.add('bronze', box(3.2, 0.08, 0.3, 0.025), (m) => m.position.set(0.1, LANE - 0.36, FRONT - 0.04)); p.add('bronze', box(3.2, 0.12, 0.05, 0.015), (m) => m.position.set(0.1, LANE - 0.31, FRONT + 0.1)); p.add('bronze', box(0.16, 0.5, 0.18, 0.03), (m) => m.position.set(0.95, LANE - 0.5, 0.24)); for (const x of [-1.4, 1.52]) p.add('bronze', lathe([[0, 0.05], [0.07, 0.05], [0.09, 0], [0.09, -0.03], [0, -0.03]], 12), (m) => { m.position.set(x, LANE - 0.31, FRONT + 0.13); m.rotation.x = Math.PI / 2; });
  p = part('rollers', [2.5, 0.5, 0.8], 0.2); p.add('steel', box(0.34, 1.32, 0.14, 0.04), (m) => m.position.set(1.98, LANE, FRONT - 0.24)); p.add('steel', box(0.8, 0.2, 0.12, 0.03), (m) => m.position.set(1.5, LANE + 0.12, FRONT - 0.27));
  const rolls = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(1.98, LANE + s * 0.49, FRONT); p.g.add(g); p.add('steel', lathe([[0, -0.14], [0.17, -0.14], [0.19, -0.1], [0.19, 0.1], [0.17, 0.14], [0.1, 0.14], [0.1, 0.1], [0, 0.1]], 20).rotateX(Math.PI / 2), null, g); p.add('energy', box(0.05, 0.16, 0.03, 0.008), (m) => m.position.set(0, 0, 0.125), g); return g; });

  // suit wheel: it decides which suit goes next
  p = part('wheel', [2.6, -1.6, 0.9], 0.2); const wheel = new THREE.Group(); wheel.position.set(1.32, -1.5, 0.5); p.g.add(wheel); p.add('bronze', tube([v3(0.8, -1.2, 0.1), v3(1.1, -1.4, 0.25), v3(1.32, -1.5, 0.4)], () => 0.09, { n: 10, m: 12 }));
  for (let k = 0; k < 8; k++) { const a0 = ((k - 0.5) / 8) * TAU + 0.02, a1 = ((k + 0.5) / 8) * TAU - 0.02, am = (k / 8) * TAU; p.add(SUITS[k % 4], surface(8, 5, (i, j) => { const a = mix(a1, a0, i / 8), r = mix(0.17, 0.68, j / 5); return v3(Math.cos(a) * r, Math.sin(a) * r, 0.05); }, (i, j) => { const a = mix(a1, a0, i / 8) - am, r = mix(0.17, 0.68, j / 5); return [0.5 - (Math.sin(a) * r) / 0.56, 0.5 + (Math.cos(a) * r - 0.46) / 0.78]; }, false), null, wheel); p.add('bronze', new THREE.BoxGeometry(0.52, 0.03, 0.08), (m) => { m.position.set(Math.cos(a1 + 0.02) * 0.43, Math.sin(a1 + 0.02) * 0.43, 0.05); m.rotation.z = a1 + 0.02; }, wheel); }
  p.add('bronze', arc([[-0.05, -0.1], [0.08, -0.1], [0.08, 0.1], [-0.02, 0.12], [-0.05, 0.08]], 0.7, 0, TAU * 0.9999, 48, 0.5), null, wheel); p.add('bronze', lathe([[0, 0.2], [0.06, 0.19], [0.09, 0.13], [0.19, 0.09], [0.2, 0], [0, 0]], 20).rotateX(Math.PI / 2), null, wheel);
  p.add('leaf', leaf(0.36, 0.14, 0), (m) => { m.position.set(1.32, -0.56, 0.62); m.rotation.z = Math.PI; }); // pointer

  // frame for the collectible card
  p = part('frame', [1.9, 1.8, 0.6], 0.15); p.add('bronze', box(0.84, 1.1, 0.07, 0.02), (m) => m.position.copy(HOLD).add(v3(0, 0, -0.07))); for (const s of [-1, 1]) { p.add('bronze', box(0.08, 1.12, 0.17, 0.025), (m) => m.position.copy(HOLD).add(v3(s * 0.4, 0, 0))); p.add('bronze', box(0.84, 0.08, 0.17, 0.025), (m) => m.position.copy(HOLD).add(v3(0, s * 0.53, 0))); }
  p.add('bronze', plate(spadeShape(0.42), 0.12, 0.02), (m) => m.position.copy(HOLD).add(v3(0, 0.78, 0))); p.add('wood', tube([v3(0.95, 1.15, 0.05), v3(1.25, 1.45, 0.12), HOLD.clone().add(v3(-0.3, -0.05, -0.12))], (t) => 0.1 - 0.03 * t, { n: 12, m: 16 }));
  p = part('rare', [3.5, 1.9, 1.0], 0.25); const rare = new THREE.Group(); p.g.add(rare); p.add('rare', sheet(0.68, 0.95, 0.02), null, rare);

  // chips bolt the limbs on, dice hang below and keep it steady
  p = part('chips', [-1.3, 0, 1.0], 0.2);
  for (const [k, y] of [[0, 1.44], [1, -1.4]]) for (let i = 0; i < 4; i++) { const kind = ['red', 'black', 'felt', 'red'][(i + k) % 4], at = v3(0.62 + (rnd(i + k * 7) - 0.5) * 0.05, y + (rnd(i + 9 + k * 5) - 0.5) * 0.05, 0.26 + i * 0.09); for (const [m, g] of [[kind, chipBody()], ['bone', chipMarks()]]) p.add(m, g, (q) => { q.position.copy(at); q.rotation.z = rnd(i * 3 + k) * TAU; }); }
  p = part('dice', [-2.6, -0.6, 0.8], 0.25); const swing = new THREE.Group(); swing.position.set(0.22, -2.95, 0.18); p.g.add(swing);
  p.add('wrap', tube([v3(0, 0.15, 0), v3(0.02, -0.4, 0), v3(-0.02, -0.75, 0)], () => 0.03, { n: 8, m: 10 }), null, swing); p.add('wrap', tube([v3(-0.02, -0.75, 0), v3(0.12, -1.0, 0.05), v3(0.2, -1.35, 0.05)], () => 0.026, { n: 8, m: 8 }), null, swing);
  const SPOT = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]] };
  const die = (at, turn, size) => { const g = new THREE.Group(); g.position.set(...at); g.rotation.set(...turn); swing.add(g); p.add('bone', box(size, size, size, size * 0.12), null, g); const dots = [], one = []; [[1, [0, 0, 0]], [6, [Math.PI, 0, 0]], [2, [0, Math.PI / 2, 0]], [5, [0, -Math.PI / 2, 0]], [3, [-Math.PI / 2, 0, 0]], [4, [Math.PI / 2, 0, 0]]].forEach(([n, r]) => { for (const [x, y] of SPOT[n]) (n === 1 ? one : dots).push(new THREE.CylinderGeometry(size * (n === 1 ? 0.15 : 0.095), size * (n === 1 ? 0.15 : 0.095), 0.02, 14).rotateX(Math.PI / 2).translate(x * size * 0.25, y * size * 0.25, size / 2 + 0.002).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)))); }); p.add('black', mergeGeometries(dots), null, g); p.add('red', mergeGeometries(one), null, g); return g; };
  const dice = [die([-0.08, -1.0, 0], [0.5, 0.6, 0.3], 0.5), die([0.26, -1.6, 0.06], [-0.6, -0.5, -0.2], 0.46)];

  // ivy: a sign of the place the order came from
  p = part('ivy', [-2.4, 1.9, 0.6], 0.2); const ivyG = hinge(p, 0), spine = new THREE.CatmullRomCurve3(UP.map(([x, y]) => v3(x, y)), false, 'centripetal'), ivyLeaves = [], round = (t) => { const c = spine.getPointAt(0.1 + t * 0.72), a = t * TAU * 2.6 + 0.6; return c.add(v3(Math.cos(a) * 0.24, 0, Math.sin(a) * (0.42 - 0.1 * t))); };
  p.add('wood', tube(Array.from({ length: 26 }, (_, k) => round(k / 25)), (t) => 0.045 - 0.022 * t, { n: 8, m: 110 }), null, ivyG); for (let k = 0; k < 8; k++) { const t = (k + 0.6) / 8, at = round(t), l = 0.42 - 0.1 * t; ivyLeaves.push(p.add('leaf', leaf(l, l * 0.36), (m) => { m.position.copy(at); m.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(Math.cos(k * 2.4), 0.5, 0.7 + 0.4 * Math.sin(k * 1.7)).normalize()); }, ivyG)); }

  // the card on the string
  p = part('card', [-1.5, 0.1, 1.0], 0.3); const mover = new THREE.Group(); p.g.add(mover); const faces = SUITS.map((k) => card(p, k, mover)); mover.position.set(REST + 0.5, LANE, FRONT); mover.rotation.z = -Math.PI / 2; rare.position.copy(HOLD);

  // ---- things that only exist during a shot
  p = part('magic', [0, 0, 0]); const flock = Array.from({ length: 26 }, (_, k) => card(p, SUITS[k % 4], p.g)), sprouts = Array.from({ length: 14 }, (_, k) => p.add('leaf', leaf(0.55, 0.17), null)), coins = Array.from({ length: 14 }, (_, k) => { const g = new THREE.Group(); p.g.add(g); p.add(['red', 'felt', 'black'][k % 3], chipBody(0.3), null, g); p.add('bone', chipMarks(0.3), null, g); return g; });
  const halos = Array.from({ length: 3 }, () => p.add('beam', new THREE.TorusGeometry(1, 0.03, 8, 60))), streaks = Array.from({ length: 3 }, () => p.add('beam', new THREE.ConeGeometry(0.06, 1, 6).rotateZ(-Math.PI / 2).translate(-0.5, 0, 0).rotateY(0))); for (const m of [...halos, ...streaks]) m.material.uniforms.uHalo.value = 1;
  // paper dragon, folded out of a card. Seen from the side, because that is where a dragon looks most like a dragon: horns, open mouth, bent neck, long tail
  const beast = new THREE.Group(); p.g.add(beast); const BONES = [[-2.35, 0.5, 0.03, 0.03], [-2.0, -0.05, 0.08, 0.07], [-1.4, -0.42, 0.14, 0.11], [-0.7, -0.34, 0.27, 0.21], [0.02, -0.08, 0.38, 0.3], [0.52, 0.42, 0.25, 0.19], [0.6, 0.95, 0.18, 0.14], [0.92, 1.32, 0.16, 0.12]];
  const rings = BONES.map(([x, y, h, w], i) => { const a = BONES[Math.max(0, i - 1)], b = BONES[Math.min(BONES.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; return { up: [x + nx * h, y + ny * h, 0], down: [x - nx * h, y - ny * h, 0], near: [x, y, w], far: [x, y, -w], n: [nx, ny] }; });
  const scales = [], belly = [], thorns = []; for (let i = 0; i < rings.length - 1; i++) { const a = rings[i], b = rings[i + 1]; scales.push([a.near, b.near, b.up], [a.near, b.up, a.up], [b.far, a.far, b.up], [a.far, a.up, b.up]); belly.push([a.down, b.down, b.near], [a.down, b.near, a.near], [b.down, a.down, b.far], [a.down, a.far, b.far]); if (i > 0) { const m = (k) => a.up.map((v, j) => v + (b.up[j] - v) * k); const tip = m(0.35); thorns.push([m(0.25), m(0.75), [tip[0] + a.n[0] * 0.24, tip[1] + a.n[1] * 0.24, 0]]); } }
  for (const z of [0.15, -0.15]) scales.push([[-0.85, -0.42, z], [-0.42, -0.42, z], [-0.95, -0.92, z * 1.5]], [[-0.95, -0.92, z * 1.5], [-0.78, -0.72, z * 1.5], [-0.55, -1.08, z * 1.6]], [[0.0, -0.3, z], [0.36, -0.1, z], [0.12, -0.72, z * 1.5]], [[0.12, -0.72, z * 1.5], [0.22, -0.5, z * 1.5], [0.52, -0.84, z * 1.6]]);
  scales.push([[-2.33, 0.45, 0], [-2.12, 0.78, 0], [-2.62, 1.12, 0]], [[-2.33, 0.45, 0], [-2.62, 1.12, 0], [-2.66, 0.58, 0]]); p.add('red', folded(scales), null, beast); p.add('bone', folded([...belly, ...thorns]), null, beast);
  const head = new THREE.Group(); head.position.set(0.95, 1.36, 0); head.scale.setScalar(1.35); beast.add(head); const jaw = new THREE.Group(); jaw.position.set(0.04, -0.05, 0); head.add(jaw);
  const skull = [], horns = [], chin = [], teeth = []; for (const s of [1, -1]) { skull.push([[-0.14, 0.08, 0], [0.08, 0, s * 0.18], [0.16, 0.27, 0]], [[0.16, 0.27, 0], [0.08, 0, s * 0.18], [0.66, 0.13, 0]], [[0.66, 0.13, 0], [0.08, 0, s * 0.18], [0.7, -0.03, s * 0.07]], [[0.66, 0.13, 0], [0.7, -0.03, s * 0.07], [0.8, -0.02, 0]], [[0, 0.04, s * 0.16], [-0.06, -0.13, s * 0.12], [-0.42, -0.06, s * 0.3]]); horns.push([[0.12, 0.23, s * 0.05], [-0.04, 0.12, s * 0.12], [-0.62, 0.5, s * 0.2]], [[-0.02, 0.1, s * 0.13], [-0.1, 0.02, s * 0.13], [-0.46, 0.17, s * 0.27]]); chin.push([[0, 0.02, s * 0.14], [0.56, 0, 0], [0.08, -0.14, 0]]); teeth.push([[0.62, -0.02, s * 0.08], [0.52, -0.01, s * 0.09], [0.58, -0.14, s * 0.075]], [[0.42, -0.01, s * 0.11], [0.33, 0, s * 0.12], [0.38, -0.1, s * 0.1]]); }
  p.add('red', folded(skull), null, head); p.add('bone', folded([...horns, ...teeth]), null, head); p.add('black', folded([[[0.08, 0, 0.18], [0.08, 0, -0.18], [0.78, -0.03, 0]]]), null, head); p.add('red', folded(chin), null, jaw); p.add('black', folded([[[0, 0.02, 0.14], [0, 0.02, -0.14], [0.56, 0, 0]]]), null, jaw); for (const s of [1, -1]) p.add('energy', new THREE.SphereGeometry(0.052, 10, 8), (m) => m.position.set(0.27, 0.13, s * 0.105), head);
  // the outside of a wing is a spade, the inside is the back of a card
  const wings = [1, -1].map((s) => { const g = new THREE.Group(); g.position.set(0.02, 0.22, s * 0.12); beast.add(g); const at = (x, y, z) => [x, y, s * z], O = at(0, 0, 0), wrist = at(0.05, 1.2, 0.5), rim = [at(-0.75, 2.05, 0.95), at(-0.92, 1.32, 0.86), at(-1.55, 1.3, 0.95), at(-1.2, 0.8, 0.7), at(-1.5, 0.45, 0.66), at(-0.95, 0.28, 0.4), at(-0.72, -0.16, 0.06)], list = [[O, wrist, rim[6]]]; for (let k = 0; k < 6; k++) list.push([wrist, rim[k], rim[k + 1]]); p.add('spade', folded(s > 0 ? list : list.map(([a, b, c]) => [a, c, b]), -0.66, 0.98), null, g); return [s, g]; });
  const mark = new THREE.Group(); mark.position.set(1.2, LANE, FRONT); root.add(mark); // where the shot leaves
  finish();

  // ---- how it behaves
  const state = { run: 99, kind: 0, suit: 0, from: 0, turn: 0, mode: 0, tint: 2 }; let bag = [], stay = false;
  const pick = () => { if (!bag.length) bag = [0, 1, 2, 3].sort(() => Math.random() - 0.5); return bag.pop(); };
  function trigger(D, mode) { D.mode = mode; if (D.run < END[D.kind]) return; D.kind = mode; D.run = 0; stay = false; if (mode === 0) { D.from = D.suit; D.suit = pick(); } else D.from = D.suit; }
  const LIGHT = [2, 1, 0, 0]; // spade blue, heart green, diamond and club amber
  function act(D, dt, together, calm) {
    if (calm) { if (D.run < 99 && !stay) { stay = true; D.run = [99, 2.0, 3.4][D.kind]; } D.tint = D.kind === 2 ? 1 : D.kind ? 0 : LIGHT[D.suit]; if (!together) D.run = 99; return; }
    if (!together) D.run = 99; D.run += dt; const r = D.run, on = r < END[D.kind]; if (on && r > 1.0) D.tint = D.kind === 2 ? 1 : D.kind ? 0 : LIGHT[D.suit];
    D.glow = on && together ? smooth(GO - 0.1, GO + 0.04, r) * (1 - smooth(GO + 0.25, GO + 0.6, r)) + (D.kind === 2 ? 0.7 * smooth(1.6, 1.9, r) * (1 - smooth(4.6, 5, r)) : 0) : 0;
  }
  const a = v3(), hide = (list) => list.forEach((m) => (m.visible = false));
  function pose(D, t) {
    const e = parts.string.e, live = D.apart < 0.02, r = live ? Math.max(0, D.run - Math.max(0, D.time - t)) : 99, k = D.kind, on = r < END[k], after = r - GO, P = v3(Math.max(1.7, D.reach - (k === 2 ? 0.45 : 0)), LANE + (k === 2 ? 0.55 : 0.1), k === 2 ? 1.1 : FRONT);
    // the string pulls, holds, lets go and trembles
    const pull = on ? smooth(0.35, 1.0, r) * (after < 0 ? 1 : 0) : 0, shake = on && after > 0 ? Math.exp(-after * 6.5) * Math.cos(after * 46) : 0, x = REST - 1.7 * pull + 0.16 * shake, bend = 0.15 * pull - 0.02 * shake;
    upperG.turn(bend); tips[0].turn(bend); ivyG.turn(bend); lowerG.turn(-bend); tips[1].turn(-bend);
    ropes.forEach((g, i) => { a.copy(HOOK[i]).sub(HINGE[i]).applyAxisAngle(v3(0, 0, 1), i ? -bend : bend).add(HINGE[i]); g.position.set(x, LANE, 0.02); a.sub(g.position); g.scale.set(1, a.length(), 1); g.quaternion.setFromUnitVectors(v3(0, 1, 0), a.normalize()); }); knot.position.set(x, LANE, 0.02);
    const want = Math.PI / 2 - (D.suit * TAU) / 8, was = Math.PI / 2 - (D.from * TAU) / 8, u = on && k === 0 ? 1 - (1 - Math.min(1, r / 1.08)) ** 3 : 1; wheel.rotation.z = mix(was + TAU * 2, want, u); // slows down like a real one
    rolls.forEach((g, i) => (g.rotation.z = (i ? -1 : 1) * (t * 0.6 + (on ? 26 * smooth(0.9, 1.6, r) : 0))));
    swing.rotation.z = 0.09 * Math.sin(t * 1.9) * (1 - e) + (on ? 0.5 * Math.sin(after * 7) * Math.exp(-Math.max(0, after) * 1.6) * (after > 0 ? 1 : 0) - 0.12 * pull : 0); swing.rotation.x = 0.06 * Math.sin(t * 1.3); dice[0].rotation.y = 0.6 + 0.3 * Math.sin(t * 0.8) + (on ? smooth(GO, GO + 1.2, r) * TAU : 0); dice[1].rotation.x = -0.6 + 0.3 * Math.sin(t * 0.7) - (on ? smooth(GO, GO + 1.4, r) * TAU : 0);
    root.position.set(0, 0, 0); D.cut = 0; hide([...flock, ...sprouts, ...halos, ...streaks, beast]); hide(coins); parts.magic.g.visible = live;
    const bloom = on && k === 0 && D.suit === 1 ? smooth(GO + 0.3, GO + 0.6, r) * (1 - smooth(2.6, 3.2, r)) : 0; ivyLeaves.forEach((m, i) => m.scale.setScalar(1 + bloom * (0.9 + 0.25 * Math.sin(t * 14 + i))));

    // the normal card
    faces.forEach((m, i) => (m.visible = i === (on && k === 0 && r < 0.98 ? (r < 0.5 ? D.from : Math.floor(r * 22) % 4) : D.suit))); mover.visible = true; mover.scale.setScalar(1); mover.position.set(x + 0.5, LANE, FRONT); mover.rotation.set(0, 0, -Math.PI / 2);
    const deal = (u) => { mover.position.set(mix(SHOE.x, REST + 0.5, smooth(0.3, 1, u)), mix(SHOE.y, LANE, smooth(0.1, 1, u)), FRONT + 0.25 * Math.sin(u * Math.PI)); mover.rotation.z = -Math.PI / 2 * smooth(0.2, 1, u); mover.visible = u > 0; };
    if (on && k === 0 && after > 0) {
      const hit = 0.3, far = D.suit === 0, u = Math.min(1, after / hit), cx = far ? mix(REST - 1.2, P.x, after / hit) : mix(REST - 1.2, P.x, u); mover.position.set(cx, mix(LANE, P.y, u), FRONT + 0.3 * u); mover.rotation.z = -Math.PI / 2 - after * 30; mover.scale.setScalar(1 + 0.9 * u); mover.visible = far ? after < 1 : u < 1;
      if (after < 0.55) streaks.forEach((m, i) => { m.visible = true; const l = Math.min(3.4, cx - REST + 1.2) * (1 - smooth(hit, 0.55, after)); m.position.set(Math.min(cx, far ? 99 : P.x), LANE + (i - 1) * 0.2, FRONT + 0.1); m.scale.set(Math.max(0.01, l * [0.7, 1, 0.6][i]), 1 - 0.6 * (after / 0.55), 1); });
      const w = after - hit;
      if (D.suit === 0) D.cut = 0.45 * smooth(0.12, 0.24, after) * (1 - smooth(0.95, 1.35, after));
      if (w > 0 && D.suit === 1) sprouts.forEach((m, i) => { const q = (i / sprouts.length) * TAU, s = 1.3 + rnd(i) * 1.9, d = (1 - Math.exp(-w * 4)) * s; m.visible = w < 1.7; m.position.set(P.x + Math.cos(q) * d, P.y + Math.sin(q) * d - w * w * 0.5, 0.7 + rnd(i + 4)); m.rotation.set(0.5 * Math.sin(t * 4 + i), 0.6 * Math.sin(t * 3 + i * 2), q - Math.PI / 2 + 0.3 * Math.sin(t * 2 + i)); m.scale.setScalar(1.5 * smooth(0, 0.25, w) * (1 - smooth(1.2, 1.7, w))); });
      if (w > 0 && D.suit === 2) coins.forEach((g, i) => { const vx = (rnd(i) - 0.5) * 5.4, vy = 3.6 + rnd(i + 3) * 4.4; g.visible = w < 1.7; g.position.set(P.x + vx * w, P.y + vy * w - 5.6 * w * w, 0.6 + rnd(i + 8) * 1.2); g.rotation.set(w * (5 + 6 * rnd(i + 2)), w * 5 * rnd(i + 6), 0); g.scale.setScalar(1.3 * smooth(0, 0.12, w)); });
      if (w > 0 && D.suit === 3) { halos.forEach((h, i) => { const q = (w - i * 0.12) / 0.8; h.visible = q > 0 && q < 1; h.position.set(P.x, P.y, 0.6); h.scale.setScalar(0.3 + 4.2 * (1 - (1 - q) ** 3)); }); const s = 0.17 * Math.exp(-w * 6); root.position.set(Math.sin(w * 90) * s, Math.cos(w * 71) * s, 0); }
    }
    if (on && k === 0 && r > 2.5) { mover.scale.setScalar(1); deal((r - 2.5) / 0.6); }

    // the whole deck
    deck.forEach((m) => (m.visible = !(on && k === 1 && r > 0.3 && r < 3.4)));
    if (on && k > 0) { mover.visible = false; if (k === 1 && r > 3.4) deal((r - 3.4) / 0.5); if (k === 2 && r > 5.4) deal((r - 5.4) / 0.5); }
    if (on && k === 1) flock.forEach((m, i) => {
      const n = flock.length, f = (i / (n - 1)) * 2 - 1, come = smooth(0.05 + i * 0.012, 0.42 + i * 0.012, r), fan = 0.95 * f; if (r > 3.7) return; m.visible = come > 0 && (after > 0 || i % 3 === 0);
      if (after < 0) { const R = 1.05; m.position.set(mix(SHOE.x, x + 0.05 + Math.cos(fan) * R, come), mix(SHOE.y, LANE + Math.sin(fan) * R, come), FRONT + 0.1 + (n - i) * 0.012); m.rotation.set(0, 0, mix(0, fan - Math.PI / 2, come)); m.scale.setScalar(1 + 0.25 * come); return; }
      const v = 14 + rnd(i) * 17, drag = 2.6, d = (v * (1 - Math.exp(-after * drag))) / drag, q = fan * 0.72 + (rnd(i + 20) - 0.5) * 0.16, fall = 0.55 * after * after; m.position.set(REST - 1 + Math.cos(q) * d, LANE + Math.sin(q) * d - fall, FRONT + 0.2 + (rnd(i + 40) - 0.35) * 2.6 * Math.min(1, after * 2)); const slow = 1 - Math.exp(-after * 2); m.rotation.set(slow * (rnd(i + 5) - 0.5) * 5 + 0.7 * Math.sin(t * 2.4 + i), slow * (rnd(i + 6) - 0.5) * 6 + 0.6 * Math.sin(t * 2 + i * 2), fan - Math.PI / 2 - slow * 9 * (rnd(i + 7) + 0.4)); m.scale.setScalar(1.25 + 0.45 * slow - 1.7 * smooth(3.0 + rnd(i) * 0.3, 3.6, r));
    });

    // the collectible card: it stops in the air, unfolds into a dragon and folds itself up again
    rare.position.copy(HOLD); rare.rotation.set(0, 0, 0); rare.scale.setScalar(1); rare.visible = true;
    if (on && k === 2) {
      const come = smooth(0, 0.5, r); if (after < 0) { rare.position.set(mix(HOLD.x, x + 0.52, come), mix(HOLD.y, LANE, come), FRONT + 0.1 + 0.5 * Math.sin(come * Math.PI)); rare.rotation.z = (-Math.PI / 2) * come; }
      else { const u = 1 - (1 - Math.min(1, after / 0.42)) ** 2, back = smooth(4.95, 5.6, r); rare.position.set(mix(REST - 1.2, P.x, u), mix(LANE, P.y, u), mix(FRONT, P.z, u)); rare.rotation.set(0, 0, -Math.PI / 2 - TAU * 1.25 * u * 1.0 + 0); rare.rotation.z = -Math.PI / 2 + (Math.PI / 2 - TAU * 2) * u; if (back > 0) { rare.position.lerp(HOLD, back); rare.position.z += Math.sin(back * Math.PI) * 0.6; rare.rotation.z = back * TAU; } }
      const open = smooth(1.66, 2.2, r) * (1 - smooth(4.5, 4.95, r)), pop = open > 0 && r < 3 ? 1 + 0.16 * Math.sin(Math.min(1, (r - 1.66) / 0.8) * Math.PI) : 1; rare.scale.setScalar(Math.max(0.001, 1 - smooth(0.15, 0.6, open))); rare.visible = open < 0.6;
      beast.visible = open > 0.02; const flap = 0.5 + 0.5 * Math.sin(t * 6.5), size = 1.2 * Math.min(1, Math.max(0.72, D.reach / 5)); beast.position.set(P.x + 0.25 * size, P.y - 0.35 * size + 0.22 * open * (1 - flap), P.z); beast.scale.setScalar(Math.max(0.001, size * open * pop)); beast.rotation.set(0, -0.42 + 0.2 * Math.sin(t * 1.1) + (1 - open) * 4, 0.06 * Math.sin(t * 1.7));
      const roar = smooth(2.4, 2.65, r) * (1 - smooth(3.5, 3.8, r)); wings.forEach(([s, g]) => { g.rotation.x = s * (0.72 * flap - 0.22); g.scale.x = Math.max(0.03, smooth(0.35, 1, open)); }); jaw.rotation.z = -0.22 - 0.42 * roar; head.rotation.z = -0.12 + 0.3 * roar + 0.06 * Math.sin(t * 2);
      halos.forEach((h, i) => { const q = (r - 1.66 - i * 0.14) / 0.7; h.visible = q > 0 && q < 1; h.position.copy(P); h.position.z -= 0.6; h.scale.setScalar(0.4 + 2.6 * smooth(0, 1, q)); });
    }
  }
  return {
    root, parts, owner, takeApart, state, trigger, act, pose, sway: 1, start: -0.32, silent: ['magic'], heart: () => mark, aim: v3(1, 0, 0), lamp: 0.9,
    frame: { whole: { h: 13.4, w: 9.5, narrow: 6.6, x: 2.4, xNarrow: 1.1, middle: -0.1, y: 0.2 }, apart: { h: 18.6, w: 13, narrow: 12.6, x: 0.5, xNarrow: 0.5, y: 0.3 }, near: [0.6, 0.4, 0.7, 0.4] },
  };
}
