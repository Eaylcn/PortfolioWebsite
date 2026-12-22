// Dice to Tiles, played for points. The rules come from the original game (js/dice/rules.js, round.js).
import { Round } from './dice/round.js';
import { createCryptoRng } from './dice/rng.js';
import { moveChanceTable, rollTiles, tileBit, popcount } from './dice/rules.js';
import { GameScene } from './dice/scene.js';
import { Sound } from './dice/audio.js';
import { chances, nextStep } from './dice/odds.js';
import { BASE, ROUNDS, settings } from './dice/settings.js';

const $ = id => document.getElementById(id);
const points = m => Math.round(m * BASE);
const percent = p => p >= .1 || p === 0 ? Math.round(p * 100) + '%' : p >= .01 ? (p * 100).toFixed(1) + '%' : (p * 100).toFixed(2) + '%';
const list = (a, word) => a.length < 2 ? String(a[0]) : `${a.slice(0, -1).join(', ')} ${word} ${a.at(-1)}`;
const show = n => n.toLocaleString('en-US');

const rng = createCryptoRng();
const scene = new GameScene();
const sound = new Sound();
const leaves = moveChanceTable(12);

let scores = [];
let round = null;      // null until the first roll, so the number of mines can still be changed
let busy = false;
let byKey = false;     // the last action came from the keyboard, so move the focus along with the game
let best = 0;
try { best = +localStorage.getItem('dice-best') || 0; } catch { /* no storage, no best score */ }

const mines = () => +document.querySelector('input[name=mines]:checked').value;
const now = () => !round ? 0 : round.isOver ? points(round.payoutMultiplier) : round.closes ? points(round.multiplier) : 0;
const done = () => scores.length === ROUNDS;
const say = text => { $('say').textContent = text; };

/* The tiles are drawn on a canvas. These are the real buttons on top of them. */
const pads = Array.from({ length: 12 }, (_, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.onclick = e => { byKey = e.detail === 0; pick(i + 1); };
  b.onpointerenter = b.onfocus = () => scene.hover(i + 1, true);
  b.onpointerleave = b.onblur = () => scene.hover(i + 1, false);
  $('pads').append(b);
  return b;
});
scene.onPlace = places => {
  for (const { tile, x, y, size } of places) pads[tile - 1].style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
};

function drawPads() {
  const options = round?.options ?? [], closed = round?.closedMask ?? 0;
  pads.forEach((b, i) => {
    const t = i + 1, can = !busy && options.includes(t);
    b.disabled = !can;
    b.setAttribute('aria-label', can ? `Close tile ${t}` : `Tile ${t}, ${closed & tileBit(t) ? 'closed' : 'open'}`);
  });
}

const row = (label, value, p, extra = '') => `<div${extra}><dt>${label}</dt><dd>${value}</dd><i style="--p:${p * 100}%"></i></div>`;

function drawOdds() {
  const config = round && !round.isOver ? round.config : settings(mines()), mask = round && !round.isOver ? round.closedMask : 0;
  const { rolls, safe, open } = nextStep(config, mask);
  const picking = round?.status === 'awaiting_pick';
  $('odds-title').textContent = picking ? 'Your pick' : 'Your next roll';
  const mult = round && !round.isOver ? round.nextMultiplier : 36 / rolls * open / safe;
  $('odds').innerHTML = (picking ? '' : row('You get a tile you can close', `${rolls} in 36`, rolls / 36))
    + row('The tile has no mine', `${safe} in ${open}`, safe / open)
    + (picking ? '' : row('Both', percent(rolls / 36 * safe / open), rolls / 36 * safe / open, ' class="both"'))
    + `<div class="then"><dt>If it works, the round is worth</dt><dd>${show(points(mult))}</dd></div>`;
  const last = popcount(mask) + 1 === 12 - config.mines;
  $('after').hidden = !picking || last;
  if (picking && !last) {
    const left = round.options.map(t => Math.round(leaves[mask | tileBit(t)] * 36));
    const same = left.length > 1 && left.every(n => n === left[0]);
    $('after-rows').innerHTML = same ? row('Whichever you close', `${left[0]} in 36`, left[0] / 36)
      : round.options.map((t, i) => row(`Close ${t}`, `${left[i]} in 36`, left[i] / 36)).join('');
  }
}

