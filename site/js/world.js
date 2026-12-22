import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LEVEL, GAPS, STREET } from './game.js';
import { seg, ease, outCubic, night } from './kit.js';
import { buildCity, DEPTH } from './city.js';
import { Runner } from './runner.js';

export { seg, ease };
export const PAPER = 0xf4f4f2;
export const ORANGE = 0xff4f08;
const { clamp, lerp } = THREE.MathUtils;
const outBack = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

// Metre grid measured in world space, so boxes can stretch without smearing it.
export function gridMaterial(color, line, strength = 1, more = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...more });
  const u = { uGrid: { value: strength }, uLine: { value: new THREE.Color(line) } };
  m.userData.grid = u.uGrid;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; varying vec3 vWN; uniform float uGrid; uniform vec3 uLine;
        float gridLine(vec2 g, float w){ vec2 f = fwidth(g); vec2 d = abs(fract(g - .5) - .5) / f; return (1. - smoothstep(w - .5, w + .5, min(d.x, d.y))) * (1. - smoothstep(.2, .7, max(f.x, f.y))); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(normalize(vWN));
        vec2 gp = an.y > .5 ? vW.xz : an.x > .5 ? vW.zy : vW.xy;
        float gl = max(gridLine(gp, .7) * .55, gridLine(gp / 5., 1.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, uLine, gl * uGrid);`);
  };
  return m;
}

export function buildWorld(scene, renderer, { small }) {
  const world = { anchors: {}, runner: null };
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  };

  /* ---------- sky ---------- */
  const sky = {
    uTop: { value: new THREE.Color(PAPER) }, uMid: { value: new THREE.Color(PAPER) }, uLow: { value: new THREE.Color(PAPER) },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0xffffff) }, uGlow: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: sky,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uLow, uSun, uSunCol; uniform float uGlow, uTime, uCloud;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*n(p); p = p * 2.1 + 3.7; a *= .5; } return s; }
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(uLow, uMid, smoothstep(-.01, .16, y)); c = mix(c, uTop, smoothstep(.1, .55, y));
          vec2 q = vec2(atan(d.x, -d.z) * 4., y * 19.);
          float cl = smoothstep(.48, .86, fbm(q + vec2(uTime * .01, 0.))) * smoothstep(.04, .12, y) * (1. - smoothstep(.2, .5, y));
          c = mix(c, mix(vec3(1.), uSunCol, .4 * uGlow), cl * uCloud * .7);
          float s = max(dot(d, normalize(uSun)), 0.);
          c += uSunCol * uGlow * (pow(s, 260.) * .3 + pow(s, 40.) * .2 + pow(s, 7.) * .16);
          c = mix(c, vec3(1., .97, .86), smoothstep(.99885, .99915, s) * uGlow);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
  dome.renderOrder = -10;
  scene.add(dome);
  world.dome = dome;

  /* ---------- floor: paper with a grid, later the ground between the streets ---------- */
  const ground = {
    uPaper: { value: new THREE.Color(PAPER) }, uGrid: { value: 0 }, uCity: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) },
    uLow: sky.uLow, uNear: { value: 40 }, uFar: { value: 300 },
  };
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.ShaderMaterial({
      uniforms: ground,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform vec3 uPaper, uLow, uLight; uniform float uGrid, uCity, uNear, uFar;
        float line(vec2 g, float w){ vec2 f = fwidth(g); vec2 d = abs(fract(g - .5) - .5) / f; return (1. - smoothstep(w - .5, w + .5, min(d.x, d.y))) * (1. - smoothstep(.2, .7, max(f.x, f.y))); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        void main(){
          vec3 paper = mix(uPaper, vec3(.62), max(line(vW.xz, .6) * .35, line(vW.xz / 5., .9) * .6) * uGrid);
          vec3 slab = vec3(.34, .335, .33) * (.94 + .1 * h(floor(vW.xz / 3.)));
          slab = mix(slab, vec3(.2), line(vW.xz / 3., .8) * .6);
          vec3 c = mix(paper, slab * uLight, uCity);
          c = mix(c, uLow, smoothstep(uNear, uFar, length(cameraPosition - vW)));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.2, color: 0x20242a }));
  shade.rotation.x = -Math.PI / 2;
  shade.receiveShadow = true;
  scene.add(shade);
  world.ground = ground;

  /* ---------- grey boxes ---------- */
  const unit = new THREE.BoxGeometry(1, 1, 1);
  unit.translate(0, 0.5, 0);
  const grey = gridMaterial(0xc6c6c4, 0xffffff);
  const core = new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 1 });
  const blocks = LEVEL.roofs.map(r => {
    const m = new THREE.Mesh(unit, grey);
    m.position.x = (r.x0 + r.x1) / 2;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return { m, r };
  });

  const L = LEVEL.lift;
  const V = LEVEL.vent;
  const usable = gridMaterial(ORANGE, 0xffffff, 0.8);
  const lift = new THREE.Group();
  const deck = new THREE.Mesh(new RoundedBoxGeometry(L.x1 - L.x0, 0.34, 3, 3, 0.05), usable);
  deck.position.y = -0.17;
  deck.castShadow = deck.receiveShadow = true;
  lift.add(deck);
  lift.position.x = (L.x0 + L.x1) / 2;
  scene.add(lift);

  const ventBox = new THREE.Mesh(unit, new THREE.MeshStandardMaterial({ color: ORANGE, transparent: true, opacity: 0.55, roughness: 0.6, depthWrite: false }));
  ventBox.position.set((V.x0 + V.x1) / 2, V.base, 0);
  scene.add(ventBox);
  const ventPad = box(V.x1 - V.x0, 0.12, 1.6, usable, (V.x0 + V.x1) / 2, V.base + 0.06, 0);
  scene.add(ventPad);

  /* ---------- the sign at the end ---------- */
  const signMat = gridMaterial(ORANGE, 0xffffff, 0.8, { emissive: 0xff3a00, emissiveIntensity: 0, roughness: 0.7 });
  const sign = new THREE.Group();
  const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
  const H = 3.1;
  const w = 0.62;
  const R = poly([[0, 0], [w, 0], [w, 1.05], [1.0, 1.05], [1.48, 0], [2.16, 0], [1.6, 1.22], [1.95, 1.55], [2.08, 1.95], [2.08, 2.3], [1.95, 2.72], [1.62, 3.0], [1.25, H], [0, H]]);
  R.holes.push(poly([[w, 1.62], [w, 2.53], [1.2, 2.53], [1.42, 2.38], [1.48, 2.08], [1.42, 1.78], [1.2, 1.62]]));
  const letters = [
    [[poly([[0, 0], [1.85, 0], [1.85, 0.57], [w, 0.57], [w, 1.3], [1.6, 1.3], [1.6, 1.85], [w, 1.85], [w, 2.53], [1.85, 2.53], [1.85, H], [0, H]])], 1.85],
    [[poly([[0, 0], [w, 0], [w, 2.0], [1.32, 0.75], [2.02, 2.0], [2.02, 0], [2.64, 0], [2.64, H], [2.05, H], [1.32, 1.8], [0.59, H], [0, H]])], 2.64],
    [[poly([[0, 0], [w, 0], [w, 2.25], [0, 2.25]]), poly([[0, 2.52], [w, 2.52], [w, H], [0, H]])], w],
    [[R], 2.16],
  ];
  const gap = 0.42;
  const wide = letters.reduce((n, [, lw]) => n + lw + gap, -gap);
  let at = -wide / 2;
  for (const [shapes, lw] of letters) {
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 0.34, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
    const m = new THREE.Mesh(g, signMat);
    m.position.x = at;
    m.castShadow = m.receiveShadow = true;
    sign.add(m);
    at += lw + gap;
  }
  const signY = LEVEL.roofs[4].top + 1.7;
  sign.position.set(58.6, signY, -2.1);
  scene.add(sign);
  const frame = new THREE.Group(); // steel behind the letters
  scene.add(frame);
  const signGlow = new THREE.Mesh(new THREE.PlaneGeometry(26, 17), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; uniform float uA; void main(){ vec2 p = max(abs(vU) - vec2(.3, .06), 0.); float d = 1. - smoothstep(0., .72, length(p)); gl_FragColor = vec4(1., .34, .08, d * d * uA); }',
  }));
  signGlow.position.set(58.6, signY + H / 2, -2.4);
  scene.add(signGlow);
  const signLight = new THREE.PointLight(0xff6a2a, 0, 24, 1.5);
  signLight.position.set(58.2, signY - 0.5, 1.4);
  scene.add(signLight);

  /* ---------- basketballs ---------- */
  const skin = document.createElement('canvas');
  skin.width = 512; skin.height = 256;
  const c2 = skin.getContext('2d');
  c2.fillStyle = '#ff5a14'; c2.fillRect(0, 0, 512, 256);
  c2.strokeStyle = '#1d1511'; c2.lineWidth = 7;
  c2.beginPath(); c2.moveTo(0, 128); c2.lineTo(512, 128);
  for (const x of [0, 256, 512]) { c2.moveTo(x, 0); c2.lineTo(x, 256); }
  c2.stroke();
  for (const x of [128, 384]) { c2.beginPath(); c2.ellipse(x, 128, 62, 88, 0, 0, Math.PI * 2); c2.stroke(); }
  const skinTex = new THREE.CanvasTexture(skin);
  skinTex.colorSpace = THREE.SRGBColorSpace;
  skinTex.anisotropy = 4;
  const ballMats = [new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.75, emissive: 0xff4a08, emissiveIntensity: 0.12 })];
  const ballGeo = new THREE.SphereGeometry(0.3, 32, 22);
  const balls = LEVEL.balls.map(([x, y]) => {
    const m = new THREE.Mesh(ballGeo, ballMats[0]);
    m.position.set(x, y, 0);
    m.castShadow = true;
    scene.add(m);
    return { m, pop: 1 };
  });

  /* ---------- measurements ---------- */
  const ink = new THREE.MeshBasicMaterial({ color: 0x17181a, transparent: true });
  const rulers = new THREE.Group();
  const bar = (x, y, bw, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, h, 0.05), ink); m.position.set(x, y, DEPTH / 2 + 0.05); rulers.add(m); };
  GAPS.slice(0, 3).forEach((g, i) => {
    const y = Math.min(g.y, g.y + g.dy) - 0.9;
    bar((g.from + g.to) / 2, y, g.width, 0.06);
    bar(g.from + 0.03, y, 0.06, 0.6);
    bar(g.to - 0.03, y, 0.06, 0.6);
    world.anchors['gap' + i] = new THREE.Vector3((g.from + g.to) / 2, y - 0.25, DEPTH / 2);
  });
  scene.add(rulers);

  /* ---------- steam ---------- */
  const N = 34;
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.4, depthWrite: false, emissive: 0xffffff, emissiveIntensity: 0.12 }), N);
  puffs.frustumCulled = false;
  scene.add(puffs);

  /* ---------- the recorded path ---------- */
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0x17181a }), 400);
  dots.frustumCulled = false;
  dots.count = 0;
  scene.add(dots);
  world.setPath = pts => {
    const M = new THREE.Matrix4();
    pts.slice(0, 400).forEach((p, i) => { M.makeTranslation(p[0], p[1], 0); dots.setMatrixAt(i, M); });
    dots.instanceMatrix.needsUpdate = true;
    world.dotTotal = Math.min(pts.length, 400);
  };
  world.dots = dots;

  /* ---------- dust and sparks ---------- */
  const bits = Array.from({ length: 90 }, () => ({ life: 0 }));
  const bitMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), bits.length);
  bitMesh.frustumCulled = false;
  bits.forEach((_, i) => bitMesh.setColorAt(i, new THREE.Color(0xffffff)));
  scene.add(bitMesh);
  let nextBit = 0;
  world.burst = (x, y, n, color, power = 3, up = 2) => {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      Object.assign(bits[nextBit], { life: 1, rate: 1.4 + Math.random(), x, y, z: (Math.random() - 0.5) * 0.6, vx: Math.cos(a) * power * Math.random(), vy: up * Math.random() + Math.abs(Math.sin(a)) * power * 0.4, vz: Math.sin(a) * power * 0.4 * Math.random(), s: 0.05 + Math.random() * 0.09 });
      bitMesh.setColorAt(nextBit, c);
      nextBit = (nextBit + 1) % bits.length;
    }
    bitMesh.instanceColor.needsUpdate = true;
  };

  /* ---------- the player before it is a person ---------- */
  const cube = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 5, 0.045), new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.92 }));
  cube.castShadow = cube.receiveShadow = true;
  cube.position.y = 0.5;
  const cubeRig = new THREE.Group();
  cubeRig.add(cube);
  scene.add(cubeRig);
  Object.assign(world, { cubeRig, cube });

  /* ---------- light ---------- */
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d8d4, 1.7);
  const fill = new THREE.DirectionalLight(0xffc4b0, 0);
  fill.position.set(30, 14, 60);
  scene.add(sun, sun.target, hemi, fill);
  scene.fog = new THREE.Fog(PAPER, 40, 300);

  const C = c => new THREE.Color(c);
  const looks = {
    paper: { top: C(PAPER), mid: C(PAPER), low: C(PAPER), sun: C(0xffffff), hemi: C(0xffffff), ground: C(0xd8d8d4), si: 2.9, hi: 2.5, fi: 0, dir: [-0.45, 1.1, 0.75] },
    day: { top: C(0x6fb1dc), mid: C(0xb9d9ea), low: C(0xe9eff0), sun: C(0xfff1da), hemi: C(0xd9ebff), ground: C(0xa39d94), si: 4.2, hi: 1.7, fi: 0, dir: [-0.6, 1.0, 0.8] },
dusk: { top: C(0x5f86bd), mid: C(0xf0a988), low: C(0xffd3a0), sun: C(0xff8a3a), hemi: C(0xb3b4d6), ground: C(0x86666a), si: 5, hi: 1.8, fi: 1.1, dir: [-0.85, 0.27, -0.3] },
  };
  const dir = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpC = new THREE.Color();
  let steam = 0;
  let glow = 1;
  let city = null;
  let envs = null;
  let mirrors = []; // materials that reflect the sky

  // a and g move from the paper look to day to dusk
  const paint = (a, g) => {
    const { paper: P, day: D, dusk: K } = looks;
    const blend = (out, key) => out.copy(P[key]).lerp(D[key], a).lerp(K[key], g);
    const num = key => lerp(lerp(P[key], D[key], a), K[key], g);
    blend(sky.uTop.value, 'top'); blend(sky.uMid.value, 'mid'); blend(sky.uLow.value, 'low'); blend(sky.uSunCol.value, 'sun');
    sky.uGlow.value = g;
    sky.uCloud.value = a;
    scene.fog.color.copy(sky.uLow.value);
    dir.set(...[0, 1, 2].map(i => lerp(lerp(P.dir[i], D.dir[i], a), K.dir[i], g))).normalize();
    sky.uSun.value.copy(dir);
    sky.uSun.value.y *= lerp(1, 0.36, g); // drawn lower than it shines, so roofs still catch it
    sun.color.copy(sky.uSunCol.value);
    sun.intensity = num('si');
    blend(hemi.color, 'hemi');
    blend(hemi.groundColor, 'ground');
    hemi.intensity = num('hi');
    fill.intensity = num('fi');
  };

  // Called once the kit has arrived.
  world.dress = kit => {
    city = buildCity(scene, renderer, kit, { small });
    const steel = kit.mats.metal;
    const top = LEVEL.roofs[4].top;
    for (const x of [-wide / 2 + 0.3, -1.3, 1.3, wide / 2 - 0.3]) { frame.add(box(0.16, H + 1.9, 0.16, steel, 58.6 + x, top + (H + 1.9) / 2, -2.5)); frame.add(Object.assign(box(0.1, 2.6, 0.1, steel, 58.6 + x, top + 1.05, -2.95), { name: 'brace' })); }
    for (const y of [1.45, 1.7 + H / 2, 1.7 + H + 0.1]) frame.add(box(wide + 0.8, 0.12, 0.12, steel, 58.6, top + y, -2.4));
    frame.children.filter(o => o.name).forEach(o => { o.rotation.x = 0.42; });
    lift.add(Object.assign(box(L.x1 - L.x0 - 0.3, 0.16, 0.16, steel, 0, -0.44, 1.2), { visible: false }), Object.assign(box(L.x1 - L.x0 - 0.3, 0.16, 0.16, steel, 0, -0.44, -1.2), { visible: false }));
    world.runner = new Runner(kit.runner);
    scene.add(world.runner.group);

    // reflections of the day sky and the evening sky for glass and metal
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new THREE.Scene();
    const copy = new THREE.Mesh(dome.geometry, dome.material);
    room.add(copy);
    envs = [[1, 0], [1, 1]].map(([a, g]) => { paint(a, g); return pm.fromScene(room, 0, 1, 2000).texture; });
    mirrors = [kit.mats.glass, kit.mats.metal];
    for (const m of mirrors) { m.envMap = envs[0]; m.needsUpdate = true; }
    pm.dispose();
  };

  // s: dt, time, liftY, steam (on or off), build, rulers, fly (0..1 exploded view), art, light, balls, focus, span, won
  world.update = s => {
    const { time, dt } = s;
    const fly = city ? s.fly : 0;

    // boxes rise out of the floor while the floor drops away
    const drop = ease(seg(s.build, 0, 0.42));
    const fy = lerp(0, STREET, drop);
    const inside = ease(seg(fly, 0.3, 0.46)); // the box shrinks a little and becomes the dark core of the building
    floor.position.y = fy - 0.17 * seg(fly, 0, 0.2);
    shade.position.y = floor.position.y + 0.012;
    ground.uGrid.value = seg(s.build, 0.05, 0.3) * (1 - s.art);
    blocks.forEach(({ m, r }, i) => {
      const e = i === 0 ? 1 : outBack(seg(s.build, 0.16 + i * 0.13, 0.42 + i * 0.13));
      const top = i === 0 ? 0 : lerp(fy, r.top, e);
      m.position.y = fy;
      m.scale.set(r.x1 - r.x0 - inside * 0.9, Math.max(0.001, top - fy - inside * 0.3), DEPTH - inside * 0.9);
      m.visible = top - fy > 0.01;
      m.material = fly > 0.9 ? core : grey;
    });
    const extra = outBack(seg(s.build, 0.74, 0.98));
    const vs = Math.max(0.001, extra);
    const dressed = fly > 0.86;
    lift.visible = ventPad.visible = sign.visible = extra > 0.01;
    lift.scale.setScalar(vs);
    lift.position.y = s.liftY;
    lift.children.forEach((o, i) => { if (i) o.visible = fly > 0.6; });
    ventPad.scale.set(vs, 1, vs);
    sign.scale.setScalar(vs);
    usable.userData.grid.value = signMat.userData.grid.value = 0.8 * (1 - seg(fly, 0.5, 0.8));
    frame.visible = fly > 0.5;
    frame.position.y = (1 - ease(seg(fly, 0.5, 0.86))) * 9;
    frame.scale.setScalar(Math.max(0.001, 1));
    steam += ((s.steam ? 1 : 0) - steam) * Math.min(1, dt * 12);
    ventBox.visible = extra > 0.5 && steam > 0.02 && !dressed;
    ventBox.scale.set(V.x1 - V.x0 - 0.1, V.height * steam + 0.001, 1.4);

    ink.opacity = s.rulers;
    rulers.visible = s.rulers > 0.01;

    // the city: every piece appears in the air, hangs there, then locks on
    if (city) {
      city.assembly.update(fly);
      for (const p of city.parts) {
        const show = outCubic(seg(fly, p.from, p.from + 0.16));
        const away = 1 - ease(seg(fly, p.to, p.to + 0.18)) + (1 - show) * 0.6;
        p.obj.visible = show > 0;
        p.obj.position.set(p.home[0] + p.off[0] * away, p.home[1] + p.off[1] * away, p.home[2] + p.off[2] * away);
        p.obj.scale.setScalar(Math.max(0.001, show * p.scale));
      }
      const up = ease(seg(fly, 0.3, 0.84));
      city.far.visible = up > 0;
      city.far.position.y = lerp(-70, 0, up);
    }

    // colour and light
    const a = s.art;
    const g = s.light;
    paint(a, g);
    sky.uTime.value = time;
    ground.uCity.value = a;
    ground.uLight.value.copy(hemi.color).multiplyScalar(0.55).add(tmpC.copy(sun.color).multiplyScalar(0.5));
    shade.material.opacity = lerp(0.2, 0.3, a);
    night.value = seg(g, 0.3, 1);
    for (const m of mirrors) {
      m.envMap = envs[g > 0.5 ? 1 : 0];
      m.envMapIntensity = a * lerp(0.35, 1, Math.min(1, Math.abs(g - 0.5) * 4));
    }
    glow += ((s.won ? 1.7 : 1) - glow) * Math.min(1, dt * 3);
    const t0 = seg(g, 0.5, 1);
    const on = t0 <= 0 ? 0 : t0 < 0.5 ? (Math.sin(t0 * 90) > 0 ? 0.75 : 0.12) : 1; // the sign flickers on
    signMat.color.set(ORANGE).lerp(tmpC.set(0x521300), on);
    signMat.emissiveIntensity = on * 0.85 * Math.min(glow, 1.25);
    signLight.intensity = on * 5 * Math.min(glow, 1.4);
    signGlow.visible = on > 0.01;
    signGlow.material.uniforms.uA.value = on * 0.42 * glow;

    // the shadow follows whatever the camera looks at
    const half = clamp(s.span, 8, 48);
    const cam = sun.shadow.camera;
    if (Math.abs(cam.right - half) > 0.3) {
      cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.near = 1; cam.far = 260;
      cam.updateProjectionMatrix();
    }
    sun.target.position.set(s.focus.x, 0, 0);
    sun.position.copy(dir).multiplyScalar(110).add(sun.target.position);

    // steam puffs replace the orange volume
    puffs.visible = dressed && steam > 0.02;
    if (puffs.visible) {
      for (let i = 0; i < N; i++) {
        const u = (time * 1.4 + i / N) % 1;
        const wob = Math.sin(i * 12.9 + time * 3) * 0.26 * (0.3 + u);
        tmpV.set((V.x0 + V.x1) / 2 + wob, V.base + 0.1 + u * V.height * steam, Math.cos(i * 7.7) * 0.34 * (0.3 + u));
        tmpS.setScalar((0.16 + u * 0.4) * steam * (1 - Math.max(0, u - 0.7) * 2.6));
        puffs.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS));
      }
      puffs.instanceMatrix.needsUpdate = true;
    }

    balls.forEach((b, i) => {
      b.pop += ((s.balls.has(i) ? 0 : 1) - b.pop) * Math.min(1, dt * 12);
      b.m.visible = extra > 0.01 && b.pop > 0.01;
      b.m.scale.setScalar(Math.max(0.001, b.pop * extra) * 1.15);
      b.m.position.y = LEVEL.balls[i][1] + Math.sin(time * 2.2 + i) * 0.1;
      b.m.rotation.set(0.35, time * 0.9 + i, 0.2);
      b.m.material = ballMats[dressed ? 1 : 0];
    });

    bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt * b.rate;
        b.vy -= 9 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      }
      tmpV.set(b.x || 0, b.y || -50, b.z || 0);
      tmpS.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 2) : 0.0001);
      bitMesh.setMatrixAt(i, tmpM.compose(tmpV, tmpQ, tmpS));
    });
    bitMesh.instanceMatrix.needsUpdate = true;
  };

  world.anchors.facade = new THREE.Vector3(24, -4, 10);
  world.anchors.cornice = new THREE.Vector3(3, 1.6, 10);
  world.anchors.roof = new THREE.Vector3(36, 8, 0);
  return world;
}
