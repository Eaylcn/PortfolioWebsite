// Charts for "How I picked the numbers". Everything drawn here comes from the same physics the level runs on.
import { DEFAULTS as D, GAPS, LEVEL, STREET, reach, airTime, arcAt, steamPeriod, steamCross, recordRun } from './game.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const draw = (parent, name, attrs = {}, text) => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
};
const make = (parent, name, cls, text) => {
  const e = document.createElement(name);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.append(e);
  return e;
};
const put = (id, text) => { for (const e of document.querySelectorAll(`[data-n="${id}"]`)) e.textContent = text; };
const pct = v => `${Math.round(v * 100)}%`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- shared tooltip and value tables ---------- */
const tip = make(document.body, 'div', 'tip');
tip.hidden = true;
function showTip(x, y, lines) {
  tip.replaceChildren();
  lines.forEach(([value, label]) => { const p = make(tip, 'p'); make(p, 'b', '', value); p.append(` ${label}`); });
  tip.hidden = false;
  const w = tip.offsetWidth;
  tip.style.transform = `translate(${clamp(x - w / 2, 8, document.documentElement.clientWidth - w - 8)}px, ${y - tip.offsetHeight - 14}px)`;
}
const hideTip = () => { tip.hidden = true; };
addEventListener('scroll', hideTip, { passive: true });

function table(fig, head, rows) {
  const d = make(fig, 'details');
  make(d, 'summary', '', 'Values');
  const t = make(d, 'table');
  const tr = make(make(t, 'thead'), 'tr');
  head.forEach(h => make(tr, 'th', '', h));
  const body = make(t, 'tbody');
  rows.forEach(r => { const row = make(body, 'tr'); r.forEach((c, i) => make(row, i ? 'td' : 'th', '', c)); });
}

// Redraws a chart at its real width, so its text never shrinks. Its clock runs only while it is on screen.
function chart(id, label, paint) {
  const fig = $(id);
  const box = make(fig, 'div', 'plot');
  let tick = null;
  let width = 0;
  let seen = false;
  const render = () => {
    const w = box.clientWidth;
    if (!w || w === width) return;
    width = w;
    box.replaceChildren();
    const h = { tall: w < 520 ? 250 : 320, wide: w < 640 ? 210 : 330 }[fig.dataset.size || 'tall'];
    const svg = draw(box, 'svg', { width: w, height: h, role: 'img', 'aria-label': label });
    tick = paint(svg, w, h) || null;
    tick?.(0);
  };
  new ResizeObserver(render).observe(box);
  render();
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) requestAnimationFrame(loop); }).observe(box);
  let start = 0;
  const loop = now => {
    if (!seen || !tick || calm) return;
    start ||= now;
    tick((now - start) / 1000);
    requestAnimationFrame(loop);
  };
  return fig;
}
const scrub = (svg, move, leave) => {
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); move(e.clientX - r.left, r); });
  svg.addEventListener('pointerleave', () => { hideTip(); leave?.(); });
};

