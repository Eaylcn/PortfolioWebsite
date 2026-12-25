// Shapes and parts shared by every piece. There is no colour here: a surface only says which material it is, and the style (styles.js) decides how that looks.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const MATERIAL = { wood: 1, steel: 2, bronze: 3, eye: 4, wrap: 5, leaf: 6, energy: 7, skin: 8, flesh: 9, blood: 10, drop: 11, beam: 12, gate: 13, spade: 14, heart: 15, diamond: 16, club: 17, back: 18, rare: 19, bone: 20, black: 21, red: 22, felt: 23 };
export const TAU = Math.PI * 2, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---- surfaces
// surface from a grid at(i, j). closed: joins itself along i
export function surface(nu, nv, at, uv, closed = true) {
  const P = [], T = [], I = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j), t = uv(i, j); P.push(p.x, p.y, p.z); T.push(t[0], t[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal, a = v3(), b = v3(); for (let j = 0; j <= nv; j++) { const k = j * w, e = k + nu; a.fromBufferAttribute(n, k).add(b.fromBufferAttribute(n, e)).normalize(); n.setXYZ(k, a.x, a.y, a.z); n.setXYZ(e, a.x, a.y, a.z); } }
  return g;
}

// Tube along a curve. radius(t, angle) can change, the ends are flat
export function tube(points, radius, { n = 16, m = 48 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), length = curve.getLength(), rows = [];
  const T0 = curve.getTangentAt(0), side = Math.abs(T0.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0); side.addScaledVector(T0, -side.dot(T0)).normalize();
  for (let j = 0; j <= m; j++) { const t = j / m, p = curve.getPointAt(t), d = curve.getTangentAt(t); side.addScaledVector(d, -side.dot(d)).normalize(); rows.push({ t, p, a: side.clone(), b: v3().crossVectors(d, side), full: 1 }); }
  const rings = [{ ...rows[0], full: 0 }, rows[0], ...rows, rows[m], { ...rows[m], full: 0 }];
  return surface(n, rings.length - 1, (i, j) => { const s = rings[j], a = ((i % n) / n) * TAU, r = radius(s.t, a) * s.full; return s.p.clone().addScaledVector(s.a, Math.cos(a) * r).addScaledVector(s.b, Math.sin(a) * r); }, (i, j) => [i / n, rings[j].t * length]);
}

// Turned on a lathe around y: profile = [[radius, y], ...]
export function lathe(profile, n = 32, crease = 0.5) {
  let s = 0; const path = profile.map((p, k) => (s += k ? Math.hypot(p[0] - profile[k - 1][0], p[1] - profile[k - 1][1]) : 0));
  return toCreasedNormals(surface(n, profile.length - 1, (i, j) => { const a = ((i % n) / n) * TAU; return v3(Math.cos(a) * profile[j][0], profile[j][1], -Math.sin(a) * profile[j][0]); }, (i, j) => [i / n, path[j]]), crease);
}

// Box with cut corners
export function box(w, h, d, k = 0.03) {
  const s = new THREE.Shape(); s.moveTo(-w / 2 + k, -h / 2); s.lineTo(w / 2 - k, -h / 2); s.lineTo(w / 2, -h / 2 + k); s.lineTo(w / 2, h / 2 - k); s.lineTo(w / 2 - k, h / 2); s.lineTo(-w / 2 + k, h / 2); s.lineTo(-w / 2, h / 2 - k); s.lineTo(-w / 2, -h / 2 + k); s.closePath();
  return toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: d - 2 * k, bevelEnabled: true, bevelThickness: k, bevelSize: k, bevelOffset: -k, bevelSegments: 1 }).translate(0, 0, -d / 2 + k), 0.5);
}

export function leaf(len, wide, bend = 0.5) {
  const n = 10, m = 16;
  return surface(n, m, (i, j) => { const u = (i / n) * 2 - 1, t = j / m, w = wide * Math.sin(Math.PI * Math.pow(t, 0.72)) * (1 - 0.12 * Math.cos(t * 21)); return v3(u * w, t * len, Math.abs(u) * w * 0.42 - Math.sin(t * Math.PI * 0.6) * bend * len * t); }, (i, j) => [(i / n) * 2 - 1, (j / m) * len], false);
}

