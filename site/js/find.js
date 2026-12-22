// Find your car, on the game's own car park and with the game's rules:
// the receipt shows the colour and then, two signals later, the area; how much of your list you got decides when that starts.
// At every signal two cars go off: yours, and a stranger's 15 to 35 metres away, a different one each time.
// In the game you hear and see them from where you stand; here a circle shows roughly where the sound came from.
const NS = 'http://www.w3.org/2000/svg';
const AREAS = [['A', '#e2453c'], ['B', '#4f8cf0'], ['C', '#f0b92e'], ['D', '#46b866']];
const $ = id => document.getElementById(id);
const map = $('map');
const el = (name, attrs, into) => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  into?.append(e);
  return e;
};

let cars = [];
let mine = 0, signals = 0, tries = 0, over = false, cursor = -1;

fetch('assets/wmc/cars.json').then(r => r.json()).then(rows => {
  cars = rows.map(([x, y, turn, long, wide, paint, color, area, van], i) => ({ i, x, y, turn, long, wide, paint, color, area, van }));
  ground();
  cars.forEach(park);
  start();
}).catch(() => { $('say').textContent = 'The map didn’t load. Try reloading the page.'; });

function ground() {
  el('rect', { width: 900, height: 900, fill: '#3a3631' }, map);
  // Parking rows, in the colour of their area: 14 spots of 2.5 m on each side.
  const rows = [[25, 50], [149.5, 55], [204.5, 55], [331.5, 55], [386.5, 55], [513.5, 55], [568.5, 55], [695.5, 55], [750.5, 55], [875, 50]];
  for (const [y, deep] of rows) for (const [x0, east] of [[60, 1], [490, 0]]) for (let n = 0; n <= 14; n++) {
    const color = AREAS[(y < 450 ? 0 : 2) + east][1];
    el('line', { x1: x0 + n * 25, x2: x0 + n * 25, y1: y - deep / 2, y2: y + deep / 2, stroke: color, class: 'bay' }, map);
  }
  el('path', { d: 'M450 4V896M4 450H896', class: 'mid-line', fill: 'none' }, map);
  for (const [n, x, y] of [[1, 235, 288], [0, 665, 288], [3, 235, 652], [2, 665, 652]]) {
    el('text', { x, y, fill: AREAS[n][1], class: 'big' }, map).textContent = AREAS[n][0];
  }
}

function park(c) {
  const g = c.g = el('g', { transform: `translate(${c.x} ${c.y}) rotate(${c.turn})`, class: 'car' }, map);
  const l = c.long, w = Math.min(c.wide, 19);
  el('rect', { x: -l / 2, y: -w / 2, width: l, height: w, rx: c.van ? 2.5 : 6, fill: c.paint, class: 'shell' }, g);
  if (c.van) el('rect', { x: l * .3, y: -w * .4, width: l * .12, height: w * .8, rx: 1.5, class: 'glass' }, g);
  else {
    el('rect', { x: l * .1, y: -w * .36, width: l * .13, height: w * .72, rx: 2, class: 'glass' }, g);
    el('rect', { x: -l * .36, y: -w * .34, width: l * .1, height: w * .68, rx: 2, class: 'glass' }, g);
  }
}

const first = () => +document.querySelector('[name=share]:checked').value;
const knowColor = () => over || signals >= first();
const knowArea = () => over || signals >= first() + 2;
const fits = c => (!knowColor() || c.color === cars[mine].color) && (!knowArea() || c.area === cars[mine].area);
const meters = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / 10;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function start() {
  // Not a car whose colour gives it away at once.
  const pool = cars.filter(c => cars.filter(o => o.color === c.color).length >= 5);
  mine = pool[Math.floor(Math.random() * pool.length)].i;
  signals = tries = 0;
  over = false;
  point(-1);
  map.querySelectorAll('.heard').forEach(e => e.remove());
  for (const c of cars) c.g.classList.remove('seen', 'mine');
  $('say').textContent = '';
  $('signal').textContent = 'Next signal';
  show();
}

