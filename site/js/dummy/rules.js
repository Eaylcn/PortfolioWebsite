// Every number and formula of the training dummies. No rendering in here, so it can run in Node too.

export const WEAPONS = ['sword', 'axe', 'spell'];
export const DUMMIES = ['plain', 'armored', 'cloaked'];

// My numbers. Reset goes back to these.
export const DEFAULTS = {
  sword: { damage: 30, rate: 1.7, chance: 0.2, crit: 2, pierce: 0 },
  axe: { damage: 65, rate: 0.75, chance: 0.1, crit: 2, pierce: 0.6 },
  spell: { damage: 45, rate: 1, chance: 0.05, crit: 2, pierce: 0 },
  plain: { health: 300, armor: 0, resist: 0 },
  armored: { health: 300, armor: 150, resist: 0 },
  cloaked: { health: 300, armor: 60, resist: 120 },
};
export const copy = set => Object.fromEntries(Object.entries(set).map(([k, v]) => [k, { ...v }]));

// Spells are stopped by magic resistance, everything else by armor.
export const guardOf = weapon => (weapon === 'spell' ? 'resist' : 'armor');
// The share of a hit that gets through: 100 armor stops half of it, 200 stops two thirds.
export const through = guard => 100 / (100 + guard);

// What one hit takes off the health bar, in whole points.
export function hit(set, weapon, dummy) {
  const w = set[weapon];
  const left = through(set[dummy][guardOf(weapon)] * (1 - w.pierce));
  return { normal: Math.max(1, Math.round(w.damage * left)), crit: Math.max(1, Math.round(w.damage * w.crit * left)), raw: w.damage, left };
}

// How likely it is that the dummy breaks on hit 1, 2, 3 and so on. Exact, no dice rolled.
export function chances({ normal, crit }, chance, health) {
  const gain = crit - normal;
  const most = Math.ceil(health / normal);
  let row = [1]; // row[k]: still standing after n hits, k of them crits
  const out = [];
  for (let n = 1; n <= most; n++) {
    const next = new Array(row.length + 1).fill(0);
    let broke = 0;
    row.forEach((p, k) => {
      if (!p) return;
      for (const [c, q] of [[0, 1 - chance], [1, chance]]) {
        if (n * normal + (k + c) * gain >= health) broke += p * q; else next[k + c] += p * q;
      }
    });
    out.push(broke);
    while (next.length > 1 && !next.at(-1)) next.pop();
    row = next;
  }
  return out;
}

// Seconds from starting a swing until it lands.
export const windup = rate => Math.min(0.35 / rate, 0.55);

export function fight(set, weapon, dummy) {
  const h = hit(set, weapon, dummy);
  const { chance, rate, crit } = set[weapon];
  const { health } = set[dummy];
  // Hundreds of hits: the average is close enough, and it keeps the sliders quick.
  const hits = health / h.normal > 160 ? health / (h.normal * (1 + chance * (crit - 1))) : chances(h, chance, health).reduce((s, p, i) => s + p * (i + 1), 0);
  return { ...h, hits, seconds: (hits - 1) / rate + windup(rate) };
}

// The fastest weapon against every dummy, as the table shows it. A tie counts for both.
export function table(set) {
  return Object.fromEntries(DUMMIES.map(d => {
    const cells = Object.fromEntries(WEAPONS.map(w => [w, fight(set, w, d)]));
    const shown = w => Math.round(cells[w].seconds * 10);
    const best = Math.min(...WEAPONS.map(shown));
    return [d, { cells, best: WEAPONS.filter(w => shown(w) === best) }];
  }));
}