// Playing card facing +z, a little bent. The front shows its material, the back always shows the back of a card
export function sheet(w = 0.62, h = 0.87, bend = 0, r = 0.07) {
  const Y = [0, 0.12, 0.35, 0.7, 1].map((k) => k * r), rows = [...Y.map((y) => y - h / 2), -h * 0.2, 0, h * 0.2, ...Y.map((y) => h / 2 - y).reverse()], half = (y) => { const d = Math.abs(y) - (h / 2 - r); return w / 2 - r + (d > 0 ? Math.sqrt(Math.max(0, r * r - d * d)) : r); };
  return surface(6, rows.length - 1, (i, j) => { const y = rows[j], x = ((i / 6) * 2 - 1) * half(y); return v3(x, y, -bend * (x * x + 0.5 * y * y)); }, (i, j) => [(((i / 6) * 2 - 1) * half(rows[j])) / w + 0.5, rows[j] / h + 0.5], false);
}

// Flat shape with cut edges, for example a suit made of metal
export function plate(shape, depth, k = 0.02) { return toCreasedNormals(new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * k, bevelEnabled: true, bevelThickness: k, bevelSize: k, bevelOffset: -k, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -depth / 2 + k), 0.5); }

// Piece of a ring: section is a closed polygon [[in to out, back to front], ...] swept around z from a0 to a1
export function arc(section, r, a0, a1, n = 10, crease = 0.4) {
  const m = section.length, ox = section.reduce((s, k) => s + k[0], 0) / m, oz = section.reduce((s, k) => s + k[1], 0) / m;
  return toCreasedNormals(surface(m, n + 2, (i, j) => { const end = j === 0 || j === n + 2, a = mix(a0, a1, Math.min(n, Math.max(0, j - 1)) / n), [dr, dz] = end ? [ox, oz] : section[i % m]; return v3(Math.cos(a) * (r + dr), Math.sin(a) * (r + dr), dz); }, (i, j) => [i / m, (j / n) * Math.abs(a1 - a0) * r]), crease);
}

// wood that grew: grooves, a slow twist and knots. knots = [[place, angle, height], ...]
export const grained = (r, { grooves = 3, twist = 2.4, deep = 0.09, knots = [] } = {}) => (t, a) => { let k = mix(r[0], r[1], t) * (1 + deep * Math.cos(grooves * a + twist * TAU * t) + 0.035 * Math.sin(5 * a - 11 * t)); for (const [at, angle, len] of knots) k += len * Math.exp(-(((t - at) / 0.05) ** 2)) * Math.max(0, Math.cos(a - angle)) ** 3; return k; };

// ---- parts
// Every part is its own group, so any piece can be taken apart. away: where it goes, order: how late it leaves (0 to 0.3).
export function pieceKit(makeMaterial) {
  const root = new THREE.Group(), parts = {}, owner = [null], noShadow = ['beam', 'energy', 'blood', 'drop', 'gate']; // owner[line number] = part name
  const part = (name, away, order = 0) => {
    const g = new THREE.Group(); g.name = name; root.add(g);
    return (parts[name] = { name, g, away: v3(...away), order, e: 0, add(material, geo, place = null, group = g) { const m = new THREE.Mesh(geo, makeMaterial(MATERIAL[material], owner.push(name) - 1, name)); if (place) place(m); m.frustumCulled = false; if (!noShadow.includes(material)) m.layers.enable(1); group.add(m); return m; } });
  };
  const leafOn = (p, at, dir, len, wide) => p.add('leaf', leaf(len, wide), (m) => { m.position.copy(at); m.quaternion.setFromUnitVectors(v3(0, 1, 0), dir.clone().normalize()); });
  // remembers where every part lives and how big it is, for framing a part up close
  const finish = () => { root.updateMatrixWorld(true); for (const q of Object.values(parts)) { q.home = q.g.position.clone(); const s = new THREE.Box3().setFromObject(q.g).getBoundingSphere(new THREE.Sphere()); q.centre = s.center.clone(); q.size = s.radius; } };
  const takeApart = (k) => { for (const q of Object.values(parts)) { const u = Math.min(1, Math.max(0, k * 1.3 - q.order)); q.e = u * u * (3 - 2 * u); q.g.position.copy(q.home).addScaledVector(q.away, q.e); } };
  return { root, parts, owner, part, leafOn, finish, takeApart };
}