/* ---------- how long should a jump last ---------- */
{
  const jumps = [
    { name: 'Slow', t: { ...D, gravity: 13, fall: 1 }, cls: 'other' },
    { name: 'Fast', t: { ...D, gravity: 62, fall: 2.2 }, cls: 'other' },
    { name: 'Mine', t: D, cls: 'mine' },
  ].map(j => ({ ...j, air: airTime(j.t) }));
  const longest = Math.max(...jumps.map(j => j.air));
  put('air', `${airTime(D).toFixed(2)} s`);
  const fig = chart('#c-air', 'Height over time for three jumps that all reach 3 metres. The slow one lasts 1.36 seconds, the fast one 0.52, mine 0.79.', (svg, w, h) => {
    const l = 40;
    const r = 26;
    const base = h - 48;
    const X = s => l + (s / longest) * (w - l - r);
    const Y = m => base - (m / D.jump) * (base - 26);
    draw(svg, 'line', { x1: l, x2: w - r, y1: base, y2: base, class: 'axis' });
    draw(svg, 'line', { x1: l, x2: w - r, y1: Y(D.jump), y2: Y(D.jump), class: 'ref' });
    draw(svg, 'text', { x: 0, y: Y(D.jump) + 5 }, '3 m');
    draw(svg, 'text', { x: 0, y: base + 5 }, '0 m');
    const cross = draw(svg, 'line', { y1: 14, y2: base, class: 'cross', visibility: 'hidden' });
    const dots = jumps.map(j => {
      const pts = Array.from({ length: 61 }, (_, i) => { const s = (i / 60) * j.air; return `${X(s).toFixed(1)},${Y(Math.max(0, arcAt(j.t, s))).toFixed(1)}`; });
      draw(svg, 'polyline', { points: pts.join(' '), class: `line ${j.cls}` });
      draw(svg, 'text', { x: X(j.air), y: base + 21, 'text-anchor': 'middle', class: 'name' }, j.name);
      draw(svg, 'text', { x: X(j.air), y: base + 40, 'text-anchor': 'middle' }, `${j.air.toFixed(2)} s`);
      return draw(svg, 'circle', { r: 7, class: `dot ${j.cls}` });
    });
    const set = s => dots.forEach((dot, i) => { const j = jumps[i]; const u = Math.min(s, j.air); dot.setAttribute('cx', X(u)); dot.setAttribute('cy', Y(Math.max(0, arcAt(j.t, u)))); });
    let held = null;
    scrub(svg, (px, box) => {
      held = clamp(((px - l) / (w - l - r)) * longest, 0, longest);
      cross.setAttribute('x1', X(held)); cross.setAttribute('x2', X(held)); cross.setAttribute('visibility', 'visible');
      set(held);
      showTip(box.left + X(held), box.top + 20, [[`${held.toFixed(2)} s`, 'after take-off'], ...['Mine', 'Slow', 'Fast'].map(n => { const j = jumps.find(q => q.name === n); return [held >= j.air ? 'landed' : `${arcAt(j.t, held).toFixed(1)} m`, n.toLowerCase()]; })]);
    }, () => { held = null; cross.setAttribute('visibility', 'hidden'); });
    return time => { if (held === null) set(calm ? 0.35 : time % (longest + 0.7)); };
  });
  table(fig, ['Jump', 'Gravity', 'Fall weight', 'Time in the air'], jumps.map(j => [j.name, `${j.t.gravity} m/s²`, `${j.t.fall}×`, `${j.air.toFixed(2)} s`]));
}

/* ---------- how wide can a gap be ---------- */
{
  const names = ['First gap', 'Second gap', 'Third gap', 'Onto the lift', 'Off the lift'];
  const rows = GAPS.map((g, i) => ({ name: names[i], gap: g.width, far: reach(D, g.dy), up: g.dy }));
  const used = rows.map(r => r.gap / r.far);
  put('most', pct(Math.max(...used)));
  const max = Math.max(...rows.map(r => r.far));
  const fig = $('#c-gap');
  const box = make(fig, 'div', 'meters');
  rows.forEach((r, i) => {
    const row = make(box, 'div', 'meter');
    row.tabIndex = 0;
    row.setAttribute('aria-label', `${r.name}: ${r.gap.toFixed(1)} metres of a possible ${r.far.toFixed(1)}`);
    make(row, 'span', 'name', r.name);
    const track = make(row, 'div', 'track');
    track.style.width = `${(r.far / max) * 100}%`;
    make(track, 'i').style.width = pct(used[i]);
    make(row, 'span', 'value', pct(used[i]));
    const on = () => { const b = track.getBoundingClientRect(); showTip(b.left + b.width * used[i], b.top, [[`${r.gap.toFixed(1)} m`, 'gap'], [`${r.far.toFixed(1)} m`, 'the most a full jump reaches here']]); };
    row.addEventListener('pointerenter', on);
    row.addEventListener('focus', on);
    row.addEventListener('pointerleave', hideTip);
    row.addEventListener('blur', hideTip);
  });
  const key = make(fig, 'p', 'key');
  make(key, 'i', 'k-mine'); key.append('Gap');
  make(key, 'i', 'k-track'); key.append('Longest jump you could make there');
  table(fig, ['Place', 'Gap', 'Longest jump', 'Used'], rows.map((r, i) => [r.name, `${r.gap.toFixed(1)} m`, `${r.far.toFixed(1)} m`, pct(used[i])]));
}