function draw() {
  const open = round && !round.isOver;
  $('rounds').innerHTML = Array.from({ length: ROUNDS }, (_, i) => {
    const s = scores[i], live = i === scores.length;
    const text = s !== undefined ? show(s) : live && open ? show(now()) : '';
    return `<li class="${s !== undefined ? s ? 'kept' : 'lost' : live ? 'live' : ''}"${live ? ' aria-current="step"' : ''}><span>Round ${i + 1}</span><b>${text || '–'}</b></li>`;
  }).join('');
  $('total').textContent = show(scores.reduce((a, b) => a + b, 0));
  $('roll').textContent = !round?.isOver ? 'Roll' : done() ? 'Play again' : `Start round ${scores.length + 1}`;
  $('roll').setAttribute('aria-disabled', busy || round?.status === 'awaiting_pick');
  const canKeep = !busy && round && (round.canCashOut || round.canFold);
  $('keep').textContent = canKeep ? `Keep ${show(points(round.canFold ? round.foldMultiplier : round.multiplier))}` : 'Keep';
  $('keep').setAttribute('aria-disabled', !canKeep);
  $('mines').disabled = busy || !!open;
  drawPads();
  drawOdds();
}

/** Nothing can be pressed while an animation plays. The odds stay as they were until it has finished. */
function lock() {
  busy = true;
  $('roll').setAttribute('aria-disabled', true);
  $('keep').setAttribute('aria-disabled', true);
  $('mines').disabled = true;
  drawPads();
}

async function roll() {
  lock();
  if (!round) round = new Round(settings(mines()), rng);
  const [a, b] = round.roll(rng);
  const stuck = round.status === 'busted';
  say('');
  sound.roll();
  await scene.rollDice(a, b, a === b ? `${a} and ${b}, or ${a + b} together` : `${a}, ${b}, or ${a + b} together`, () => sound.land());
  if (stuck) {
    const need = rollTiles(a, b, 12);
    sound.noMove();
    return end(`No tile left for ${a} and ${b}. You’d already closed ${list(need, 'and')}.`, scene.noMove(need));
  }
  busy = false;
  scene.showOptions(round.options);
  say(`You rolled ${a} and ${b}. Close ${list(round.options, 'or')}${round.closes ? ', or keep your points' : ''}.`);
  draw();
  if (byKey) pads[round.options[0] - 1].focus();
}

async function pick(tile) {
  if (busy || !round?.options.includes(tile)) return;
  round.pick(tile);
  lock();
  scene.clearOptions();
  scene.hover(tile, false);
  if (round.bustReason === 'mine') {
    sound.mine();
    return end(`Tile ${tile} had a mine under it. The round’s points are gone.`, scene.explodeTile(tile));
  }
  sound.close(round.closes);
  await scene.closeTile(tile, show(now()));
  if (round.isOver) return keep('Every safe tile closed. That almost never happens.');
  busy = false;
  say(`No mine under ${tile}. Keep ${show(now())} points, or roll again.`);
  draw();
  if (byKey) $('roll').focus();
}

function keep(text) {
  lock();
  if (!round.isOver) round.canFold ? round.fold() : round.cashOut();
  scene.clearOptions();
  sound.keep();
  scene.kept('+' + show(now()));
  return end(text ?? `You kept ${show(now())} points.`);
}

/** The round is over: write it down, let the animation finish, then show where the mines were. */
async function end(text, animation) {
  scores.push(now());
  if (done()) {
    const total = scores.reduce((a, b) => a + b, 0);
    text += ` That’s ${show(total)} in ${ROUNDS} rounds. The average is ${ROUNDS * BASE}.`;
    if (total > best) {
      if (best) text += ` Your best so far was ${show(best)}.`;
      best = total;
      try { localStorage.setItem('dice-best', best); } catch { /* fine */ }
    } else text += ` Your best is ${show(best)}.`;
  }
  say(text);
  draw();
  if (byKey) $('roll').focus();
  await animation;
  await scene.revealMines(round.mineMask);
  busy = false;
  draw();
}

$('roll').onclick = e => {
  if ($('roll').getAttribute('aria-disabled') === 'true') return;
  byKey = e.detail === 0;
  if (round?.isOver) {
    if (done()) scores = [];
    round = null;
    scene.idle();
    say(scores.length ? `Round ${scores.length + 1}. New mines, all tiles open.` : 'New game.');
    draw();
  } else roll();
};
$('keep').onclick = e => {
  if ($('keep').getAttribute('aria-disabled') === 'true') return;
  byKey = e.detail === 0;
  keep();
};
$('sound').onclick = () => {
  sound.toggle();
  $('sound').textContent = sound.on ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-pressed', sound.on);
};
$('mines').onchange = draw;

scene.init($('board'), 12);
document.fonts?.load('800 32px "Exo 2"').then(() => scene.app.wake()).catch(() => {});
draw();

/* How far rounds get */
const tables = {};
function drawChart() {
  const m = +document.querySelector('input[name=chart]:checked').value;
  const ch = tables[m] ??= chances(settings(m));
  $('chart').innerHTML = ch.slice(1).map((p, i) => `<tr><th scope="row">${i + 1}</th><td class="bar"><i style="--p:${p}"></i><span>${percent(p)}</span></td><td>${show(Math.round(BASE / p))}</td></tr>`).join('');
}
$('chart-mines').onchange = drawChart;
drawChart();
