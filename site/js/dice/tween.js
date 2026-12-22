import { reducedMotion } from "./theme.js";
/** Runs onUpdate(progress 0..1) on every frame for `duration` ms. With reduced motion it jumps to the end. */
function tween(app, duration, onUpdate) {
  if (reducedMotion) {
    onUpdate(1);
    app.wake();
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let elapsed = 0;
    const tick = (ticker) => {
      elapsed += ticker.deltaMS;
      const t = Math.min(elapsed / duration, 1);
      onUpdate(t);
      if (t >= 1) {
        app.ticker.remove(tick);
        resolve();
      }
    };
    app.ticker.add(tick);
  });
}
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};
export {
  easeOutBack,
  easeOutCubic,
  tween
};
