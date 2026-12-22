// The weapons, the dummies and what they wear.
// Models: Fantasy Props MegaKit by Quaternius, CC0.
import * as THREE from 'three';
import { loadModel } from '../kit.js';
import { gridMaterial } from '../world.js';

const { clamp } = THREE.MathUtils;

export async function loadGear(renderer) {
  const loader = new THREE.TextureLoader();
  const tex = {};
  const [moves, things] = await Promise.all([loadModel('dummy/moves'), loadModel('dummy/things'),
    ...['Furniture', 'Metal', 'Cloth', 'Props'].flatMap(n => ['BaseColor', 'Normal', 'ORM'].map(async kind => {
      const t = await loader.loadAsync(`assets/dummy/${n}_${kind}.webp`);
      t.flipY = false;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      if (kind === 'BaseColor') t.colorSpace = THREE.SRGBColorSpace;
      renderer.initTexture(t);
      tex[`${n}_${kind}`] = t;
    }))]);
  const pbr = (n, more = {}) => new THREE.MeshStandardMaterial({
    map: tex[`${n}_BaseColor`], normalMap: tex[`${n}_Normal`], normalScale: new THREE.Vector2(1, -1),
    roughnessMap: tex[`${n}_ORM`], metalnessMap: tex[`${n}_ORM`], roughness: 1, metalness: 0.55, side: THREE.DoubleSide, ...more,
  });
  const mats = {
    MI_Trim_Furniture: pbr('Furniture', { color: 0xffe9d2 }), MI_Trim_Metal: pbr('Metal', { color: 0xb9bdc6 }), MI_Trim_Metal_Vertex: pbr('Metal', { color: 0xb9bdc6 }),
    MI_Trim_Cloth: pbr('Cloth', { color: 0xfff0d8 }), MI_Trim_Props: pbr('Props'), MI_Trim_Props_Vertex: pbr('Props', { vertexColors: true, color: 0xffffff }),
  };
  mats.steel = pbr('Props', { color: 0xe6ebf2 });
  mats.cloak = pbr('Cloth', { color: 0x4a69c4, metalness: 0 });
  const thing = {};
  for (const o of things.scene.children) {
    o.traverse(m => { if (m.isMesh) { m.material = mats[m.material.name]; m.castShadow = m.receiveShadow = true; } });
    thing[o.name] = o;
  }
  return { moves: moves.animations, thing, mats };
}