function show() {
  const my = cars[mine], list = cars.filter(fits);
  for (const c of cars) c.g.classList.toggle('out', !fits(c));
  hint($('h-color'), knowColor(), my.color, first() - signals);
  hint($('h-area'), knowArea(), AREAS[my.area][0], first() + 2 - signals);
  $('left').textContent = over ? 'thank you for shopping' : list.length === cars.length ? `could be any of ${cars.length} cars` : `could be ${list.length} of ${cars.length} cars`;
}

function hint(box, known, text, wait) {
  box.classList.toggle('open-hint', known);
  box.querySelector('b').textContent = known ? text : '?';
  box.querySelector('i').textContent = known ? ' ' : plural(wait, 'signal');
  box.querySelector('i').hidden = known;
}

function signal() {
  if (!cars.length) return;
  if (over) return start();
  signals++;
  const my = cars[mine];
  const near = cars.filter(c => c.i !== mine && meters(c, my) >= 15 && meters(c, my) <= 35);
  const other = near[Math.floor(Math.random() * near.length)];
  map.querySelectorAll('.heard').forEach(e => e.classList.add('old'));
  for (const c of other ? [my, other] : [my]) {
    const far = Math.random() * 60, way = Math.random() * Math.PI * 2;
    el('circle', { cx: c.x + Math.cos(way) * far, cy: c.y + Math.sin(way) * far, r: 95, class: 'heard' }, map);
  }
  $('say').textContent = `Signal ${signals}. Two alarms went off, one of them is yours.`;
  show();
}

function check(c) {
  if (over || !c) return;
  tries++;
  if (c.i === mine) {
    over = true;
    map.querySelectorAll('.heard').forEach(e => e.remove());
    c.g.classList.add('mine');
    map.append(c.g);
    const how = signals ? `after ${plural(signals, 'signal')}` : 'before the first signal';
    $('say').textContent = `That’s your car. You found it ${how}${tries > 1 ? `, on plate number ${tries}` : ', first try'}.`;
    $('signal').textContent = 'Play again';
    show();
  } else {
    c.g.classList.add('seen');
    $('say').textContent = `That’s somebody else’s ${c.van ? 'van' : `${c.color.toLowerCase()} car`}.`;
  }
}

function point(i) {
  cars[cursor]?.g.classList.remove('cursor');
  cursor = i;
  cars[cursor]?.g.classList.add('cursor');
}

map.addEventListener('click', e => {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.getScreenCTM().inverse());
  const reach = Math.max(26, 20 / map.getScreenCTM().a);
  let best = null, far = reach;
  for (const c of cars) {
    const d = Math.hypot(c.x - p.x, c.y - p.y) + (fits(c) ? 0 : 8);
    if (d < far) { far = d; best = c; }
  }
  point(-1);
  check(best);
});
map.addEventListener('keydown', e => {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return check(cars[cursor]); }
  if (!way || !cars.length) return;
  e.preventDefault();
  const from = cars[cursor] || { x: 450, y: 450 };
  let best = -1, low = Infinity;
  for (const c of cars) {
    const ahead = (c.x - from.x) * way[0] + (c.y - from.y) * way[1];
    const aside = Math.abs((c.x - from.x) * way[1]) + Math.abs((c.y - from.y) * way[0]);
    if (c.i !== cursor && fits(c) && ahead > 8 && ahead + aside * 2.5 < low) { low = ahead + aside * 2.5; best = c.i; }
  }
  if (best >= 0) { point(best); $('say').textContent = `${cars[best].van ? 'White van' : `${cars[best].color} car`}, area ${AREAS[cars[best].area][0]}`; }
});
$('signal').onclick = signal;
$('other').onclick = () => cars.length && start();
document.querySelectorAll('[name=share]').forEach(r => r.onchange = () => cars.length && start());
