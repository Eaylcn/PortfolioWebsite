import * as THREE from 'three';
import { Game, DEFAULTS, LEVEL, GAPS, recordRun, reach, airTime, firstBlocked, steamBlocked, steamOn, liftHeight, steamPeriod } from './game.js';
import { buildWorld, seg, ease, ORANGE } from './world.js';
import { loadKit } from './kit.js';
import { Arc, Guides } from './guides.js';
import { GROUPS, PARAMS, PRESETS } from './tuning.js';
import { createYard } from './dummy/yard.js';

const stage = document.querySelector('#start');
const $ = s => stage.querySelector(s) || document.querySelector(s);
const $$ = s => [...stage.querySelectorAll(s)];
const { lerp, clamp, degToRad } = THREE.MathUtils;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
if (touch) $('.keys').textContent = 'Use the buttons on screen to run and jump';
const m1 = v => `${v.toFixed(1)} m`;

/* The page is one timeline, T, from 0 to 10. One unit is one --beat of scrolling. */
const END = 10;
const STEPS = [['Blocks', 0.7, 1.75], ['Jump', 2.7, 3.35], ['Risk', 4.7, 5.3], ['Art', 6.2, 6.95], ['Light', 8.3, 9.1], ['Play', 9.5, END]];

/* ---------- text that comes from the level itself ---------- */
$('#f-up').textContent = m1(DEFAULTS.jump);
$('#f-far').textContent = m1(reach(DEFAULTS));
$('#f-gap').textContent = m1(Math.max(...GAPS.map(g => g.width)));

const pin = $('.pin');
const tuning = { ...DEFAULTS };

/* ---------- renderer ---------- */
const small = innerWidth < 720;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.body.classList.add('flat'); // no 3D here: the captions read as a normal page
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1800);
const world = buildWorld(scene, renderer, { small });

const run = recordRun();
const landD = run.frames.findIndex(f => f.x > LEVEL.roofs[3].x0 + 0.4 && f.grounded);
world.setPath(run.frames.filter((f, i) => i % 3 === 0).map(f => [f.x, f.y + 0.9]));

/* ---------- the city arrives while the first screen is already up ---------- */
let ready = false;
let dressed = false;
loadKit(renderer, p => { $('#load').textContent = Math.round(p * 100); })
  .then(async kit => {
    world.dress(kit);
    dressed = true;
    if (live === level) step(0);
    await renderer.compileAsync(scene, camera);
    ready = true;
    $('.wait').hidden = true;
  })
  .catch(e => {
    console.error(e);
    $('.wait').textContent = 'The city could not be loaded, so the level stays in grey boxes. It still plays.';
    $('.wait').hidden = false;
  });
$('.wait').hidden = false;