/* ---------- what if the press comes late ---------- */
{
  const SPREAD = 60;
  const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
  const caught = ms => 0.5 * (1 + erf(ms / SPREAD / Math.SQRT2)); // presses aimed at the edge, normally spread around it
  const mine = D.coyote * 1000;
  put('caught', pct(caught(mine)));
  put('more', pct(caught(200) - caught(mine)));
  const fig = chart('#c-late', `Modelled share of jumps that work for a late-jump window from 0 to 200 milliseconds. It climbs from 50% to ${pct(caught(mine))} at 100 milliseconds, then flattens.`, (svg, w, h) => {
    const l = 46;
    const r = 16;
    const base = h - 48;
    const X = ms => l + (ms / 200) * (w - l - r);
    const Y = v => base - ((v - 0.5) / 0.5) * (base - 26);
    for (const v of [0.5, 0.75, 1]) { draw(svg, 'line', { x1: l, x2: w - r, y1: Y(v), y2: Y(v), class: v === 0.5 ? 'axis' : 'grid' }); draw(svg, 'text', { x: 0, y: Y(v) + 5 }, pct(v)); }
    for (const ms of [0, 50, 100, 150, 200]) draw(svg, 'text', { x: X(ms), y: base + 21, 'text-anchor': ms === 200 ? 'end' : ms ? 'middle' : 'start' }, ms === 200 ? '200 ms' : `${ms}`);
    draw(svg, 'text', { x: l, y: base + 42, class: 'soft' }, 'Late-jump window');
    const pts = Array.from({ length: 81 }, (_, i) => `${X(i * 2.5).toFixed(1)},${Y(caught(i * 2.5)).toFixed(1)}`);
    draw(svg, 'polyline', { points: pts.join(' '), class: 'line other' });
    draw(svg, 'line', { x1: X(mine), x2: X(mine), y1: base, y2: Y(caught(mine)), class: 'drop' });
    draw(svg, 'circle', { cx: X(mine), cy: Y(caught(mine)), r: 8, class: 'dot mine' });
    draw(svg, 'text', { x: X(mine) + 12, y: Y(caught(mine)) + 28, class: 'name' }, `Mine: ${pct(caught(mine))} work`);
    const cross = draw(svg, 'line', { y1: 14, y2: base, class: 'cross', visibility: 'hidden' });
    const at = draw(svg, 'circle', { r: 5, class: 'dot other', visibility: 'hidden' });
    scrub(svg, (px, box) => {
      const ms = clamp(Math.round((((px - l) / (w - l - r)) * 200) / 5) * 5, 0, 200);
      for (const [k, v] of [['x1', X(ms)], ['x2', X(ms)], ['visibility', 'visible']]) cross.setAttribute(k, v);
      for (const [k, v] of [['cx', X(ms)], ['cy', Y(caught(ms))], ['visibility', 'visible']]) at.setAttribute(k, v);
      showTip(box.left + X(ms), box.top + Y(caught(ms)), [[pct(caught(ms)), 'of the jumps work'], [`${ms} ms`, 'window']]);
    }, () => { cross.setAttribute('visibility', 'hidden'); at.setAttribute('visibility', 'hidden'); });
  });
  make(fig, 'p', 'note', `This is a model, I didn’t measure real players. It assumes people aim for the edge and miss it by about ${SPREAD} ms either way (one standard deviation).`);
  table(fig, ['Window', 'Jumps that work'], [0, 50, 100, 150, 200].map(ms => [`${ms} ms`, pct(caught(ms))]));
}

/* ---------- how long should the steam wait ---------- */
{
  const span = 12;
  const on = LEVEL.vent.on;
  const options = [{ rest: 0.5 }, { rest: D.rest, mine: true }, { rest: 4 }].map(o => ({ ...o, open: o.rest / (on + o.rest) }));
  put('cross', `${steamCross(D).toFixed(1)} s`);
  put('rest', `${D.rest} s`);
  put('blocked', pct(1 - options[0].open));
  put('open', pct(options[2].open));
  const fig = $('#c-steam');
  const box = make(fig, 'div', 'strips');
  for (const o of options) {
    const row = make(box, 'div', 'strip');
    const head = make(row, 'p');
    make(head, 'b', '', `${o.rest.toFixed(1)} s break${o.mine ? ', mine' : ''}`);
    make(head, 'span', '', `clear ${pct(o.open)} of the time`);
    const bar = make(row, 'div', 'lane');
    for (let t = 0; t < span; t += on + o.rest) {
      const b = make(bar, 'i', o.mine ? 'mine' : '');
      const end = Math.min(t + on, span);
      b.style.left = `${(t / span) * 100}%`;
      b.style.width = `${((end - t) / span) * 100}%`;
      b.addEventListener('pointerenter', () => { const r = b.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, [['Steam', `${t.toFixed(1)} to ${end.toFixed(1)} s`]]); });
      b.addEventListener('pointerleave', hideTip);
    }
  }
  const axis = make(box, 'p', 'scale');
  for (const t of ['0 s', '6 s', '12 s']) make(axis, 'span', '', t);
  make(fig, 'p', 'note', 'The blocks are steam. You run in between.');
  table(fig, ['Break', 'Steam', 'Clear'], options.map(o => [`${o.rest.toFixed(1)} s`, `${on} s`, pct(o.open)]));
}

