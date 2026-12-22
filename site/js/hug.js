// Hug a Thug! page: the street turn that follows the scroll, and the hug you can try.
import { filmstrip, clamp, calm } from './filmstrip.js';
import './clips.js';
const $ = id => document.getElementById(id);

// ---- The street turn ----
// The shot runs from 5.2 to 9.5 seconds of the recording, with twice as many frames while the camera is turning.
const SHOT = [[0, 5.2], [18 / 93, 6.4], [75 / 93, 8.3], [1, 9.5]];
const TURN = { from: 6.45, time: 1.6 };                       // turnDuration in the game
// Where the grannies are on the plan at each second, read off the recording.
const WALK = {
  cane: [[5.2, 118, 158], [6, 172, 150], [6.6, 194, 132], [8.05, 199, 104], [9.5, 203, 52]],
  chair: [[5.2, 72, 170], [6, 142, 168], [6.6, 182, 150], [8.05, 187, 128], [9.5, 189, 74]],
};
const between = (rows, x) => {
  const k = Math.max(1, rows.findIndex(r => r[0] >= x) < 0 ? rows.length - 1 : rows.findIndex(r => r[0] >= x));
  const [a, b] = [rows[k - 1], rows[k]], t = clamp((x - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, i) => v + (b[i + 1] - v) * t);
};
const turn = $('turn'), says = [...turn.querySelectorAll('.says > div')];
const strip = filmstrip($('strip'), 'assets/hug', { w: 94, t: 47 });
let at = 0;
// On phones the plan is narrow, so it only shows the corner.
const tall = matchMedia('(max-aspect-ratio: 4/5)');
const fit = () => $('map').setAttribute('viewBox', tall.matches ? '88 0 190 236' : '0 0 320 236');
tall.addEventListener('change', fit);
fit();

function plan(p) {
  const [s] = between(SHOT, p);
  const k = clamp((s - TURN.from) / TURN.time);
  const angle = k * k * (3 - 2 * k) * 90;                     // the same ease in and out as the game
  const cane = between(WALK.cane, s), chair = between(WALK.chair, s);
  const x = (cane[0] + chair[0]) / 2, y = (cane[1] + chair[1]) / 2;
  $('p-cane').setAttribute('transform', `translate(${cane})`);
  $('p-chair').setAttribute('transform', `translate(${chair})`);
  $('p-eye').setAttribute('transform', `translate(${x} ${y}) rotate(${-angle})`);
}

function tick() {
  document.body.classList.toggle('past', $('start').getBoundingClientRect().bottom < 50);
  const box = turn.getBoundingClientRect();
  if (box.bottom > 0 && box.top < innerHeight) {
    const goal = clamp(-box.top / (box.height - innerHeight));
    at += (goal - at) * (Math.abs(goal - at) > .3 ? 1 : .16);
    const p = clamp((at - .06) / .86);
    strip.draw(p);
    plan(p);
    const now = p < .24 ? 0 : p < .78 ? 1 : 2;
    says.forEach((d, i) => d.classList.toggle('on', i === now));
  }
  requestAnimationFrame(tick);
}
if (calm) { plan(1); document.body.classList.add('calm'); }
else new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); strip.start(); } }, { rootMargin: '150%' }).observe(turn);
tick();

// ---- Try a hug ----
// The values and the rules are the ones in the game's final build.
const THUGS = {
  regular: { name: 'The regular one', alone: 1, both: .5, needs: 1, press: 10, wait: 1, drop: 15 },
  thrower: { name: 'The bottle thrower', alone: 1, both: .5, needs: 1, press: 10, wait: 1, drop: 15 },
  tough: { name: 'The tough guy', alone: 0, both: 4, needs: 2, press: 5, wait: 0, drop: 30, shake: 1.5 },
};
const GRACE = .4;                                             // let go for longer than this and the hug is over
const hugBox = $('hugbox'), bar = $('bar'), told = $('told'), press = $('press');
let thug, two, calmness, hugging, down, grace, solo, spent, idle, rest, last = 0, running = false;

function tell(text) { told.textContent = text; }
function reset() {
  thug = THUGS[document.querySelector('[name=thug]:checked').value];
  two = document.querySelector('[name=who]:checked').value === 'both';
  calmness = grace = solo = spent = idle = rest = 0;
  hugging = down = false;
  $('face').src = `assets/hug/${document.querySelector('[name=thug]:checked').value}.webp`;
  hugBox.className = 'hugbox';
  tell('Hold the button, or tap it fast.');
  paint();
}
function paint() {
  bar.style.width = `${calmness}%`;
  hugBox.classList.toggle('hugging', hugging);
}
function won() {
  const s = spent;
  calmness = 100; hugging = false; rest = 1.8;
  hugBox.classList.add('won');
  tell(`Calm after ${s.toFixed(1)} ${s.toFixed(1) === '1.0' ? 'second' : 'seconds'}.`);
}
function go() {
  if (rest > 0) return;
  down = true; grace = 0;
  if (!hugging) {
    hugging = true; solo = 0;
    if (!calmness) spent = 0;
    tell(two || thug.needs === 1 ? 'Every extra tap helps.' : 'It isn’t working…');
  } else {
    // In the game every tap shakes the camera a little, whether the hug is working or not.
    hugBox.classList.remove('beat', 'tap'); void hugBox.offsetWidth; hugBox.classList.add('tap');
    if ((two ? 2 : 1) >= thug.needs) {
      calmness += thug.press;
      hugBox.classList.add('beat');
      if (calmness >= 100) won();
    }
  }
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
  paint();
}
function let_go() { if (down) { down = false; grace = GRACE; } }

function step(now) {
  const dt = Math.min(.25, (now - last) / 1000); last = now;
  if (rest > 0) { rest -= dt; if (rest <= 0) { reset(); running = false; return; } }
  else if (hugging) {
    spent += dt;
    if ((two ? 2 : 1) >= thug.needs) {
      calmness += 100 / (two ? thug.both : thug.alone) * dt;
      if (calmness >= 100) won();
    } else if ((solo += dt) >= thug.shake) {
      hugging = down = false; rest = 1.8;
      hugBox.classList.add('shaken');
      tell('He shook you off, and that hurt. He needs a hug from both of you.');
    }
    if (hugging && !down && (grace -= dt) <= 0) { hugging = false; idle = 0; tell('You let go. He’s getting angry again.'); }
  } else if (calmness > 0) {
    if ((idle += dt) > thug.wait) calmness = Math.max(0, calmness - thug.drop * dt);
  } else { running = false; paint(); return; }
  paint();
  requestAnimationFrame(step);
}
press.addEventListener('pointerdown', e => { if (e.button === 0) { press.setPointerCapture(e.pointerId); go(); } });
for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) press.addEventListener(kind, let_go);
press.addEventListener('contextmenu', e => e.preventDefault());
press.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) go(); } });
press.addEventListener('keyup', e => { e.preventDefault(); let_go(); });
// A click without a pointer or a key comes from a screen reader: it can't hold, so it gets the whole hug.
press.addEventListener('click', e => { if (e.detail === 0 && !down && !hugging) { go(); } });
for (const r of document.querySelectorAll('[name=thug], [name=who]')) r.addEventListener('change', reset);
reset();