/* ---------- camera ---------- */
// t: time, x/y: target, yaw/pitch in degrees, d: distance, f: how much the target follows the player,
// sx/sy: where the subject sits on screen, as a share of the view. The second set is for tall screens.
const KEYS = [
  { t: 0, x: 4.3, y: 1.5, yaw: 20, pitch: 10, d: 19.5, f: 0, sx: 0.235, sy: 0.05 },
  { t: 0.7, x: 3.4, y: 1, yaw: 24, pitch: 17, d: 20, f: 0, sx: 0.2, sy: 0.1 },
  { t: 1.75, x: 27, y: -5, yaw: 25, pitch: 22, d: 116, f: 0, sx: 0.03, sy: 0.12 },
  { t: 2.5, x: 28, y: -5, yaw: 13, pitch: 14, d: 108, f: 0, sx: 0.02, sy: 0.12 },
  { t: 3.0, x: 5, y: 1.4, yaw: 12, pitch: 8, d: 33, f: 1, sx: 0, sy: 0.14 },
  { t: 4.6, x: 2, y: 1, yaw: -10, pitch: 8, d: 33, f: 1, sx: 0.08, sy: 0.14 },
  { t: 5.4, x: 3, y: 1, yaw: -16, pitch: 9, d: 32, f: 1, sx: 0.06, sy: 0.14 },
  { t: 6.1, x: 0, y: 1.5, yaw: -24, pitch: 12, d: 38, f: 1, sx: 0.08, sy: 0.12 },
  { t: 6.9, x: 26, y: -4, yaw: -27, pitch: 13, d: 100, f: 0, sx: 0.04, sy: 0.12 },
  { t: 8.0, x: 27, y: -3, yaw: 14, pitch: 7, d: 88, f: 0, sx: 0, sy: 0.14 },
  { t: 8.8, x: 57, y: 6, yaw: 22, pitch: 4, d: 46, f: 0, sx: 0.17, sy: 0.12 },
  { t: 9.2, x: 57, y: 6, yaw: 20, pitch: 4, d: 46, f: 0, sx: 0.17, sy: 0.12 },
  { t: 9.6, x: 4.6, y: 2, yaw: 9, pitch: 5, d: 21, f: 0, sx: 0.06, sy: 0.15 },
  { t: 10, x: 4.6, y: 2, yaw: 5, pitch: 5, d: 21, f: 0, sx: 0.04, sy: 0.15 },
];
const TALL = {
  0: { x: 4.1, y: 1.4, d: 30, sx: 0, sy: 0.25 }, 0.7: { d: 30, sx: 0, sy: 0.2 },
  1.75: { x: 25, yaw: 62, pitch: 24, d: 118, sx: 0, sy: 0.1 }, 2.5: { x: 23, yaw: 56, pitch: 18, d: 112, sx: 0, sy: 0.1 },
  3: { x: 1.6, d: 36, sx: 0, sy: 0.13 }, 4.6: { x: 0.6, d: 38, sx: 0 }, 5.4: { x: 1, d: 38, sx: 0 }, 6.1: { x: 0, d: 44, sx: 0 },
  6.9: { x: 21, yaw: -54, pitch: 14, d: 104, sx: 0, sy: 0.17 }, 8: { x: 22, yaw: 52, pitch: 10, d: 94, sx: 0 },
  8.8: { x: 58, d: 64, sx: 0, sy: 0.12 }, 9.2: { x: 58, d: 64, sx: 0, sy: 0.12 }, 9.6: { x: 2.2, d: 34, sx: 0, sy: 0.15 }, 10: { x: 2.2, d: 34, sx: 0, sy: 0.15 },
};
const FIELDS = ['x', 'y', 'yaw', 'pitch', 'd', 'f', 'sx', 'sy'];
let tall = 0;
let live = null; // which of the two playable things is using the canvas
const both = [];
function shot(T) {
  let i = KEYS.findIndex(k => k.t > T);
  if (i < 0) i = KEYS.length - 1;
  i = Math.max(1, i);
  const u = ease(seg(T, KEYS[i - 1].t, KEYS[i].t));
  const out = {};
  for (const f of FIELDS) {
    const get = k => lerp(k[f], TALL[k.t]?.[f] ?? k[f], tall);
    out[f] = lerp(get(KEYS[i - 1]), get(KEYS[i]), u);
  }
  return out;
}

let W = 0;
let H = 0;
const screen = { W, H };
function resize() {
  const box = live?.pin || pin; // the canvas moves between the two pins
  if (box.clientWidth === W && box.clientHeight === H) return;
  W = screen.W = box.clientWidth;
  H = screen.H = box.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  tall = 1 - seg(W / H, 0.62, 1.35);
  for (const s of both) s.stale = true;
}
new ResizeObserver(resize).observe(pin);
resize();

/* ---------- labels pinned to the scene ---------- */
const labelBox = $('.labels');
const apex = run.frames.reduce((a, f) => (f.x < 13 && f.y > a.y ? f : a), run.frames[0]);
world.anchors.apex = new THREE.Vector3(apex.x, apex.y + 2.4, 0);
const labels = [
  ...GAPS.slice(0, 3).map((g, i) => ['gap' + i, m1(g.width), 1.95 + i * 0.1, i ? 3.6 + i * 0.45 : 3.6]),
  ['apex', `${m1(DEFAULTS.jump)} up`, 3.25, 3.75],
  ['facade', 'Facades', 6.65, 7.1], ['cornice', 'Cornices', 6.7, 7.2], ['roof', 'Roof', 6.75, 7.2],
].map(([key, text, from, to]) => {
  const el = document.createElement('span');
  el.textContent = text;
  labelBox.append(el);
  return { el, key, from, to };
});
const v3 = new THREE.Vector3();
const onScreen = () => { v3.project(camera); return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H]; };
function placeLabels(T) {
  for (const l of labels) {
    const a = mode === 'play' ? 0 : seg(T, l.from, l.from + 0.12) * (1 - seg(T, l.to, l.to + 0.12));
    l.el.style.opacity = a;
    if (!a) continue;
    v3.copy(world.anchors[l.key]);
    const [x, y] = onScreen();
    const half = l.el.offsetWidth / 2 + 8;
    l.el.style.transform = `translate(${clamp(x, half, W - half)}px, ${y}px) translate(-50%, -50%)`;
  }
}

