// Loads the free 3D packs and turns them into things the scene can place.
// Models: Downtown City MegaKit and Universal Animation Library by Quaternius, CC0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const { clamp } = THREE.MathUtils;
export const seg = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
export const ease = t => t * t * (3 - 2 * t);
export const outCubic = t => 1 - (1 - t) ** 3;
export const night = { value: 0 }; // 0 by day, 1 when every window that will light up is lit

const IMAGES = [
  'RedBrick_BaseColor', 'RedBrick_Normal', 'RedBrick_ORM', 'Trim_BaseColor', 'Trim_Normal', 'Trim_ORM',
  'MetalConcrete_BaseColor', 'MetalConcrete_Normal', 'MetalConcrete_ORM', 'Concrete_Asphalt_BaseColor', 'Concrete_Normal',
  'RoofSlate_BaseColor', 'RoofSlate_Normal', 'Ornaments_BaseColor', 'Ornaments_Normal', 'Street_Decals', 'lit_interior_1', 'lit_interior_2',
];

// The models are glTF binaries stored as text inside JSON: public artifact links serve JSON to every visitor, but not .glb.
export const loadModel = name => fetch(`assets/${name}.json`)
  .then(r => { if (!r.ok) throw new Error(`${name}.json ${r.status}`); return r.json(); })
  .then(j => new GLTFLoader().parseAsync(Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)).buffer, ''));

