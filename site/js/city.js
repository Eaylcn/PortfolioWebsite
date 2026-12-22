// Where every piece of the city kit goes. The grey boxes decide the sizes; this only dresses them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL, STREET } from './game.js';
import { Assembly, bakeBay, night } from './kit.js';

export const DEPTH = 6;
const FRONT = DEPTH / 2;
const Q = Math.PI / 2;

function random(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

// One entry per roof. floors: pieces from the street up, each with its height in metres.
const STYLES = {
  A: {
    tint: 0xffffff, side: 'Brick_Plain_3', sideWindow: 'Brick_Window_Trim_Single', low: 'Brick_Plain_1', cornice: 'Cornice_Trim',
    rows: [[3, c => (c === 2 || c === 6 ? 'DoorFrame_Trim' : 'Trim_FirstFloor_Window_001')], [1, () => 'Metal_Plain_1'], ...Array(3).fill([3, () => 'Brick_Window_Trim_Single'])],
  },
  B: {
    tint: 0xd9b9a0, side: 'Brick_Plain_3', sideWindow: 'Brick_Window_Square_Single', low: 'Brick_Plain_1', cornice: 'Cornice_Metal',
    rows: [[3, c => (c === 1 ? 'DoorFrame_Metal_Single' : 'Metal_FirstFloor_Window')], [1, () => 'Metal_Plain_1'], ...Array(3).fill([3, () => 'Brick_Window_Square_Single']), [1, () => 'Brick_Plain_1']],
  },
  C: {
    tint: 0xf3d8c8, side: 'Brick_Plain_3', sideWindow: 'Brick_Window_Square_Single', low: 'Brick_Plain_1', cornice: 'Cornice_Metal',
    rows: [[3, c => (c === 0 ? 'DoorFrame_Metal_Single' : 'Metal_FirstFloor_Window')], [1, () => 'Metal_Plain_1'], ...Array(4).fill([3, c => (c ? null : 'Metal_Window')])],
  },
  D: {
    tint: 0xc99c88, side: 'Brick_Plain_3', sideWindow: 'Brick_Window_Trim_Single', low: 'Brick_Plain_1', cornice: 'Cornice_Trim',
    rows: [[3, c => (c === 3 ? 'DoorFrame_Metal_Single' : 'Metal_FirstFloor_Window')], ...Array(4).fill([3, c => (c % 2 ? null : 'Brick_Window_CurvedDouble')])],
  },
  E: {
    tint: 0xffffff, side: 'Trim_Plain_3', sideWindow: 'Trim_Window', low: 'Metal_Plain_1', cornice: 'Cornice_Trim',
    rows: [[3, c => (c === 3 ? 'DoorFrame_Trim' : 'Trim_FirstFloor_Window_001')], ...Array(5).fill([3, () => 'Trim_Window'])],
  },
};
const WIDE = new Set(['Metal_Window', 'Brick_Window_CurvedDouble', 'Brick_Inset_Window', 'Brick_RedWhite_DoubleWindow']);

export function buildCity(scene, renderer, kit, { small }) {
  const rnd = random(41);
  const a = new Assembly(kit);
  const parts = []; // bigger things made of several meshes
  const { metal, trim } = kit.mats;

  /* ---------- the five buildings ---------- */
  LEVEL.roofs.forEach((r, i) => {
    const st = STYLES[r.id];
    const cols = (r.x1 - r.x0) / 2;
    const cx = (r.x0 + r.x1) / 2;
    const height = r.top - STREET;
    const mid = STREET + height / 2;
    const late = i * 0.025;
    // Pieces hang in front of the boxes, spread apart, and lock on from the street up.
    const place = (name, x, y, z, more) => a.put(name, x, y, z, {
      tint: st.tint,
      off: [(x - cx) * 0.34, (y - mid) * 0.26 + 1, 7],
      from: 0.03 + late + (1 - (y - STREET) / height) * 0.1,
      to: 0.44 + late + ((y - STREET) / height) * 0.16,
      ...more,
    });
    const sideways = (name, side, y, z, more) => place(name, side < 0 ? r.x0 - 0.01 : r.x1 + 0.01, y, z, { ry: side * Q, off: [side * 0.8, 0.5, 8 + z * 0.4], ...more });

    let y = STREET;
    for (const [h, pick] of st.rows) {
      for (let c = 0; c < cols; c++) {
        const name = pick(c);
        if (!name) continue;
        const x = r.x0 + 1 + c * 2 + (WIDE.has(name) ? 1 : 0);
        place(name, x, y, FRONT + 0.01);
        if (name.startsWith('DoorFrame')) place('Door_3', x + 0.5, y, FRONT - 0.08);
      }
      for (const side of [-1, 1]) for (const z of [-2, 0, 2]) {
        const window = h === 3 && z === 0 && y > STREET + 3;
        sideways(h === 1 ? st.low : window ? st.sideWindow : st.side, side, y, z);
      }
      y += h;
    }
    for (let c = 0; c < cols; c++) place(`${st.cornice}_${c === 0 ? 'L' : c === cols - 1 ? 'R' : 'Center'}`, r.x0 + 1 + c * 2, y, FRONT + 0.01);
    for (const side of [-1, 1]) for (const z of [-2, 0, 2]) sideways(`${st.cornice}_${z === 2 ? (side < 0 ? 'R' : 'L') : 'Center'}`, side, y, z);
    for (let c = 0; c < cols; c++) {
      const x = r.x0 + 1 + c * 2;
      for (const z of [-2, 0, 2]) a.put('Roof_2x2', x, r.top + 0.205, z, { off: [(x - cx) * 0.3, 5 + rnd() * 1.2, z * 0.3], from: 0.12 + late + rnd() * 0.05, to: 0.6 + late + rnd() * 0.05 });
      place('Brick_Plain_1', x, r.top, -FRONT, { off: [(x - cx) * 0.3, 6.5, 0], from: 0.15 + late, to: 0.66 + late });
    }
    parts.push(part(tile(new THREE.BoxGeometry(r.x1 - r.x0 + 0.1, 0.1, 0.36), 2), trim, cx, r.top + 1.04, -FRONT - 0.1, 7.5, 0.18 + late, 0.7 + late));
  });

  /* ---------- on the roofs ---------- */
  const onRoof = (name, i, x, z, more = {}) => a.put(name, x, LEVEL.roofs[i].top + (more.up || 0), z, { off: [0, 7 + rnd() * 2, 0], from: 0.2 + rnd() * 0.05, to: 0.7 + rnd() * 0.08, tint: STYLES[LEVEL.roofs[i].id].tint, ...more });
  const hut = (i, x) => { // stair exit
    const z = -1.35;
    const o = { off: [0, 8, 0], from: 0.2, to: 0.72 };
    onRoof('DoorFrame_Metal_Single', i, x, z + 0.5, o);
    onRoof('Door_3', i, x + 0.5, z + 0.42, o);
    onRoof('Brick_Plain_3', i, x - 1, z - 0.5, { ...o, ry: -Q });
    onRoof('Brick_Plain_3', i, x + 1, z - 0.5, { ...o, ry: Q });
    parts.push(part(tile(new THREE.BoxGeometry(2.3, 0.16, 2.3), 2), metal, x, LEVEL.roofs[i].top + 3.08, z - 0.5, 8, 0.2, 0.72));
    parts.push(part(new THREE.BoxGeometry(1.9, 2.9, 1.2), new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 1 }), x, LEVEL.roofs[i].top + 1.5, z - 0.4, 8, 0.2, 0.72));
  };
  const chimney = (i, x, z = -2.1) => {
    onRoof('Brick_Column_TrimBricks', i, x, z, { scale: [1.5, 0.75, 1.5], off: [0, 7, 0], to: 0.74 });
    parts.push(part(tile(new THREE.BoxGeometry(1.2, 0.14, 1.2), 1), trim, x + 0.26, LEVEL.roofs[i].top + 2.3, z - 0.3, 7, 0.2, 0.74));
  };
  const units = (i, x, n = 1) => { for (let k = 0; k < n; k++) onRoof('Prop_ACUnit', i, x + k * 1.5, -2.1, { scale: [1.5, 1.5, 1.9], up: 0.02 }); };
  const pipe = (i, x, h = 0.6) => onRoof('Metal_Column_Small_Top', i, x, -2.2, { scale: [0.9, h, 0.9] });

  hut(0, -4.4);
  units(0, 3.2, 2);
  pipe(0, 6.6, 0.55);
  chimney(0, 7.6);
  units(1, 13.6);
  pipe(1, 15.6, 0.7);
  chimney(1, 17);
  units(2, 23.2);
  hut(3, 32);
  units(3, 34.2);
  pipe(3, 37.6, 0.6);
  units(4, 51.6);
  const tower = waterTower(kit);
  const stand = (x, i, z, s, to) => parts.push({ obj: group(tower.map(([g, m]) => mesh(g, m))), home: [x, LEVEL.roofs[i].top, z], off: [0, 9, 0], from: 0.22, to, scale: s });
  stand(-0.9, 0, -1.55, 0.82, 0.74);
  stand(39.9, 3, -1.5, 0.92, 0.78);

  /* ---------- the hoist behind the lift ---------- */
  const l = LEVEL.lift;
  for (const x of [l.x0 - 0.3, l.x1 + 0.3]) for (let k = 0; k < 8; k++) a.put(k === 7 ? 'Metal_Column_Small_Top' : k ? 'Metal_Column_Small_Center' : 'Metal_Column_Small_Bottom', x, STREET + k * 3, -2, { off: [0, 5 + k * 1.2, 0], from: 0.2 + k * 0.006, to: 0.52 + k * 0.03 });
  for (let k = 0; k < 8; k++) parts.push(part(tile(new THREE.BoxGeometry(l.x1 - l.x0 + 0.6, 0.12, 0.12), 2, 0.1), metal, (l.x0 + l.x1) / 2, STREET + 2.9 + k * 3, -2, 5 + k * 1.2, 0.22, 0.56 + k * 0.03));

  /* ---------- streets, front and back ---------- */
  for (let k = -8; k < 20; k++) {
    const x = k * 6 + 3;
    const o = { off: [0, -5, 0], from: 0.04 + Math.abs(k - 5) * 0.008, to: 0.4 + Math.abs(k - 5) * 0.012 };
    a.put('Street_2Lane', x, STREET, FRONT + 6.2, o);
    if (!small || (k > -5 && k < 16)) a.put('Street_2Lane', x, STREET, -FRONT - 6.2, o);
  }
  a.put('Decal_Crosswalk', 27.75, STREET + 0.02, FRONT + 6.2, { off: [0, -5, 0], from: 0.1, to: 0.45 });
  for (let k = 0; k < 14; k++) a.put('Prop_Bollard', -6 + k * 5.4, STREET, FRONT + 2.4, { off: [0, 4, 0], from: 0.2, to: 0.62 });
  a.build(scene);

  for (const p of parts) {
    p.obj.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.add(p.obj);
  }

  /* ---------- the rest of the city, in the same facades ---------- */
  const far = new THREE.Group();
  scene.add(far);
  const bays = [
    [['Brick_Window_Trim_Single', -1], ['Brick_Window_Trim_Single', 1]],
    [['Brick_Inset_Window', 0]],
    [['Trim_Window', -1], ['Trim_Window', 1]],
    [['Brick_Window_CurvedDouble', 0]],
    [['Metal_Window_Half', -1], ['Metal_FullWindow', 1]],
    [['Brick_RedWhite_DoubleWindow', 0]],
  ].map(b => bakeBay(renderer, kit, b));
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const lots = bays.map(() => []);
  const lot = (x, z, w, h, d, kind = Math.floor(rnd() * bays.length)) => lots[kind].push([x, z, w, h, d]);
  // Low buildings right behind the level, so it keeps a clean outline, then taller ones further back.
  const street = (z, x0, x1, low, high, wide) => {
    for (let x = x0; x < x1;) {
      const w = 4 * (2 + Math.floor(rnd() * wide));
      lot(x + w / 2, z - rnd() * 3, w, 3 * Math.round((low + rnd() * (high - low)) / 3), 12);
      x += w + (rnd() < 0.18 ? 5 : 0.3);
    }
  };
  street(-22, -70, 120, 8, 13, 3);
  street(-42, -96, 150, 11, 17, 3);
  street(-66, -120, 175, 12, 22, 3);
  street(-104, -150, 215, 14, 28, 4);
  // The towers stand where no caption covers them.
  for (let k = 0; k < (small ? 60 : 110); k++) {
    const x = -200 + rnd() * 520;
    const mid = Math.exp(-(((x - 58) / 34) ** 2)) + 0.7 * Math.exp(-(((x - 196) / 40) ** 2));
    const h = 20 + rnd() * 16 + mid * (20 + rnd() * 56);
    const w = 4 * (3 + Math.floor(rnd() * 3));
    const z = -165 - rnd() * 80;
    const kind = rnd() < 0.6 ? 2 : 4;
    lot(x, z, w, 3 * Math.round(h / 3), w, kind);
    if (h > 46) lot(x, z, w - 8 > 4 ? w - 8 : 4, 3 * Math.round((h * 1.2) / 3), w - 8 > 4 ? w - 8 : 4, kind);
  }
  lots.forEach((list, kind) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(box, farMaterial(bays[kind]), list.length);
    const M = new THREE.Matrix4();
    const c = new THREE.Color();
    list.forEach(([x, z, w, h, d], i) => {
      m.setMatrixAt(i, M.makeScale(w, h, d).setPosition(x, STREET, z));
      m.setColorAt(i, c.setHSL(0.07, 0.12 * rnd(), 0.62 + rnd() * 0.3));
    });
    m.frustumCulled = false;
    far.add(m);
  });
  // water tanks on the low roofs behind
  const spots = [[-14, -20, -5], [8, -40, 2], [21, -21, -4.4], [43, -41, 3], [68, -40, 1], [-33, -41, 0]];
  tower.forEach(([g, mat]) => {
    const m = new THREE.InstancedMesh(g, mat, spots.length);
    spots.forEach(([x, z, y], i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
    m.frustumCulled = false;
    far.add(m);
  });

  return { assembly: a, parts, far };
}

/* ---------- helpers ---------- */
const mesh = (g, m) => new THREE.Mesh(g, m);
const group = list => { const g = new THREE.Group(); g.add(...list); return g; };
const part = (geo, mat, x, y, z, up, from, to) => ({ obj: mesh(geo, mat), home: [x, y, z], off: [0, up, 0], from, to, scale: 1 });

// Gives a box texture coordinates in metres. v0 picks the band of the texture to use.
function tile(g, size = 2, v0 = 0.7) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const side = Math.abs(n.getX(i)) > 0.5;
    const top = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / size, v0 + ((top ? p.getZ(i) : p.getY(i)) / size) * 0.12);
  }
  return g;
}