// Loose labels for the first screen and for the tuning drawings.
const tagBox = $('.tags');
const tagPool = [];
let tags = [];
const SIDE = { up: '-50%, -100%', down: '-50%, 0', left: '-100%, -50%', right: '0, -50%' };
const tag = (text, x, y, side, a = 1) => tags.push({ text, x, y, side, a });
function placeTags() {
  tags.forEach((t, i) => {
    const el = tagPool[i] || (tagPool[i] = tagBox.appendChild(document.createElement('span')));
    if (el.textContent !== t.text) el.textContent = t.text;
    v3.set(t.x, t.y, 0);
    const [x, y] = onScreen();
    const w = el.offsetWidth;
    const from = t.side === 'left' ? w : t.side === 'right' ? 0 : w / 2;
    const covered = mode === 'play' && !panel.hidden;
    const max = covered && W > 700 ? panel.offsetLeft - 10 : W - 8;
    const top = covered && W <= 700 ? panel.offsetTop + panel.offsetHeight + 8 + el.offsetHeight * (t.side === 'up' ? 1 : t.side === 'down' ? 0 : 0.5) : 0;
    el.style.opacity = t.a;
    el.style.transform = `translate(${clamp(x, 8 + from, Math.max(8 + from, max - w + from))}px, ${Math.max(y, top)}px) translate(${SIDE[t.side]})`;
  });
  tagPool.forEach((el, i) => { if (i >= tags.length) el.style.opacity = 0; });
  tags = [];
}

/* ---------- captions and steps ---------- */
const caps = $$('[data-from]').map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const stepBox = $('.steps');
stepBox.innerHTML = STEPS.map(([n], i) => `<button type="button" data-i="${i}"><i></i>${n}</button>`).join('');
const stepBars = $$('.steps i');
stepBox.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) goTo(STEPS[b.dataset.i][2]);
});
function paintText(T) {
  for (const c of caps) {
    const a = seg(T, c.from, c.from + 0.16) * (1 - seg(T, c.to - 0.16, c.to));
    c.el.style.opacity = a;
    c.el.style.transform = calm ? '' : `translateY(${(1 - seg(T, c.from, c.from + 0.2)) * 26 - seg(T, c.to - 0.2, c.to) * 26}px)`;
    c.el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
  }
  stepBars.forEach((b, i) => b.style.setProperty('--v', seg(T, STEPS[i][1], STEPS[i + 1]?.[1] ?? END)));
}

/* ---------- scrolling ---------- */
let target = 0;
let T = 0;
const travel = () => stage.offsetHeight - pin.offsetHeight;
const readScroll = () => { target = clamp((scrollY - stage.offsetTop) / travel(), 0, 1) * END; };
const goTo = t => scrollTo({ top: stage.offsetTop + (t / END) * travel(), behavior: 'instant' });
function onScroll() {
  readScroll();
  document.body.classList.toggle('scrolled', target > 0.6);
  const under = s => scrollY > s.offsetTop - 60 && scrollY < s.offsetTop + s.offsetHeight - 60;
  document.body.classList.toggle('past', !under(stage) && !under(yard.stage));
}
/* ---------- the fight further down shares the canvas and the roof ---------- */
const view = $('#view');
const yard = createYard({
  stage: document.querySelector('#training-dummy'), renderer, scene, camera, world, view, screen, calm, touch,
  hush() { // puts away what only the level uses
    guides.clear();
    heroArc.draw(DEFAULTS, 0, 0, 1, 0);
    world.cubeRig.visible = false;
    world.dots.count = 0;
  },
});
const level = { pin, step: dt => step(dt), stop: () => stop(), enter() { readScroll(); T = target; }, leave() {} };
both.push(level, yard);
live = level;
for (const s of both) { // a photo of each one stays behind while the canvas is in the other
  s.still = document.createElement('canvas');
  s.still.className = 'still';
  s.stale = true;
  s.pin.prepend(s.still);
}
function photo(s) {
  s.enter(); // no half-finished scrolling in the picture
  s.step(0);
  s.still.width = W;
  s.still.height = H;
  s.still.getContext('2d').drawImage(view, 0, 0, W, H);
  s.stale = false;
}
const seen = el => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)); };
function share(dt) {
  const size = both.map(s => seen(s.pin));
  const want = size[1] > size[0] ? yard : size[0] > size[1] ? level : live;
  const other = want === yard ? level : yard;
  const peek = Math.min(...size) > 0;
  if (dressed && (T > 4 || yard.stage.getBoundingClientRect().top < innerHeight * 3)) yard.load();
  if (want !== live) {
    live.stop();
    if (peek) photo(live);
    live.leave();
    want.pin.insertBefore(view, want.still.nextSibling);
    live = want;
    live.enter();
  } else if (peek && (other.stale || (other === yard && other.ready !== other.was))) { // it comes into view for the first time
    live.leave();
    photo(other);
    other.was = other.ready;
    other.leave();
    live.enter();
  }
  if (!size[both.indexOf(live)]) { live.stop(); return; }
  live.step(dt);
}

