// How the points version is set up. No bets, nobody takes a cut: a round is worth 100 points on average.
export const ROUNDS = 5;
export const BASE = 100;
export const settings = mines => ({
  tileCount: 12,
  mines,
  rtp: 1,                    // the original pays back 97%, this one everything
  maxMultiplier: Infinity,
  foldFee: 0,                // keeping your points after a roll is free here
});