/* ---------- in what order should it get hard ---------- */
{
  const run = recordRun();
  const F = run.frames;
  const R = LEVEL.roofs;
  put('easy', `${pct(GAPS[3].width / reach(D, GAPS[3].dy))} and ${pct(GAPS[4].width / reach(D, GAPS[4].dy))}`);
  const spots = [[(GAPS[0].from + GAPS[0].to) / 2, 0], [(GAPS[1].from + GAPS[1].to) / 2, 1], [(GAPS[2].from + GAPS[2].to) / 2, 2], [(LEVEL.vent.x0 + LEVEL.vent.x1) / 2, 2], [(LEVEL.lift.x0 + LEVEL.lift.x1) / 2, 1]];
  chart('#c-order', 'The level from the side, with the path of one full run drawn over it. Five numbered places match the list below.', (svg, w, h) => {
    const x0 = -4;
    const x1 = 62;
    const k = w / (x1 - x0);
    const base = h;
    const top = 11.5;
    const ky = Math.min(k * 1.25, (h - 34) / (top + 3.4));
    const X = x => (x - x0) * k;
    const Y = y => (top - y) * ky + 8;
    const area = (a, b, y, cls, bottom = base) => draw(svg, 'rect', { x: X(a), y: Y(y), width: (b - a) * k, height: Math.max(0, bottom - Y(y)), class: cls });
    for (const r of R) area(Math.max(r.x0, x0), Math.min(r.x1, x1), r.top, 'roof');
    const { lift: L, vent: V } = LEVEL;
    draw(svg, 'line', { x1: X((L.x0 + L.x1) / 2), x2: X((L.x0 + L.x1) / 2), y1: Y(L.lo), y2: Y(L.hi), class: 'track-line' });
    draw(svg, 'rect', { x: X(L.x0), y: Y(L.lo), width: (L.x1 - L.x0) * k, height: 5, class: 'use' });
    draw(svg, 'rect', { x: X(V.x0), y: Y(V.base + V.height), width: (V.x1 - V.x0) * k, height: V.height * ky, class: 'use soft-use' });
    draw(svg, 'polyline', { points: F.filter((_, i) => i % 2 === 0).map(f => `${X(f.x).toFixed(1)},${Y(f.y + 0.9).toFixed(1)}`).join(' '), class: 'line ink' });
    spots.forEach(([x, y], i) => {
      const cy = Math.min(Y(Math.min(y, 1)) + 34 + (i === 3 ? 0 : 6), h - 16);
      draw(svg, 'circle', { cx: X(x), cy, r: 13, class: 'badge' });
      draw(svg, 'text', { x: X(x), y: cy + 5, 'text-anchor': 'middle', class: 'badge-n' }, i + 1);
    });
    const dot = draw(svg, 'circle', { r: 8, class: 'dot mine' });
    const set = i => { dot.setAttribute('cx', X(F[i].x)); dot.setAttribute('cy', Y(F[i].y + 0.9)); };
    let held = false;
    scrub(svg, (px, box) => {
      held = true;
      const x = px / k + x0;
      let i = F.findIndex(f => f.x >= x);
      if (i < 0) i = F.length - 1;
      set(i);
      showTip(box.left + X(F[i].x), box.top + Y(F[i].y + 0.9), [[`${F[i].t.toFixed(1)} s`, 'into the run'], [`${Math.abs(F[i].vx).toFixed(1)} m/s`, F[i].grounded ? 'on a roof' : 'in the air']]);
    }, () => { held = false; });
    return time => { if (!held) set(calm ? 0 : Math.min(F.length - 1, Math.floor((time % (run.duration + 1.2)) * run.fps))); };
  });
  put('run', `${run.duration.toFixed(1)} seconds`);
}