export async function loadKit(renderer, onProgress) {
  let done = 0;
  const total = IMAGES.length + 2;
  const count = p => p.then(v => { onProgress(++done / total); return v; });
  const model = name => count(loadModel(name));
  const loader = new THREE.TextureLoader();
  const tex = {};
  const image = async name => {
    const t = await count(loader.loadAsync(`assets/${name}.webp`));
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (!/_(Normal|ORM)$/.test(name)) t.colorSpace = THREE.SRGBColorSpace;
    tex[name] = t;
  };
  const [city, runner] = await Promise.all([model('city'), model('runner'), ...IMAGES.map(image)]);
  Object.values(tex).forEach(t => renderer.initTexture(t));

  const pbr = (name, tint, more = {}) => new THREE.MeshStandardMaterial({
    map: tex[`${name}_BaseColor`], normalMap: tex[`${name}_Normal`], normalScale: new THREE.Vector2(1, -1),
    roughnessMap: tex[`${name}_ORM`] || null, metalnessMap: tex[`${name}_ORM`] || null,
    color: new THREE.Color().setRGB(...tint), roughness: tex[`${name}_ORM`] ? 1 : 0.9, metalness: tex[`${name}_ORM`] ? 1 : 0, ...more,
  });
  const brick = pbr('RedBrick', [1.55, 1.42, 1.36]);
  const trim = pbr('Trim', [1.62, 1.62, 1.92]);
  const metal = pbr('MetalConcrete', [1.35, 1.35, 1.4]);
  const asphalt = pbr('Concrete_Asphalt', [2.1, 2.0, 1.95], { normalMap: tex.Concrete_Normal });
  const slate = pbr('RoofSlate', [1.3, 1.35, 1.5]);
  const ornament = pbr('Ornaments', [1.4, 1.4, 1.5]);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.34, depthWrite: false });
  const room = new THREE.MeshStandardMaterial({ map: tex.lit_interior_1, color: 0x8e979c, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex.lit_interior_1, emissiveIntensity: 1 });
  room.onBeforeCompile = s => {
    s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSeed;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vSeed = .35;
      #ifdef USE_INSTANCING
        vSeed = fract(sin(dot(floor(instanceMatrix[3].xyz * 2. + .5), vec3(12.99, 78.23, 37.72))) * 43758.5);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSeed; uniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= vec3(1.9, 1.05, .45) * smoothstep(vSeed * 1.25, vSeed * 1.25 + .08, uNight) * (.75 + vSeed);`);
  };
  const decal = new THREE.MeshStandardMaterial({ map: tex.Street_Decals, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.9 });
  const mats = {
    MI_RedBrick: brick, MI_RedBrick_Pale: brick, MI_Trim: trim, MI_Trim_Dark: metal, MI_Trim_Green: trim, MI_Trim_MetalConcrete: metal,
    MI_Asphalt: asphalt, MI_Roof_Slate: slate, MI_Ornaments: ornament, MI_Glass: glass, MI_FakeInterior: room, MI_StreetDecals: decal,
  };
  const pieces = new Map();
  for (const node of city.scene.children) {
    const parts = [];
    node.traverse(o => { if (o.isMesh) parts.push({ geometry: o.geometry, material: mats[o.material.name], glass: o.material.name === 'MI_Glass', decal: o.material.name === 'MI_StreetDecals' }); });
    pieces.set(node.name, parts);
  }
  return { pieces, runner, tex, mats: { brick, trim, metal, asphalt, slate, ornament, glass, room } };
}

// Hundreds of kit pieces, drawn with one call per piece type. Each one flies in on its own.
export class Assembly {
  constructor(kit) { this.kit = kit; this.sets = new Map(); this.last = -1; }

  // off: where the piece hangs in the exploded view. from: when it appears, to: when it locks on (both 0..1).
  put(name, x, y, z, { ry = 0, scale = [1, 1, 1], off = [0, 0, 0], from = 0, to = 0.5, tint } = {}) {
    if (!this.sets.has(name)) this.sets.set(name, []);
    this.sets.get(name).push({ x, y, z, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), scale, off, from, to, tint });
  }

  build(scene) {
    for (const [name, items] of this.sets) {
      const matrix = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 16), 16);
      matrix.setUsage(THREE.DynamicDrawUsage);
      const colors = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3), 3);
      const c = new THREE.Color();
      items.forEach((it, i) => { c.set(it.tint ?? 0xffffff); colors.setXYZ(i, c.r, c.g, c.b); });
      items.matrix = matrix;
      items.meshes = this.kit.pieces.get(name).map(p => {
        const m = new THREE.InstancedMesh(p.geometry, p.material, items.length);
        m.instanceMatrix = matrix;
        if (p.material === this.kit.mats.brick || p.material === this.kit.mats.trim) m.instanceColor = colors;
        m.castShadow = !p.glass && !p.decal;
        m.receiveShadow = !p.glass;
        m.renderOrder = p.glass ? 2 : p.decal ? 1 : 0;
        m.frustumCulled = false;
        scene.add(m);
        return m;
      });
    }
    this.update(0);
  }

  update(fly) {
    if (fly === this.last) return;
    this.last = fly;
    const M = new THREE.Matrix4();
    const P = new THREE.Vector3();
    const S = new THREE.Vector3();
    for (const items of this.sets.values()) {
      for (const m of items.meshes) m.visible = fly > 0;
      if (!fly) continue;
      items.forEach((it, i) => {
        const show = outCubic(seg(fly, it.from, it.from + 0.16));
        const away = 1 - ease(seg(fly, it.to, it.to + 0.18)) + (1 - show) * 0.6;
        P.set(it.x + it.off[0] * away, it.y + it.off[1] * away, it.z + it.off[2] * away);
        S.set(it.scale[0] * show + 1e-4, it.scale[1] * show + 1e-4, it.scale[2] * show + 1e-4);
        M.compose(P, it.q, S).toArray(items.matrix.array, i * 16);
      });
      items.matrix.needsUpdate = true;
    }
  }
}

// Photographs one 4 by 3 m stretch of wall, so far buildings can wear the same facades for almost nothing.
export function bakeBay(renderer, kit, layout) {
  const scene = new THREE.Scene();
  const mask = new THREE.Scene();
  const flat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const lit = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const dim = new THREE.MeshStandardMaterial({ color: 0x4f6070, roughness: 0.4 });
  for (const [name, x] of layout) for (const p of kit.pieces.get(name)) {
    if (p.glass) continue;
    const isRoom = p.material === kit.mats.room;
    const a = new THREE.Mesh(p.geometry, isRoom ? dim : p.material);
    const b = new THREE.Mesh(p.geometry, isRoom ? lit : flat);
    a.position.x = b.position.x = x;
    scene.add(a);
    mask.add(b);
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb0b0b0, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(-2, 4, 5);
  scene.add(sun);
  const cam = new THREE.OrthographicCamera(-2, 2, 3, 0, 0.1, 20);
  cam.position.z = 8;
  const shoot = (s, w, h, type) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { type, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
    renderer.setRenderTarget(rt);
    renderer.render(s, cam);
    renderer.setRenderTarget(null);
    return rt.texture;
  };
  return { map: shoot(scene, 512, 384, THREE.HalfFloatType), mask: shoot(mask, 128, 96, THREE.UnsignedByteType) };
}