addEventListener('scroll', onScroll, { passive: true });
onScroll();
T = target;

/* ---------- playing ---------- */
let mode = 'watch';
const game = new Game(tuning);
const keys = { left: false, right: false, jump: false };
const taps = {}; // presses shorter than a frame still count for one frame
const hud = $('.hud');
const panel = $('.panel');
const pads = $('.pads');
const end = $('.end');
let panelOpen = innerWidth > 900;
let bare = false; // grey boxes instead of the city
let bareNow = 0;

function start() {
  goTo(END);
  readScroll();
  mode = 'play';
  game.reset();
  Object.assign(keys, { left: false, right: false, jump: false });
  document.body.classList.add('playing');
  hud.hidden = false;
  pads.hidden = !touch;
  end.hidden = true;
  showPanel(panelOpen);
  document.activeElement?.blur();
}
function stop() {
  if (mode !== 'play') return;
  mode = 'watch';
  game.reset();
  setBare(false);
  document.body.classList.remove('playing');
  hud.hidden = pads.hidden = end.hidden = panel.hidden = true;
}
function showPanel(on) {
  panelOpen = on;
  panel.hidden = !on;
  $('#tune').setAttribute('aria-expanded', on);
}
function setBare(on) {
  bare = on;
  $('#peel').setAttribute('aria-pressed', on);
  $('#peel').textContent = on ? 'Finished art' : 'Grey boxes';
}
$('#play').onclick = start;
$('#jump').onclick = start;
$('#retry').onclick = () => { panelOpen = true; start(); };

/* The reasoning stays folded until somebody asks for it. */
const reasons = $('#decisions');
reasons.addEventListener('toggle', () => { $('#d-more').textContent = reasons.open ? 'Hide' : 'Show'; });
$('#d-close').onclick = () => { reasons.open = false; reasons.scrollIntoView({ block: 'center' }); };
for (const a of $$('a[href="#decisions"]')) a.addEventListener('click', () => { reasons.open = true; });
const fromHash = () => { if (location.hash === '#decisions') { reasons.open = true; reasons.scrollIntoView(); } };
addEventListener('hashchange', fromHash);
fromHash();
$('#again').onclick = $('#replay').onclick = start;
$('#stop').onclick = stop;
$('#tune').onclick = () => showPanel(panel.hidden);
$('#peel').onclick = () => { setBare(!bare); $('#peel').blur(); };

const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const on = document.activeElement;
  const k = KEYMAP[e.code];
  if (mode === 'watch' && k && target > 9.5 && target <= END && scrollY < stage.offsetTop + travel() + 40 && k !== 'jump' && on === document.body) start();
  if (mode !== 'play') return;
  if (e.code === 'Escape') return stop();
  if (on?.type === 'range' && e.code.startsWith('Arrow')) return;
  if (e.code === 'Space' && on?.matches?.('button, a')) return;
  if (e.code === 'KeyR') return start();
  if (k) { keys[k] = taps[k] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => Object.assign(keys, { left: false, right: false, jump: false }));
for (const b of $$('.pads button')) {
  const set = on => e => { e.preventDefault(); keys[b.dataset.key] = on; if (on) taps[b.dataset.key] = true; b.classList.toggle('down', on); if (on) b.setPointerCapture?.(e.pointerId); };
  b.addEventListener('pointerdown', set(true));
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(false));
  b.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- the ten numbers ---------- */
$('.presets').innerHTML = PRESETS.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('');
$('.tabs').innerHTML = GROUPS.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('');
$('.rows').innerHTML = GROUPS.map(([n, list]) => `<section><h3>${n}</h3>${list.map(p => `
  <div class="row" data-id="${p.id}"><label for="t-${p.id}">${p.name} <output id="o-${p.id}"></output></label>
  <div class="slide"><i style="--at:${(DEFAULTS[p.id] - p.min) / (p.max - p.min)}"></i><input type="range" id="t-${p.id}" min="${p.min}" max="${p.max}" step="${p.step}" aria-describedby="w-what"></div></div>`).join('')}</section>`).join('');
