const MAX_TILES = 12;
const tileBit = (tile) => 1 << tile - 1;
function popcount(mask) {
  let n = 0;
  while (mask) {
    mask &= mask - 1;
    n++;
  }
  return n;
}
function fullMask(tileCount) {
  return (1 << tileCount) - 1;
}
function validateConfig(config) {
  const { tileCount, mines, rtp, maxMultiplier } = config;
  if (!Number.isInteger(tileCount) || tileCount < 2 || tileCount > MAX_TILES) {
    throw new Error(`tileCount must be an integer in 2..${MAX_TILES}`);
  }
  if (!Number.isInteger(mines) || mines < 1 || mines >= tileCount) {
    throw new Error("mines must be an integer in 1..tileCount-1");
  }
  if (!(rtp > 0 && rtp <= 1)) throw new Error("rtp must be above 0 and at most 1");
  if (!(maxMultiplier > 1)) throw new Error("maxMultiplier must be greater than 1");
  if (config.foldFee !== void 0 && !(config.foldFee >= 0 && config.foldFee <= 1)) {
    throw new Error("foldFee must be between 0 and 1");
  }
}
function foldMultiplier(config, multiplier, closedMask) {
  const survived = multiplier / moveChanceTable(config.tileCount)[closedMask];
  const value = 1 + (1 - (config.foldFee ?? 1)) * (survived - 1);
  return Math.min(value, config.maxMultiplier);
}
function rtpFloor(config) {
  return config.rtp * (1 - (config.foldFee ?? 0));
}
function optionsForRoll(closedMask, d1, d2, tileCount) {
  const result = [];
  for (const t of [d1, d2, d1 + d2]) {
    if (t <= tileCount && (closedMask & tileBit(t)) === 0 && !result.includes(t)) {
      result.push(t);
    }
  }
  return result.sort((a, b) => a - b);
}
function rollTiles(d1, d2, tileCount) {
  return [.../* @__PURE__ */ new Set([d1, d2, d1 + d2])].filter((t) => t <= tileCount).sort((a, b) => a - b);
}
const ALL_ROLLS = (() => {
  const rolls = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) rolls.push([a, b]);
  return rolls;
})();
const moveChanceCache = /* @__PURE__ */ new Map();
function moveChanceTable(tileCount) {
  const cached = moveChanceCache.get(tileCount);
  if (cached) return cached;
  const size = 1 << tileCount;
  const table = new Float64Array(size);
  for (let mask = 0; mask < size; mask++) {
    let ok = 0;
    for (const [a, b] of ALL_ROLLS) {
      if (optionsForRoll(mask, a, b, tileCount).length > 0) ok++;
    }
    table[mask] = ok / 36;
  }
  moveChanceCache.set(tileCount, table);
  return table;
}
function safePickChance(config, closedCount) {
  const open = config.tileCount - closedCount;
  return (open - config.mines) / open;
}
function stepSuccessChance(config, closedMask) {
  const moveChance = moveChanceTable(config.tileCount)[closedMask];
  return moveChance * safePickChance(config, popcount(closedMask));
}
function safeTileCount(config) {
  return config.tileCount - config.mines;
}
function uncappedNextMultiplier(config, current, closedMask) {
  return current / stepSuccessChance(config, closedMask);
}
function nextMultiplier(config, current, closedMask) {
  return Math.min(uncappedNextMultiplier(config, current, closedMask), config.maxMultiplier);
}
export {
  ALL_ROLLS,
  MAX_TILES,
  foldMultiplier,
  fullMask,
  moveChanceTable,
  nextMultiplier,
  optionsForRoll,
  popcount,
  rollTiles,
  rtpFloor,
  safePickChance,
  safeTileCount,
  stepSuccessChance,
  tileBit,
  uncappedNextMultiplier,
  validateConfig
};