// A cloak, cut from the plain cloth strip of the texture and hung around the shoulders.
function cloak(mat) {
  const g = new THREE.PlaneGeometry(1, 1, 48, 16);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const v = 0.5 - p.getY(i);
    const a = Math.PI + u * 2.3;
    const hem = v ** 1.3;
    const r = 0.12 + 0.17 * v ** 0.42 + 0.06 * v + (Math.sin(a * 9 + 1.3) * 0.022 + Math.sin(a * 5) * 0.018) * hem;
    p.setXYZ(i, Math.sin(a) * r * (1.3 - 0.12 * v), 1.61 - 1.02 * v - 0.03 * Math.cos(a * 4) * v, Math.cos(a) * r);
    uv.setXY(i, 0.045 + (u + 1) * 0.075, 0.12 + v * 0.3);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// The same three dummies before the art: grey boxes, and dark ones for what they wear.
let plain;
let worn;
function blocks(kind) {
  plain ||= gridMaterial(0xd2d2d0, 0xffffff, 0.9);
  worn ||= gridMaterial(0x4a4d52, 0x8a8d92, 0.7);
  const g = new THREE.Group();
  const box = (w, h, d, x, y, z, m = plain) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
  box(0.62, 0.1, 0.62, 0, 0.05, 0);
  box(0.12, 0.95, 0.12, 0, 0.55, 0);
  box(0.4, 0.62, 0.36, 0, 1.31, 0);
  box(0.26, 0.26, 0.26, 0, 1.77, 0);
  if (kind === 'armored') { box(0.36, 0.2, 0.36, 0, 1.94, 0, worn); box(0.08, 0.66, 0.66, -0.26, 1.28, 0, worn); }
  if (kind === 'cloaked') { box(0.16, 1.02, 0.62, 0.17, 1.12, 0, worn); box(0.5, 0.1, 0.56, 0, 1.6, 0, worn); box(0.07, 0.38, 0.38, -0.25, 1.24, 0, worn); }
  return g;
}

const FOOT = 0.27; // the dummy tips over the edge of its stand

export class Dummy {
  constructor(kind, x, gear) {
    this.kind = kind;
    this.x = x;
    this.group = new THREE.Group();
    this.group.position.x = x;
    this.tip = new THREE.Group();
    this.group.add(this.tip);
    const body = new THREE.Group();
    body.rotation.y = -Math.PI / 2 + 0.12; // it looks at whoever hits it
    this.grey = blocks(kind);
    this.real = body;
    this.tip.add(this.grey, body);
    const add = (o, [px, py, pz], r = [0, 0, 0], s = 1) => { o.position.set(px, py, pz); o.rotation.set(...r); o.scale.setScalar(s); body.add(o); return o; };
    add(gear.thing.Dummy.clone(), [0, 0, 0]);
    if (kind === 'armored') {
      add(gear.thing.Bucket_Metal.clone(), [0, 1.965, 0], [Math.PI, 0.5, 0.07], 0.93);
      add(gear.thing.Shield_Wooden.clone(), [0, 1.26, 0.17], [-0.06, 0, 0], 0.98);
    }
    if (kind === 'cloaked') {
      body.add(cloak(gear.mats.cloak));
      add(gear.thing.Shield_Wooden.clone(), [0, 1.24, 0.19], [-0.06, 0, 0.3], 0.62);
    }
    this.group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    this.lean = 0;
    this.speed = 0;
    this.down = 0; // seconds until it stands up again
    this.share = 1; // of its health
    this.shown = 1; // what the bar shows while it catches up
  }

  // rise: how far it is out of the floor. art: 0 grey boxes, 1 the finished model.
  build(rise, art) {
    this.group.visible = rise > 0.001;
    this.grey.visible = art < 1;
    this.real.visible = art > 0;
    this.grey.scale.set(Math.max(0.001, 1 - art), Math.max(0.001, rise * (1 - art)), Math.max(0.001, 1 - art));
    this.real.scale.setScalar(Math.max(0.001, art * rise));
  }

  knock(power) { this.speed += power; }

  update(dt) {
    this.down = Math.max(0, this.down - dt);
    const goal = this.down > 0.25 ? 1.5 : 0;
    const [k, c] = this.down > 0.25 ? [34, 4] : [210, 9];
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.speed += ((goal - this.lean) * k - this.speed * c) * h;
      this.lean += this.speed * h;
      if (this.lean > 1.5) { this.lean = 1.5; this.speed *= -0.25; } // it hits the roof and bounces a little
    }
    const side = clamp(this.lean * 30, -1, 1) * FOOT;
    const cos = Math.cos(this.lean);
    const sin = Math.sin(this.lean);
    this.tip.rotation.z = -this.lean;
    this.tip.position.set(side * (1 - cos), side * sin, 0);
    this.shown += (this.share - this.shown) * Math.min(1, dt * (this.share > this.shown ? 6 : 10));
  }
}

// Straw that flies out of the sack, and sparks from the spell.
export class Bits {
  constructor() {
    this.list = Array.from({ length: 110 }, () => ({ life: 0 }));
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.15, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), this.list.length);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.list.forEach((_, i) => this.mesh.setColorAt(i, new THREE.Color(0xffffff)));
    this.next = 0;
  }

  throw(x, y, n, colors, power) {
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 2.6 + Math.PI * (Math.random() < 0.7 ? 0 : 1); // mostly away from the hit
      const up = Math.random();
      Object.assign(this.list[this.next], {
        life: 1, rate: 0.9 + Math.random() * 0.7, x: x + (Math.random() - 0.5) * 0.2, y: y + (Math.random() - 0.5) * 0.4, z: 0.1 + Math.random() * 0.2,
        vx: Math.cos(a) * power * (0.3 + Math.random()), vy: power * (0.2 + up * 0.9), vz: Math.sin(a) * power * 0.6 * Math.random() + 0.4,
        spin: (Math.random() - 0.5) * 22, turn: Math.random() * 6, s: 0.6 + Math.random() * 0.8,
      });
      this.mesh.setColorAt(this.next, c.set(colors[i % colors.length]));
      this.next = (this.next + 1) % this.list.length;
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.list.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt * b.rate;
        b.vy -= 12 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.y < 0.02) { b.y = 0.02; b.vx *= 0.6; b.vz *= 0.6; b.vy = 0; b.spin = 0; }
        b.turn += b.spin * dt;
      }
      E.set(b.turn, i, b.turn * 0.7);
      M.compose(P.set(b.x || 0, b.life > 0 ? b.y : -60, b.z || 0), R.setFromEuler(E), S.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 4) : 0.0001));
      this.mesh.setMatrixAt(i, M);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const E = new THREE.Euler();
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const R = new THREE.Quaternion();
const S = new THREE.Vector3();
