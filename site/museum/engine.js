// Draws one piece in two steps. 1: facts about the object go into three images (normal, distance, material, part, light, shadow, blood, surface position).
// 2: the chosen style turns those facts into lines and colour. Only step 2 changes between styles, the object stays the same.
import * as THREE from 'three';
import { STYLES } from './styles.js';

const SUN = new THREE.Vector3(-0.55, 0.72, 0.62).normalize(), SHADOW = 2048, FOV = 22;

const SHAPE = `
out vec3 vN, vW, vY; out vec2 vUv; out float vZ;
uniform float uMat, uStyle, uTime, uPower, uMode, uHalo;
void main() {
  vec3 p = position, n = normal; vUv = uv; vY = position;
  if (uMat > 11.5 && uMat < 12.5 && uHalo < 0.5) { // the beam: its shape depends on the style, its width on the power
    float x = p.z * 40.0, r, wave = 0.0;
    if (uMode < 0.5) { if (uStyle < 0.5) r = 0.075 + 0.13 * smoothstep(0.0, 3.5, x) + 0.05 * smoothstep(0.3, 2.0, x) * (sin(x * 3.4 - uTime * 9.0) + 0.5 * sin(x * 7.3 - uTime * 15.0)); else r = 0.06 + 0.012 * x; } // burn: straight and hard
    else if (uMode < 1.5) { r = 0.05 + 0.1 * x; wave = 0.12 * sin(x * 2.4 - uTime * 9.0) * smoothstep(0.2, 3.0, x); } // enlarge: opens like a funnel
    else { r = 0.05 + 0.85 * smoothstep(0.35, 2.6, x) * exp(-x * 0.36); wave = 0.04 * sin(x * 5.0 + uTime * 12.0) * smoothstep(0.6, 2.0, x) * exp(-x * 0.3); } // shrink: swells, then squeezes shut
    if (uStyle > 0.5 && uStyle < 1.5) r = 0.0; else r += wave; // Ink paints its beam with a brush in step 2
    r *= uPower; p = vec3(p.xy * r, 0.9 + x); vUv.y = x;
  }
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * n; vec4 e = viewMatrix * w; vZ = -e.z; gl_Position = projectionMatrix * e;
}`;

const facts = (stain) => `
precision highp float;
layout(location = 0) out vec4 g0; layout(location = 1) out vec4 g1; layout(location = 2) out vec4 g2;
in vec3 vN, vW, vY; in vec2 vUv; in float vZ;
uniform float uMat, uLine, uFar, uHatch, uBlood, uFaded; uniform vec3 uSun, uLamp; uniform mat4 uShadowM; uniform sampler2D tShadow;
float h1(float n) { return fract(sin(n * 91.7) * 4375.5); }
${stain || 'float stain(vec3 q) { return 0.0; }'}
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); float lam = dot(N, uSun);
  vec4 s = uShadowM * vec4(vW + N * 0.035, 1.0); vec3 q = s.xyz / s.w * 0.5 + 0.5; float lit = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) lit += step(q.z - 0.0012, texture(tShadow, q.xy + vec2(x, y) * 1.3 / ${SHADOW}.0).r);
  lit /= 9.0;
  vec3 d = uLamp - vW; float u = length(d), glow = max(dot(N, d / u), 0.0) / (0.55 + u * u * 0.3);
  // hatching: lines across the surface, always equally dense on screen
  float f = vUv.y * 8.0, w = max(fwidth(f), 1e-5), k = exp2(-floor(log2(w * uHatch))), hatch = abs(fract(f * k) - 0.5) * 2.0;
  float blood = (abs(uMat - 4.0) < 0.5 || abs(uMat - 8.0) < 0.5) ? stain(vY) : 0.0;
  g0 = vec4(normalize((viewMatrix * vec4(N, 0.0)).xyz), vZ - uFar);
  g1 = vec4(uMat > 13.5 && uMat < 19.5 && !gl_FrontFacing ? 18.0 : uMat, uLine, lam, lit + 2.0 * uFaded + 4.0 * blood); // three facts in one number: shadow, faded or not, bloody or not
  g2 = vec4(vUv, hatch, glow);
}`;

