// The opening shot follows the scroll, frame by frame; the clips play while they are on screen.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rise = document.querySelector('.rise');
const film = document.getElementById('film');
const pen = film.getContext('2d', { alpha: false });
const open = document.getElementById('open');
const count = document.getElementById('count');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Two takes of the same shot: a wide one, and a tall one for phones. The frames come in five packs, WebP files put
// end to end; each pack fills in the gaps between the ones before it, so scrolling works from the first pack on.
const TAKES = { w: 115, t: 58 };
const PACKS = [[8, 0], [8, 4], [4, 2], [4, 1], [4, 3]];   // every nth frame, starting at; made by tools/frames.mjs
let take = '';
let frames = [];
let shown = -1;
let at = 0;

function put(mine, i, src) {
  const img = new Image();
  img.onload = () => { mine[i] = img; shown = -1; };
  img.src = src;
}

async function load(name) {
  take = name;
  const mine = frames = new Array(TAKES[name]).fill(null);
  shown = -1;
  put(mine, 0, `assets/wmc/${name}.webp`);
  if (calm) return;
  for (let k = 0; k < PACKS.length && mine === frames; k++) {
    try {
      const pack = await (await fetch(`assets/wmc/${name}${k}.webp`)).arrayBuffer();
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
  const { clientWidth: w, clientHeight: h } = film;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  film.width = Math.round(w * dpr);
  film.height = Math.round(h * dpr);
  const want = w / h < .8 ? 't' : 'w';
  if (want !== take) load(want);
  shown = -1;
}

function draw(i) {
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
}

function tick() {
  const box = rise.getBoundingClientRect();
  document.body.classList.toggle('past', box.bottom < 40);
  if (box.bottom > 0) {
    const goal = calm ? 0 : clamp(-box.top / (box.height - innerHeight));
    at += (goal - at) * (Math.abs(goal - at) > .3 ? 1 : .16);
    draw(Math.round(clamp(at / .9) * (frames.length - 1)));
    const o = 1 - clamp((at - .1) / .14);
    open.style.opacity = o;
    open.style.visibility = o ? 'visible' : 'hidden';
    count.style.opacity = clamp((at - .76) / .12);
  }
  requestAnimationFrame(tick);
}
addEventListener('resize', size);
size();
tick();

const ICON = { stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>', go: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l16-9z"/></svg>' };
const seen = new IntersectionObserver(list => {
  for (const { target: v, isIntersecting } of list) {
    if (isIntersecting && !v.held) v.play().catch(() => {});
    else v.pause();
  }
}, { threshold: .35 });
for (const v of document.querySelectorAll('video')) {
  v.held = calm;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'halt';
  const face = () => { b.innerHTML = v.held ? ICON.go : ICON.stop; b.setAttribute('aria-label', v.held ? 'Play clip' : 'Pause clip'); };
  b.onclick = () => { v.held = !v.held; face(); v.held ? v.pause() : v.play().catch(() => {}); };
  face();
  v.after(b);
  seen.observe(v);
}

const more = document.querySelector('.more');
more.addEventListener('toggle', () => { more.querySelector('summary span').textContent = more.open ? 'Hide' : 'Show'; });