const rows = $$('.row');
let active = 'speed'; // the number the panel is explaining
let glow = 0; // seconds its drawing stays up
let hover = false;
let group = 0;

function explain(id, seconds = 2.6) {
  const p = PARAMS.find(q => q.id === id);
  glow = Math.max(glow, seconds);
  if (p && (active !== id || !$('#w-what').textContent)) {
    $('#w-what').textContent = p.what;
    $('#w-ask').textContent = `Why ${p.show(DEFAULTS[id])}?`;
    $('#w-why').textContent = p.why;
  }
  active = id;
  rows.forEach(r => r.classList.toggle('on', r.dataset.id === id));
}
function openGroup(i) {
  group = i;
  $$('.rows section').forEach((s, k) => s.classList.toggle('on', k === i));
  $$('.tabs button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
function readTuning() {
  for (const p of PARAMS) {
    $('#t-' + p.id).value = tuning[p.id];
    $('#o-' + p.id).textContent = p.show(tuning[p.id]);
  }
  const same = set => PARAMS.every(p => set[p.id] === tuning[p.id]);
  $$('.presets button').forEach((b, i) => b.setAttribute('aria-pressed', same(PRESETS[i][1])));
  rows.forEach(r => r.classList.toggle('changed', tuning[r.dataset.id] !== DEFAULTS[r.dataset.id]));
  $('#reset').disabled = same(DEFAULTS);
  const bad = firstBlocked(tuning);
  const hot = steamBlocked(tuning);
  const v = $('#verdict');
  v.classList.toggle('bad', Boolean(bad || hot));
  v.textContent = bad ? `You can’t reach ${bad.name} any more.` : hot ? 'You can’t get past the steam any more.' : `A full jump covers ${m1(reach(tuning))}. You can still reach every roof.`;
}
for (const r of rows) {
  const p = PARAMS.find(q => q.id === r.dataset.id);
  const el = r.querySelector('input');
  el.addEventListener('input', () => { tuning[p.id] = +el.value; explain(p.id, 3); readTuning(); });
  el.addEventListener('focus', () => explain(p.id));
  el.addEventListener('pointerup', () => el.blur());
  r.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !e.buttons) { hover = true; explain(p.id, 0.4); } });
  r.addEventListener('pointerleave', () => { hover = false; });
}
$('.presets').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  Object.assign(tuning, PRESETS[b.dataset.i][1]);
  explain(b.textContent === 'No help' ? 'coyote' : 'speed', 3.5);
  readTuning();
  b.blur();
});
$('#reset').onclick = () => {
  Object.assign(tuning, DEFAULTS);
  explain(active, 3);
  readTuning();
};
$('#w-ask').onclick = () => {
  const on = $('#w-why').hidden; // stays open or closed while you go through the numbers
  $('#w-why').hidden = !on;
  $('#w-ask').setAttribute('aria-expanded', on);
  $('#w-ask').blur();
};
$('.tabs').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) { openGroup(+b.dataset.i); explain(GROUPS[b.dataset.i][1][0].id, 3); b.blur(); }
});
panel.addEventListener('submit', e => e.preventDefault());
openGroup(0);
explain('speed', 0);
glow = 0;
readTuning();

const guides = new Guides(scene, tag);
const heroArc = new Arc(scene, 0x17181a, 0.05);
heroArc.dots.material.depthTest = heroArc.halo.material.depthTest = true; // the cube passes in front of it
let shown = 0; // how visible the current drawing is
let away = 0; // how far the camera has moved to something else
let shift = 0; // on narrow screens the camera moves over so the whole jump fits

/* ---------- loop ---------- */
const NONE = new Set();
const look = { x: 1, y: 0, lead: 0, zoom: 1 };
let shake = 0;
let carry = 0;
let last = performance.now();
let age = 0;
let born = 0;
let opened = performance.now();
let hudBalls = -1;