// A wooden tank on steel legs, planked with the timber strip of the kit's trim texture.
function waterTower(kit) {
  const wood = [];
  const steel = [];
  const n = 26;
  const R = 1.25;
  const plank = (len, u0) => {
    const g = new THREE.BoxGeometry((2 * Math.PI * R) / n - 0.012, len, 0.09);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, u0 + p.getY(i) / 2.2, 0.52 + (p.getX(i) / 0.3) * 0.075);
    return g;
  };
  for (let i = 0; i < n; i++) {
    const g = plank(2.5, i * 0.37);
    g.translate(0, 0, R);
    g.rotateY((i / n) * Math.PI * 2);
    g.translate(0, 3.45, 0);
    wood.push(g);
  }
  const cone = new THREE.ConeGeometry(R + 0.18, 1.0, n, 1);
  cone.translate(0, 5.2, 0);
  const cuv = cone.attributes.uv;
  for (let i = 0; i < cuv.count; i++) cuv.setXY(i, cuv.getX(i) * 6, 0.12 + cuv.getY(i) * 0.12);
  steel.push(cone);
  for (const y of [2.5, 3.1, 3.7, 4.35]) { const h = new THREE.CylinderGeometry(R + 0.07, R + 0.07, 0.06, 40, 1, true); h.translate(0, y, 0); steel.push(h); }
  const floor = new THREE.CylinderGeometry(R + 0.12, R + 0.12, 0.16, 32);
  floor.translate(0, 2.14, 0);
  steel.push(floor);
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) { const g = new THREE.BoxGeometry(0.12, 2.1, 0.12); g.translate(x, 1.05, z); steel.push(g); }
  for (const z of [-0.8, 0.8]) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.05, 2.55, 0.05); g.rotateZ(s * 0.69); g.translate(0, 1.05, z); steel.push(g); }
  for (const g of steel.slice(1)) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.4, 0.1 + uv.getY(i) * 0.1); }
  const join = list => mergeGeometries(list.map(g => g.toNonIndexed()));
  return [[join(wood), kit.mats.trim], [join(steel), kit.mats.metal]];
}

function farMaterial(bay) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uBay: { value: bay.map }, uMask: { value: bay.mask }, uNight: night });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBay; varying float vWall; varying float vHouse;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 lp = (position + vec3(.5, 0., .5)) * size;
        vBay = vec2((abs(normal.x) > .5 ? lp.z : lp.x) / 4., lp.y / 3.);
        vWall = 1. - abs(normal.y);
        vHouse = instanceMatrix[3].x * .37 + instanceMatrix[3].z + (abs(normal.x) > .5 ? 9. : 0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vBay; varying float vWall; varying float vHouse; uniform sampler2D uBay, uMask; uniform float uNight;
        float hashBay(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + floor(vHouse) * 1.7) * 43758.5); }`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(vec3(.42), texture2D(uBay, vBay).rgb * 1.15, vWall);')
      .replace('#include <emissivemap_fragment>', `float room = hashBay(floor(vBay));
        totalEmissiveRadiance += vWall * texture2D(uMask, vBay).r * smoothstep(room * 2.6, room * 2.6 + .1, uNight) * mix(vec3(1., .42, .1), vec3(1., .66, .3), fract(room * 7.)) * (.75 + .7 * fract(room * 13.));`);
  };
  return m;
}