const FULL = `out vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export function createEngine(canvas, build) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; // the styles write final screen colours
  renderer.getContext().getExtension('EXT_color_buffer_float'); renderer.getContext().getExtension('EXT_color_buffer_half_float');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 160), sun = new THREE.OrthographicCamera(-11, 11, 11, -11, 1, 60);
  sun.position.copy(SUN).multiplyScalar(28); sun.lookAt(0, 0, 0); sun.updateMatrixWorld(); sun.updateProjectionMatrix(); sun.layers.set(1);
  const shadowRT = new THREE.WebGLRenderTarget(SHADOW, SHADOW, { depthTexture: new THREE.DepthTexture(SHADOW, SHADOW, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });

  const shared = { uSun: { value: SUN }, uLamp: { value: new THREE.Vector3() }, uFar: { value: 30 }, uHatch: { value: 8 }, uStyle: { value: 0 }, uTime: { value: 0 }, uPower: { value: 1 }, uMode: { value: 0 }, uBlood: { value: 0 }, tShadow: { value: shadowRT.depthTexture }, uShadowM: { value: new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse) } };
  const fade = {}, holder = new THREE.Group(), waiting = []; // fade: part name -> 0 alive, 1 faded
  const piece = build((mat, line, name) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHAPE, side: THREE.DoubleSide, uniforms: { ...shared, uMat: { value: mat }, uLine: { value: line }, uHalo: { value: 0 }, uFaded: (fade[name] ||= { value: 0 }) } }); waiting.push(m); return m; });
  const code = facts(piece.stain); for (const m of waiting) m.fragmentShader = code;
  holder.add(piece.root); scene.add(holder);

  const info = new THREE.WebGLRenderTarget(4, 4, { count: 3, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const v2 = () => ({ value: new THREE.Vector2() }), colour = () => ({ value: new THREE.Vector3() }), one = (value) => ({ value });
  const last = { t0: one(info.textures[0]), t1: one(info.textures[1]), t2: one(info.textures[2]), uSize: v2(), uHeart: v2(), uBeamEnd: v2(), uPupil: v2(), uPen: one(1), uTime: one(0), uGlow: one(1), uUnit: one(100), uSide: one(1), uFront: one(1), uMode: shared.uMode, uOpen: one(1), uRay: one(1), uFlow: one(1), uCut: one(0), uR0: colour(), uR1: colour(), uR2: colour(), uR3: colour() };
  const looks = STYLES.map((s) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FULL, fragmentShader: s.shader, uniforms: last, depthTest: false, depthWrite: false }));
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), looks[0]), sheetScene = new THREE.Scene(), sheetCam = new THREE.Camera(); sheet.frustumCulled = false; sheetScene.add(sheet);

  // what the scene looks like right now. tint: which light colours, ray: is there a beam, flow: which way the time gate runs
  const D = { style: 0, mode: 0, tint: 0, apart: 0, turn: 0, tilt: 0.06, lean: 0, height: 11.6, middle: new THREE.Vector3(), time: 0, glow: 0, ray: 0, flow: 1, pupil: 1, blood: 0, selected: null, cut: 0, wipe: 0, next: 0, reach: 5, ...piece.state };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), dq = new THREE.Quaternion(); let W = 4, H = 4;
  const toScreen = (v) => { v.project(camera); return [(v.x * 0.5 + 0.5) * W, (v.y * 0.5 + 0.5) * H]; }, paint = (u, h) => u.value.set(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);

  // Building a style for the graphics card takes a second or two the first time. It happens in the background, and a style is only shown once it is done.
  const ready = STYLES.map(() => false); let factsReady = false;
  async function warm(first) {
    const lone = (m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(sheet.geometry, m)); return s; };
    renderer.setRenderTarget(shadowRT); const c = renderer.compileAsync(lone(shadowMat), sun); renderer.setRenderTarget(info); const f = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
    const s = renderer.compileAsync(lone(looks[first]), sheetCam); await Promise.all([c, f]); factsReady = true; await s; ready[first] = true;
    for (let i = 0; i < looks.length; i++) if (i !== first) { await renderer.compileAsync(lone(looks[i]), sheetCam); ready[i] = true; }
  }
  const can = (i) => factsReady && ready[i];

  function resize(w, h) { W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); info.setSize(w, h); camera.aspect = w / h; }

  function draw() {
    const style = STYLES[D.style], m = style.motion(D.time), sway = (1 - D.apart) * piece.sway; // every style has its own way of moving
    piece.takeApart(D.apart); for (const name in fade) fade[name].value = D.selected && name !== D.selected ? 1 : 0;
    holder.rotation.set(D.tilt, D.turn + m.turn * sway, 0); piece.root.rotation.z = D.lean + (piece.sway < 1 ? 0 : m.lean * sway); holder.position.y = piece.sway < 1 ? 0 : m.rise * sway; holder.updateMatrixWorld(true);
    piece.pose(D, m.time); holder.updateMatrixWorld(true);
    const far = D.height / 2 / Math.tan((FOV * Math.PI) / 360); camera.position.copy(D.middle).add(a.set(0, 0, far)); camera.lookAt(D.middle); camera.near = Math.max(0.5, far - 22); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); camera.layers.enableAll();
    piece.heart().getWorldPosition(a); b.copy(piece.aim).applyQuaternion(piece.root.getWorldQuaternion(dq));
    shared.uLamp.value.copy(a).addScaledVector(b, piece.lamp); shared.uFar.value = far; shared.uStyle.value = D.style; shared.uTime.value = m.time; shared.uPower.value = m.power * D.glow; shared.uMode.value = D.mode; shared.uBlood.value = D.blood; shared.uHatch.value = (H / 1000) * style.hatch;
    last.uFront.value = b.z > -0.05 ? 1 : 0; last.uSide.value = D.ray ? Math.max(0.08, Math.sqrt(1 - b.z * b.z)) : 1; last.uPupil.value.set(...toScreen(a.clone().addScaledVector(b, 0.98))); // does the beam come towards us, how much from the side, where is the pupil
    const heart = toScreen(a.clone()), end = toScreen(b.multiplyScalar(6).add(a)); last.uHeart.value.set(...heart); last.uBeamEnd.value.set(...end); last.uSize.value.set(W, H); last.uPen.value = (Math.min(H, W * 1.3) / 1000) * Math.min(1.35, Math.max(0.45, (11.6 / D.height) ** (D.height > 11.6 ? 1.15 : 0.75)));
    last.uTime.value = m.time; last.uGlow.value = D.apart < 0.02 ? D.glow : 0; last.uUnit.value = H / D.height; last.uOpen.value = D.pupil; last.uRay.value = D.ray; last.uFlow.value = D.flow; last.uCut.value = D.cut || 0;
    renderer.setRenderTarget(shadowRT); renderer.clear(); scene.overrideMaterial = shadowMat; renderer.render(scene, sun); scene.overrideMaterial = null;
    renderer.setRenderTarget(info); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const show = (i) => { STYLES[i].light[D.tint].forEach((r, j) => paint(last[`uR${j}`], r)); sheet.material = looks[i]; renderer.render(sheetScene, sheetCam); }; show(D.style);
    if (D.wipe > 0 && D.next !== D.style) { renderer.setScissorTest(true); renderer.setScissor(0, 0, Math.round(W * D.wipe), H); show(D.next); renderer.setScissorTest(false); } // a new style slides in over the old one
  }
  // which part is at this point? x, y: 0 to 1 from the top left
  const pixel = new Uint16Array(4);
  function partAt(x, y) { renderer.readRenderTargetPixels(info, Math.floor(x * W), Math.floor((1 - y) * H), 1, 1, pixel, undefined, 1); const name = piece.owner[Math.round(THREE.DataUtils.fromHalfFloat(pixel[1]))]; return name && !piece.silent.includes(name) ? name : null; }
  function seen(n) { const all = new Uint16Array(W * H * 4), out = []; renderer.readRenderTargetPixels(info, 0, 0, W, H, all, undefined, 1); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, y = (j + 0.5) / n, k = (Math.floor((1 - y) * H) * W + Math.floor(x * W)) * 4, name = piece.owner[Math.round(THREE.DataUtils.fromHalfFloat(all[k + 1]))]; if (name && !piece.silent.includes(name)) out.push([name, x, y]); } return out; }
  function placeOf(name) { const q = piece.parts[name]; return { centre: piece.root.localToWorld(q.centre.clone().addScaledVector(q.away, q.e)), size: q.size }; }
  const spot = new THREE.Vector3(); function onScreen(name) { const q = piece.parts[name]; q.g.localToWorld(spot.copy(q.centre).sub(q.home)).project(camera); return [spot.x * 0.5 + 0.5, 0.5 - spot.y * 0.5]; } // where the middle of a part is right now, 0 to 1
  return { D, piece, draw, resize, partAt, placeOf, onScreen, seen, warm, can };
}