/* A visitor can send their numbers from the end card. It only fills in an email, nothing is stored. */
const MAIL = 'eaylcn@gmail.com';
let letter = '';
function writeLetter() {
  const changed = PARAMS.filter(p => tuning[p.id] !== DEFAULTS[p.id]);
  letter = [
    'Hi Emir,', '',
    changed.length ? 'I played your level with these numbers:' : 'I played your level with your numbers.',
    ...changed.map(p => `${p.name}: ${p.show(tuning[p.id])} (yours is ${p.show(DEFAULTS[p.id])})`),
    '', `My run: ${$('#result').textContent}`, '', 'What I think:', '',
  ].join('\r\n');
  $('#send').textContent = changed.length ? 'Send me your numbers' : 'Tell me what you think';
  $('#send').href = `mailto:${MAIL}?subject=${encodeURIComponent('Your rooftop level')}&body=${encodeURIComponent(letter)}`;
  $('.copy').hidden = true;
  $('#copy').textContent = 'copy the text';
}
$('#send').addEventListener('click', () => { $('.copy').hidden = false; });
$('#copy').onclick = async () => {
  try { await navigator.clipboard.writeText(letter); $('#copy').textContent = 'copied'; } catch { $('#copy').textContent = 'couldn’t copy'; }
};

function playEvents() {
  for (const e of game.events) {
    if (e === 'jump') world.burst(game.x, game.y + 0.05, 7, 0xffffff, 2.2, 0.6);
    else if (e === 'land') { world.burst(game.x, game.y + 0.05, 9, 0xffffff, 3, 0.5); shake = Math.max(shake, 0.05); }
    else if (e.startsWith('ball')) { const [x, y] = LEVEL.balls[+e.slice(4)]; world.burst(x, y, 16, ORANGE, 4, 3); }
    else if (e === 'steam') { world.burst(game.x, game.y + 0.9, 18, 0xffffff, 5, 4); shake = 0.25; }
    else if (e === 'fell') shake = 0.15;
    else if (e === 'goal') {
      world.burst(game.x, game.y + 1, 50, ORANGE, 7, 7);
      $('#result').textContent = `${game.clock.toFixed(1)} seconds, ${game.balls.size} of 5 balls${game.retries ? `, ${game.retries} ${game.retries === 1 ? 'retry' : 'retries'}` : ', no retries'}.`;
      writeLetter();
      end.hidden = false;
      panel.hidden = true; // it comes back with the next run
      $('#tune').setAttribute('aria-expanded', false);
    }
  }
  game.events.length = 0;
}

// First screen: the cube keeps doing one full jump there and back, with its numbers written next to it.
const HOP = airTime(DEFAULTS);
const HOP_REST = 0.75;
function heroHop(settle) {
  const far = reach(DEFAULTS);
  const from = LEVEL.spawn;
  const loop = (HOP + HOP_REST) * 2;
  const t = calm ? 0 : Math.max(0, age - 1.1) % loop;
  const back = t > loop / 2;
  const s = Math.min(back ? t - loop / 2 : t, HOP);
  const u = s / HOP;
  const y = u < 1 ? Math.max(0, DEFAULTS.jump * hop(s)) : 0;
  const rest = (back ? t - loop / 2 : t) - HOP;
  return { x: lerp(from + far * (back ? 1 - u : u), from, settle), y: y * (1 - settle), squash: rest > 0 && rest < 0.2 ? Math.sin((rest / 0.2) * Math.PI) * 0.16 : 0 };
}
const hop = s => {
  const v = Math.sqrt(2 * DEFAULTS.gravity * DEFAULTS.jump);
  const up = v / DEFAULTS.gravity;
  return (s < up ? v * s - 0.5 * DEFAULTS.gravity * s * s : DEFAULTS.jump - 0.5 * DEFAULTS.gravity * DEFAULTS.fall * (s - up) ** 2) / DEFAULTS.jump;
};

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  share(dt);
}

