// Exact odds, worked out from every roll and every place a mine can be.
import { ALL_ROLLS, moveChanceTable, optionsForRoll, safePickChance, tileBit, popcount } from './rules.js';

/** Before the next roll: how many of the 36 rolls leave a tile to flip, and how many open tiles are safe. */
export function nextStep(config, closedMask) {
  const open = config.tileCount - popcount(closedMask);
  return { rolls: Math.round(moveChanceTable(config.tileCount)[closedMask] * 36), safe: open - config.mines, open };
}

/** Of the lit tiles, the one that leaves the most rolls open. */
export function steadyPick(config, closedMask, options) {
  const left = moveChanceTable(config.tileCount);
  return options.reduce((best, t) => left[closedMask | tileBit(t)] > left[closedMask | tileBit(best)] ? t : best);
}

/** chance[n] = the chance of getting n safe tiles in a round, always flipping the steady pick. */
export function chances(config) {
  const out = [1];
  let boards = new Map([[0, 1]]);
  for (let n = 0; n < config.tileCount - config.mines; n++) {
    const next = new Map();
    for (const [mask, p] of boards) {
      for (const [a, b] of ALL_ROLLS) {
        const options = optionsForRoll(mask, a, b, config.tileCount);
        if (!options.length) continue;
        const to = mask | tileBit(steadyPick(config, mask, options));
        next.set(to, (next.get(to) ?? 0) + p / 36 * safePickChance(config, n));
      }
    }
    boards = next;
    out.push([...boards.values()].reduce((s, p) => s + p, 0));
  }
  return out;
}
