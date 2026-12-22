// Charts for "How I picked the numbers". They use the same formulas as the fight, always with my numbers.
import { DEFAULTS as D, DUMMIES, WEAPONS, chances, table, through } from './rules.js';
import { NAMES } from './numbers.js';

const $ = s => document.querySelector(s);
const pct = v => `${Math.round(v * 100)}%`;
const box = $('#dummy-decisions');
box.addEventListener('toggle', () => { box.querySelector('.d-more').textContent = box.open ? 'Hide' : 'Show'; });
box.querySelector('.d-close').onclick = () => { box.open = false; box.scrollIntoView({ block: 'center' }); };

const meter = (name, share, value, mine) => `<div class="meter"><span>${name}</span><div class="track"><i class="${mine ? '' : 'other'}" style="width:${share * 100}%"></i></div><span class="value">${value}</span></div>`;

/* ---------- who is the fastest where ---------- */
{
  const t = table(D);
  const most = Math.max(...DUMMIES.flatMap(d => WEAPONS.map(w => t[d].cells[w].seconds)));
  $('#c-best').innerHTML = DUMMIES.map(d => `<div class="group"><h4>${NAMES[d]} dummy</h4>${WEAPONS.map(w => { const s = t[d].cells[w].seconds; return meter(NAMES[w], s / most, `${s.toFixed(1)} s`, t[d].best.includes(w)); }).join('')}</div>`).join('')
    + '<p class="note-line">Average seconds until it breaks. Shorter is better, orange is the fastest.</p>';
}

/* ---------- taking a fixed amount, or a share ---------- */
{
  const OFF = 20;
  const rows = f => ['sword', 'axe'].map(w => { const full = D[w].damage; const left = Math.round(f(full)); return meter(NAMES[w], left / full, `${left} of ${full}`, true); }).join('');
  $('#c-armor').innerHTML = `<div class="group loss"><h4>Every hit loses ${OFF}</h4>${rows(v => v - OFF)}</div><div class="group loss"><h4>Every hit loses half, what 100 armor does here</h4>${rows(v => v * through(100))}</div>
    <p class="note-line">How much of a hit is left, before the axe ignores any of it.</p>`;
}

/* ---------- luck ---------- */
{
  const { damage, chance, crit } = D.sword;
  const other = { chance: 0.05, crit: 1 + (chance * (crit - 1)) / 0.05 };
  const spread = c => chances({ normal: damage, crit: damage * c.crit }, c.chance, D.plain.health);
  const mine = spread({ chance, crit });
  const wild = spread(other);
  const top = Math.max(...mine, ...wild);
  const sum = (list, a, b) => list.slice(a - 1, b).reduce((s, v) => s + v, 0);
  const bars = (list, cls) => `<div class="cols ${cls}">${list.map((p, i) => `<div><span>${p >= 0.03 ? pct(p) : ''}</span><i style="height:${(p / top) * 126}px"></i><b>${i + 1}</b></div>`).join('')}</div>`;
  $('#c-luck').innerHTML = `<div class="group"><h4>Mine: ${pct(chance)} chance for ${crit}× damage</h4>${bars(mine, 'mine')}</div><div class="group"><h4>The other one: ${pct(other.chance)} chance for ${other.crit}× damage</h4>${bars(wild, '')}</div>
    <p class="note-line">How many hits the plain dummy takes, and how often that happens.</p>`;
  const put = (id, v) => { $(`[data-n=${id}]`).textContent = v; };
  put('mine', pct(sum(mine, 8, 10)));
  put('slow', pct(sum(wild, 10, 10)));
  put('fast', pct(sum(wild, 1, 6)));
}