function step(dt) {
  age += dt;
  T = calm ? target : lerp(T, target, 1 - Math.exp(-dt * 7));
  if (Math.abs(T - target) < 0.0005) T = target;
  if (mode === 'play' && target < 9.45) stop();

  if (mode === 'play') {
    T = lerp(T, END, 1 - Math.exp(-dt * 5));
    carry += T > 9.7 ? dt : 0;
    if (carry >= 1 / 120) {
      const input = { left: keys.left || taps.left, right: keys.right || taps.right, jump: keys.jump || taps.jump };
      while (carry >= 1 / 120) { game.step(1 / 120, input); carry -= 1 / 120; }
      taps.left = taps.right = taps.jump = false;
    }
    playEvents();
    if (game.balls.size !== hudBalls) { hudBalls = game.balls.size; $('#s-balls').textContent = `${hudBalls} of 5 balls`; }
    $('#s-time').textContent = `${game.clock.toFixed(1)} s`;
    glow = Math.max(0, glow - dt);
  }

  /* the drawing for the number being changed */
  const drawing = mode === 'play' && !panel.hidden && (glow > 0 || hover || document.activeElement?.type === 'range');
  shown = clamp(shown + (drawing ? dt : -dt) * 6, 0, 1);
  let focus = null;
  if (shown > 0 && mode === 'play') focus = guides.draw(active, ease(shown), game, tuning);
  else guides.clear();

  /* who is on screen: the cube, then the runner */
  const runU = T < 4.72 ? seg(T, 2.95, 4.72) * landD : lerp(landD, run.frames.length - 1, seg(T, 4.72, 6.1));
  const f = run.frames[Math.round(runU)];
  born = Math.min(1, (performance.now() - opened) / 620); // real time, so slow frames never leave the first screen empty
  const { cubeRig, cube, runner } = world;
  const swap = runner ? ease(seg(T, 2.62, 2.8)) : 0;
  const settle = ease(seg(T, 0.3, 0.7));
  const hero = 1 - seg(T, 0.2, 0.42);
  cubeRig.visible = swap < 1;
  if (cubeRig.visible) {
    const drop = calm ? 1 : Math.min(1, born * 1.5);
    const h = T < 0.7 ? heroHop(settle) : { x: LEVEL.spawn, y: 0, squash: 0 };
    if (!runner && T > 2.9) Object.assign(h, mode === 'play' ? { x: game.x, y: game.y } : { x: f.x, y: f.y }); // the city has not arrived: play as the cube
    const q = h.squash;
    cubeRig.position.set(h.x, h.y + (1 - drop * drop) * 1.6, 0);
    cubeRig.scale.set((1 - swap) * (1 + q) + 0.001, (1 - swap) * (1 - q) + 0.001, (1 - swap) * (1 + q) + 0.001);
  }
  heroArc.draw(DEFAULTS, LEVEL.spawn, 0.44, 1, hero * born);
  if (hero > 0.01) {
    const far = reach(DEFAULTS);
    const top = LEVEL.spawn + DEFAULTS.speed * (Math.sqrt((2 * DEFAULTS.jump) / DEFAULTS.gravity));
    tag(`${m1(DEFAULTS.jump)} up`, top, DEFAULTS.jump + 1.35, 'up', hero * born);
    tag(`${m1(far)} across`, LEVEL.spawn + far / 2, -0.35, 'down', hero * born);
  }
  if (runner) {
    runner.group.visible = swap > 0 && !(mode === 'play' && game.out > 0);
    const p = mode === 'play' ? game : T < 7.4 ? f : { x: LEVEL.spawn, y: 0, vx: 0, vy: 0, grounded: true, air: 0, since: 9, stride: 0, dir: 1 };
    if (runner.group.visible) {
      runner.pose(p, age, mode === 'play' ? dt : 0, mode === 'play' ? 0 : seg(T, 7.4, 7.5));
      runner.group.scale.setScalar(Math.max(0.001, swap));
    }
  }
  world.dots.count = T > 2.9 && T < 6.6 ? Math.round((runU / (run.frames.length - 1)) * world.dotTotal * (1 - seg(T, 6.25, 6.55))) : 0;

  /* camera */
  const s = shot(T);
  const who = mode === 'play' ? game : f;
  if (mode === 'play') {
    const still = !keys.left && !keys.right && !keys.jump;
    const pull = 1 - Math.exp(-dt * 6);
    const wantLead = focus?.ahead !== undefined && still ? focus.ahead : (game.vx / tuning.speed) * tuning.ahead;
    look.lead = lerp(look.lead, wantLead, 1 - Math.exp(-dt * 2.4));
    look.x = lerp(look.x, who.x + look.lead, pull);
    look.y = lerp(look.y, Math.max(who.y, -2) * 0.75, 1 - Math.exp(-dt * 4));
    const distant = focus && focus.ahead === undefined && still && Math.abs(focus.x - who.x) > 5;
    away = lerp(away, distant ? 1 : 0, 1 - Math.exp(-dt * 4));
    const spot = distant ? focus : look.spot || look;
    if (distant) look.spot = { x: focus.x - 1.5, y: focus.y * 0.75 };
    else if (away < 0.01) look.spot = null;
    const arcs = shown > 0 && ['gravity', 'jump', 'fall', 'speed', 'buffer'].includes(active);
    shift = lerp(shift, arcs ? game.dir : 0, 1 - Math.exp(-dt * 4));
    look.zoom = lerp(look.zoom, arcs ? clamp(Math.max(reach(tuning) / lerp(8, 6.4, tall), tuning.jump / 4.4), 1, 1.9) : 1, 1 - Math.exp(-dt * 4));
    s.x = lerp(look.x, look.spot?.x ?? spot.x, away) + lerp(3.2, 0.8 + shift * 2.6, tall) + (look.zoom - 1) * lerp(5, 3.6, tall);
    s.y = lerp(look.y, look.spot?.y ?? spot.y, away) + 2.2;
    s.sx = panel.hidden || W <= 700 ? 0 : ((panel.offsetLeft - W) / W) * 0.38; // centre the view in what the panel leaves free
    s.sy = lerp(0.1, panel.hidden ? 0.06 : lerp(0.14, 0.24, Math.abs(shift)), tall); // clear of the panel above and the pads below
    s.d = lerp(25, 34, tall) * look.zoom;
    s.yaw = 4 - clamp(look.lead, -3, 3) * 1.1;
  } else {
    look.x = who.x; look.y = who.y; look.lead = 0; look.spot = null; away = 0; look.zoom = 1;
    s.x += who.x * s.f;
    s.y += who.y * 0.6 * s.f;
    if (T > 9.5) look.x = LEVEL.spawn, look.y = 0;
  }
  s.d *= lerp(1, clamp(1.7 / camera.aspect, 1, 1.35), 1 - tall);
  shake = Math.max(0, shake - dt * 1.2);
  const jx = calm ? 0 : Math.sin(age * 71) * shake;
  const jy = calm ? 0 : Math.cos(age * 83) * shake;
  const yaw = degToRad(s.yaw);
  const pitch = degToRad(s.pitch);
  camera.position.set(s.x + Math.sin(yaw) * Math.cos(pitch) * s.d + jx, s.y + Math.sin(pitch) * s.d + jy, Math.cos(yaw) * Math.cos(pitch) * s.d);
  camera.lookAt(s.x + jx, s.y + jy, 0);
  camera.setViewOffset(W, H, -s.sx * W, -s.sy * H, W, H);
  camera.updateMatrixWorld();
  world.dome.position.copy(camera.position);

  /* world */
  bareNow = clamp(bareNow + (bare ? dt : -dt) / (calm ? 0.01 : 1.5), 0, 1);
  const watching = mode !== 'play';
  const recorded = watching && T > 2.8 && T < 6.3;
  const art = ease(seg(T, 7.05, 7.85)) * (1 - ease(seg(bareNow, 0.25, 0.8)));
  scene.fog.near = world.ground.uNear.value = s.d + lerp(30, 8, art);
  scene.fog.far = s.d + 260;
  world.ground.uFar.value = s.d + 260;
  world.update({
    dt, time: age,
    liftY: recorded ? f.liftY : liftHeight(watching ? age / DEFAULTS.lift : game.liftU),
    steam: recorded ? f.steam : watching ? steamOn(age / steamPeriod(DEFAULTS), DEFAULTS) : steamOn(game.steamU, tuning),
    build: seg(T, 0.7, 2.45),
    rulers: seg(T, 1.9, 2.1) * (1 - seg(T, 4.5, 4.8)),
    fly: seg(T, 6.2, 8.2) * (1 - bareNow),
    art,
    light: ease(seg(T, 8.25, 9.2)) * (1 - ease(seg(bareNow, 0.25, 0.8))),
    balls: watching ? (recorded || T < 6.35 && T > 2.8 ? new Set(f.balls) : NONE) : game.balls,
    focus: { x: s.x }, span: s.d * 0.52, won: game.done,
  });
  const dusk = seg(T, 8.25, 9.2);
  pin.style.setProperty('--haze', `${Math.round(lerp(248, 255, dusk))} ${Math.round(lerp(248, 222, dusk))} ${Math.round(lerp(246, 188, dusk))}`);
  paintText(T);
  renderer.render(scene, camera);
  placeLabels(T);
  placeTags();
}

step(0.001);
document.body.classList.add('ready');
requestAnimationFrame(frame);

// Handy while designing: __stage.at(6.9) shows that moment of the timeline.
window.__yard = yard;
window.__stage = {
  at: (t, n = 1) => { goTo(t); readScroll(); T = target; opened = 0; for (let i = 0; i < n; i++) step(1 / 60); return { ...renderer.info.render }; },
  game, keys, start, step, tuning, explain, readTuning, setBare, get T() { return T; }, get ready() { return ready; },
};
