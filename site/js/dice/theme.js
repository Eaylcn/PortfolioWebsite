import { FillGradient } from "./canvas.js";
const FONT = '"Exo 2", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const NEON = {
  cyan: 5825023,
  indigo: 8227839,
  violet: 10775551,
  gold: 16765773,
  goldDeep: 16753951,
  green: 4063138,
  red: 16731501,
  white: 16777215
};
const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const STOPS = {
  open: { stops: [[0, "rgba(125,139,255,0.20)"], [1, "rgba(30,36,92,0.55)"]] },
  option: { stops: [[0, "rgba(255,211,77,0.30)"], [1, "rgba(92,58,10,0.55)"]] },
  closed: { stops: [[0, "rgba(61,255,162,0.38)"], [1, "rgba(6,74,50,0.70)"]] },
  mine: { stops: [[0, "rgba(255,77,109,0.16)"], [1, "rgba(70,12,32,0.60)"]] },
  mineHit: { stops: [[0, "rgba(255,110,130,0.95)"], [1, "rgba(160,16,48,0.95)"]] },
  die: { stops: [[0, "#ffffff"], [0.55, "#eef1ff"], [1, "#b9c3f5"]], diagonal: true }
};
const cache = /* @__PURE__ */ new Map();
function gradient(name) {
  let g = cache.get(name);
  if (!g) {
    const { stops, diagonal } = STOPS[name];
    g = new FillGradient({
      start: { x: 0, y: 0 },
      end: diagonal ? { x: 1, y: 1 } : { x: 0, y: 1 },
      colorStops: stops.map(([offset, color]) => ({ offset, color }))
    });
    cache.set(name, g);
  }
  return g;
}
export {
  FONT,
  NEON,
  gradient,
  reducedMotion
};
