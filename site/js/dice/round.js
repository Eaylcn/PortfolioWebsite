import {
  foldMultiplier,
  fullMask,
  nextMultiplier,
  optionsForRoll,
  safeTileCount,
  tileBit,
  uncappedNextMultiplier,
  validateConfig
} from "./rules.js";
class Round {
  config;
  mineMask;
  closedMask = 0;
  closes = 0;
  /** Cash-out multiplier now; equals rtp (not cashable) before the first close. */
  multiplier;
  status = "awaiting_roll";
  lastRoll = null;
  options = [];
  bustReason = null;
  winReason = null;
  foldValue = 0;
  constructor(config, rng) {
    validateConfig(config);
    this.config = config;
    this.multiplier = config.rtp;
    this.mineMask = placeMines(config, rng);
  }
  /** Multiplier the player gets if the next roll + pick succeeds (shown before rolling). */
  get nextMultiplier() {
    return nextMultiplier(this.config, this.multiplier, this.closedMask);
  }
  get canCashOut() {
    return this.status === "awaiting_roll" && this.closes > 0;
  }
  roll(rng) {
    this.expect("awaiting_roll");
    const roll = [rng.int(6) + 1, rng.int(6) + 1];
    this.lastRoll = roll;
    this.options = optionsForRoll(this.closedMask, roll[0], roll[1], this.config.tileCount);
    if (this.options.length === 0) {
      this.bust("no_move");
    } else {
      this.status = "awaiting_pick";
    }
    return roll;
  }
  pick(tile) {
    this.expect("awaiting_pick");
    if (!this.options.includes(tile)) throw new Error(`tile ${tile} is not a legal pick`);
    if (this.mineMask & tileBit(tile)) {
      this.bust("mine");
      return;
    }
    const uncapped = uncappedNextMultiplier(this.config, this.multiplier, this.closedMask);
    this.multiplier = Math.min(uncapped, this.config.maxMultiplier);
    this.closedMask |= tileBit(tile);
    this.closes++;
    this.options = [];
    if (this.closes === safeTileCount(this.config)) {
      this.win("cleared");
    } else if (uncapped >= this.config.maxMultiplier) {
      this.win("max_win");
    } else {
      this.status = "awaiting_roll";
    }
  }
  cashOut() {
    if (!this.canCashOut) throw new Error("cannot cash out now");
    this.win("cash_out");
  }
  /** Folding is offered after a roll, instead of picking, once at least one tile is closed. */
  get canFold() {
    return this.config.foldFee !== void 0 && this.status === "awaiting_pick" && this.closes > 0;
  }
  /** What folding would pay right now, as a multiple of the bet. */
  get foldMultiplier() {
    return foldMultiplier(this.config, this.multiplier, this.closedMask);
  }
  fold() {
    if (!this.canFold) throw new Error("cannot fold now");
    this.foldValue = this.foldMultiplier;
    this.options = [];
    this.win("fold");
  }
  /** Payout as a multiple of the bet (0 when busted). Only meaningful once the round is over. */
  get payoutMultiplier() {
    if (this.status !== "cashed_out") return 0;
    return this.winReason === "fold" ? this.foldValue : this.multiplier;
  }
  get isOver() {
    return this.status === "busted" || this.status === "cashed_out";
  }
  bust(reason) {
    this.status = "busted";
    this.bustReason = reason;
    this.options = [];
  }
  win(reason) {
    this.status = "cashed_out";
    this.winReason = reason;
  }
  expect(status) {
    if (this.status !== status) throw new Error(`expected ${status}, round is ${this.status}`);
  }
}
function placeMines(config, rng) {
  const tiles = Array.from({ length: config.tileCount }, (_, i) => i + 1);
  let mask = 0;
  for (let i = 0; i < config.mines; i++) {
    const j = i + rng.int(tiles.length - i);
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    mask |= tileBit(tiles[i]);
  }
  return mask & fullMask(config.tileCount);
}
export {
  Round,
  placeMines
};
