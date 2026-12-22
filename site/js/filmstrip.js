// A shot that follows the scroll, frame by frame, drawn on a canvas.
// The frames come in five packs, WebP files put end to end; each pack fills in the gaps between the ones before it,
// so scrolling works from the first pack on. Made by tools/frames.mjs.
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const PACKS = [[8, 0], [8, 4], [4, 2], [4, 1], [4, 3]];   // every nth frame, starting at

// film: the canvas. base: the folder. takes: how many frames the wide take (w) and the tall one for phones (t) have.
export function filmstrip(film, base, takes) {
  const pen = film.getContext('2d', { alpha: false });
  let take = '', frames = [], shown = -1, begun = false;

  function put(mine, i, src) {
    const img = new Image();
    img.onload = () => { mine[i] = img; shown = -1; };
    img.src = src;
  }

  async function load(name) {
    take = name;
    const mine = frames = new Array(takes[name]).fill(null);
    shown = -1;
    put(mine, 0, `${base}/${name}.webp`);
    if (calm) return;
    for (let k = 0; k < PACKS.length && mine === frames; k++) {
      try {
        const pack = await (await fetch(`${base}/${name}${k}.webp`)).arrayBuffer();
        const view = new DataView(pack);
        const [step, from] = PACKS[k];
        // A WebP file says in bytes 4 to 7 how long the rest of it is.
        for (let i = from, p = 0; p < pack.byteLength; i += step) {
          const end = p + 8 + view.getUint32(p + 4, true);
          put(mine, i, URL.createObjectURL(new Blob([pack.slice(p, end)], { type: 'image/webp' })));
          p = end;
        }
      } catch { /* The frames that did arrive are enough. */ }
    }
  }

  function size() {
    if (!begun) return;
    const { clientWidth: w, clientHeight: h } = film;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    film.width = Math.round(w * dpr);
    film.height = Math.round(h * dpr);
    const want = w / h < .8 ? 't' : 'w';
    if (want !== take) load(want);
    shown = -1;
  }
  addEventListener('resize', size);

  return {
    start() { if (!begun) { begun = true; size(); } },
    // p: how far into the shot, 0 to 1
    draw(p) {
      const i = Math.round(clamp(p) * (frames.length - 1));
      let best = -1;
      for (let d = 0; d < frames.length && best < 0; d++) {
        if (frames[i - d]) best = i - d;
        else if (frames[i + d]) best = i + d;
      }
      if (best < 0 || best === shown) return;
      shown = best;
      const img = frames[best];
      const s = Math.max(film.width / img.naturalWidth, film.height / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      pen.drawImage(img, (film.width - w) / 2, (film.height - h) / 2, w, h);
    },
  };
}
