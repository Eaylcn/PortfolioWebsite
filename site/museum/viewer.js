// One object, pinned to the screen. Scrolling tells its story; at the end it is yours to turn, use and take apart.
// Drag: turn. Pinch or ctrl + wheel: zoom. Click: look at a part. The page itself always scrolls normally.
import { createEngine } from './engine.js';
import { STYLES } from './styles.js';
import { STYLE_NAMES, UI } from './texts.js';
import { onLang, say } from './lang.js';
import { smooth } from './kit.js';

const node = (tag, cls = '', parent = null) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
const near = (a, b, speed, dt) => a + (b - a) * (1 - Math.exp(-dt * speed)), mix = (a, b, k) => a + (b - a) * k, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function openRoom(act, build, texts, story, style = 0) {
  const room = act.querySelector('.room'), says = [...room.querySelectorAll('.say')], canvas = node('canvas'); room.prepend(canvas); canvas.setAttribute('role', 'img');
  let S; try { S = createEngine(canvas, build); } catch (e) { canvas.remove(); act.classList.add('plainly'); const p = node('p', 'sorry', room); onLang(() => (p.textContent = say(UI.noGL))); return null; }
  const { D, piece } = S, F = piece.frame, own = story.at(-1).see === 'free', last = story.length - 1, start = piece.start || 0; D.turn = start;
  const spots = own ? (texts.spots || []).map((name) => { const b = node('button', 'spot', room), i = node('span', '', b); b.type = 'button'; onLang(() => (i.textContent = say(texts.parts[name].name))); b.addEventListener('click', () => select(name)); return { name, b, x: 0, y: 0, fast: 99, there: false, missed: 0, shown: false }; }) : [], tag = node('div', 'tag', room); tag.setAttribute('aria-hidden', 'true');
  const card = node('aside', 'card', room), bar = node('div', 'bar', room); card.hidden = true; card.setAttribute('aria-live', 'polite');
  let taught = false, asking = 0, checked = 0, frozen = false, visible = false, awake = false, wantApart = 0, openNow = 0, wantZoom = 1, zoom = 1, wantTurn = start, wantTilt = 0.06, turn = start, tilt = 0.06, before = 0, first = true, free = false, p = 0, step = -1, since = 0, count = 0;

  // ---- framing. Buttons and the card count as covered space
  const K = { h: F.whole.h, x: F.whole.x, y: F.whole.y };
  function yours() { // when you hold it: the whole piece, the piece apart, or one part
    const w = room.clientWidth, h = room.clientHeight, e = w / h, slim = e < 1, a = openNow, flat = h < 500, low = bar.offsetHeight + (flat ? 14 : 30), high = slim ? 138 : flat ? 46 : 70, lerp = (k) => mix(F.whole[k], F.apart[k], a);
    if (D.selected) { const { centre, size } = S.placeOf(D.selected), over = slim && !card.hidden ? card.offsetHeight + 10 : 0, room_ = Math.max(160, h - low - over - high), side = !slim && !card.hidden ? card.offsetWidth + 24 : 0, tall = Math.max(size * 2.5 * (h / room_), (size * 2.5) / Math.max(0.2, (w - side) / h), 1.7) / zoom; return { tall, x: centre.x + (side / 2 / h) * tall, y: centre.y - ((low + over - high) / 2 / h) * tall }; }
    const tall = Math.max(lerp('h') * (h / Math.max(200, h - low - high)), (slim ? lerp('narrow') : lerp('w')) / e) / zoom, k = Math.min(1, Math.max(0, (zoom - 1) / 1.2)), n = F.near;
    return { tall, x: mix(lerp(slim ? 'xNarrow' : 'x'), mix(n[0], n[2], a), k), y: mix(lerp('y'), mix(n[1], n[3], a), k) - (tall * (low - high)) / h / 2 };
  }
  function told(q) { // while the page tells the story: text on the left or on top, the piece in the space that is left
    if (q.see === 'free') return { ...yours(), turn, tilt: tilt + 0.12 * openNow, apart: openNow };
    const w = room.clientWidth, h = room.clientHeight, e = w / h, slim = e < 1, f = q.see === 'apart' ? F.apart : F.whole, [x, y, hh, ww] = Array.isArray(q.see) ? q.see : [slim ? f.xNarrow : q.see === 'apart' ? f.x : f.middle ?? f.xNarrow, f.y, f.h, f.narrow];
    const tall = slim ? Math.max((q.phone || hh) / 0.57, ww / e / 0.94) : Math.max(hh / 0.86, ww / e / (q.clear ? 0.98 - q.clear : 2 * Math.min(q.at, 1 - q.at) + 0.06)), at = q.clear ? Math.max(q.at, q.clear + ww / (2 * tall * e)) : q.at; return { tall, x: slim ? x + (q.aside || 0) : x - (at - 0.5) * tall * e, y: slim ? y + (q.under ? -0.1 : 0.165) * tall : y + 0.02 * tall, turn: (q.turn || 0), tilt: q.tilt ?? 0.06, apart: q.apart || 0 };
  }
  function fit() { if (!awake) return; const dpr = Math.min(devicePixelRatio || 1, room.clientWidth < 700 ? 2 : 1.75); S.resize(Math.round(room.clientWidth * dpr), Math.round(room.clientHeight * dpr)); first = true; }
  const place = () => Math.min(last, Math.max(0, -act.getBoundingClientRect().top / room.clientHeight));

  // ---- buttons
  const group = (key, list) => { const g = node('div', 'set', bar); g.setAttribute('role', 'group'); onLang(() => g.setAttribute('aria-label', say(UI[key]))); return list.map(([label, go]) => { const b = node('button', '', g); b.type = 'button'; onLang(() => (b.textContent = say(typeof label === 'function' ? label() : label))); b.addEventListener('click', go); return b; }); };
  const press = (list, n) => list.forEach((b, k) => b.setAttribute('aria-pressed', k === n)), M = texts.modes; let styleB = [], modeB = [], apartB;
  if (own) {
    styleB = group('style', STYLES.map((s, i) => [STYLE_NAMES[s.id], () => room.dispatchEvent(new CustomEvent('style', { detail: i, bubbles: true }))]));
    modeB = group(M.group, M.names.map((n, i) => [n, () => go(i)]));
    apartB = group('view', [...(texts.fire ? [[texts.fire, () => go(D.mode)]] : []), [() => (wantApart ? UI.together : UI.apart), () => apart()]]).at(-1);
  }
  onLang(() => { const tip = say(matchMedia('(pointer: coarse)').matches ? UI.touch : UI.hint); canvas.setAttribute('aria-label', `${say(texts.label)}.${own ? ` ${tip}` : ''}`); const h = room.querySelector('.turnme'); if (h) h.textContent = tip; if (D.selected) select(D.selected); });
  new ResizeObserver(() => room.style.setProperty('--bar', `${bar.offsetHeight + 14}px`)).observe(bar); new ResizeObserver(fit).observe(room);

  // a new style slides in over the old one
  let slide = 1, asked = style;
  function setStyle(i, now = !visible || calm) { press(styleB, i); asked = i; if (!now && !S.can(i)) return; room.dataset.look = STYLES[i].id; room.style.setProperty('--page', STYLES[i].page); if (!own || i === (slide < 1 ? D.next : D.style)) return; if (slide < 1) D.style = D.next; D.next = i; slide = now ? 1 : 0; if (now) D.style = i; }
  function go(i) { if (wantApart) apart(false); if (D.selected) select(null); piece.trigger(D, i); if (M.keep) press(modeB, D.mode); }
  function apart(on = !wantApart) { wantApart = on ? 1 : 0; apartB.setAttribute('aria-pressed', !!on); apartB.textContent = say(on ? UI.together : UI.apart); }
  const names = Object.keys(texts.parts);
  function select(name) {
    if (name) taught = true; over(null);
    D.selected = name && texts.parts[name] ? name : null; card.hidden = !D.selected; room.classList.toggle('reading', !!D.selected); if (!D.selected) return; const m = texts.parts[name]; card.replaceChildren(); wantZoom = 1;
    const x = node('button', 'shut', card); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', say(UI.close)); x.addEventListener('click', () => select(null));
    node('h3', '', card).textContent = say(m.name); node('p', '', card).textContent = say(m.what); for (const k of ['why', 'choice']) { node('h4', '', card).textContent = say(UI[k]); node('p', '', card).textContent = say(m[k]); }
    const n = node('button', 'plain', card); n.type = 'button'; n.textContent = say(UI.next); n.addEventListener('click', () => { if (!wantApart) apart(true); select(names[(names.indexOf(name) + 1) % names.length]); card.querySelector('.plain').focus({ preventScroll: true }); }); card.scrollTop = 0;
  }
  function show(name, open = true) { scrollTo({ top: scrollY + act.getBoundingClientRect().top + last * room.clientHeight, behavior: 'instant' }); p = last; free = true; room.classList.add('free'); if (open) apart(true); select(name); }
  function release() { if (D.selected) select(null); if (wantApart) apart(false); wantZoom = 1; wantTilt = 0.06; wantTurn = start; }

  // ---- what can be clicked: dots on a few parts until you have opened one, and the name of whatever is under the mouse
  function over(name) { canvas.classList.toggle('over', !!name); tag.classList.toggle('on', !!name); if (name) tag.textContent = say(texts.parts[name].name); }
  function dots(now, dt) {
    const w = room.clientWidth, h = room.clientHeight, live = free && !taught && !wantApart && openNow < 0.02; if (!spots.length) return;
    if (live && now - checked > 110) { checked = now; const q = spots[asking++ % spots.length], seen = q.x > 0 && q.x < 1 && q.y > 0 && q.y < 1 && S.partAt(q.x, q.y) === q.name; q.missed = seen ? 0 : q.missed + 1; q.there = seen || (q.there && q.missed < 2); } // behind something else: no dot
    for (const q of spots) { // a dot on something that rushes past only gets in the way, so it waits until the part slows down
      if (live) { const [x, y] = S.onScreen(q.name), v = Math.hypot((x - q.x) * w, (y - q.y) * h) / Math.max(dt, 0.008); q.fast = near(q.fast, v, 6, dt); q.x = x; q.y = y; q.b.style.translate = `${(x * w).toFixed(1)}px ${(y * h).toFixed(1)}px`; q.b.classList.toggle('left', x * w > w - 170); }
      const show = live && q.there && q.fast < 90; if (show !== q.shown) { q.shown = show; q.b.classList.toggle('on', show); }
    }
    const up = spots.filter((q) => q.shown), turnOf = up[Math.floor(now / 2200) % up.length]; for (const q of spots) q.b.classList.toggle('named', q === turnOf && !calm);
  }

  // ---- hands
  const fingers = new Map(); let gap = 0, moved = 0, downX = 0, downY = 0, look = 0, mouse = null;
  // a finger is wider than a wire: if there is nothing right under it, look around it
  const touched = (e) => { const r = canvas.getBoundingClientRect(), [x, y] = at(e); for (const d of e.pointerType === 'mouse' ? [0, 5] : [0, 7, 15]) for (let k = 0; k < (d ? 8 : 1); k++) { const u = x + (Math.cos((k * Math.PI) / 4) * d) / r.width, v = y + (Math.sin((k * Math.PI) / 4) * d) / r.height, name = u > 0 && u < 1 && v > 0 && v < 1 && S.partAt(u, v); if (name) return name; } return null; };
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  canvas.addEventListener('pointerdown', (e) => { if (e.button || !free) return; canvas.setPointerCapture(e.pointerId); if (!fingers.size) { moved = 0; downX = e.clientX; downY = e.clientY; } else moved = 99; fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.classList.add('held'); gap = 0; over(null); });
  canvas.addEventListener('pointermove', (e) => {
    const o = fingers.get(e.pointerId); if (!o) { if (e.pointerType === 'mouse') { mouse = at(e); tag.style.translate = `${mouse[0] * room.clientWidth}px ${mouse[1] * room.clientHeight}px`; tag.classList.toggle('left', mouse[0] > 0.7); } return; } const dx = e.clientX - o[0], dy = e.clientY - o[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size > 1) { const [a, b] = [...fingers.values()], m = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) wantZoom = Math.min(3.4, Math.max(0.7, wantZoom * (m / gap))); gap = m; return; }
    moved = Math.max(moved, Math.hypot(e.clientX - downX, e.clientY - downY)); if (moved < 6) return; const k = 3 / Math.min(room.clientWidth, room.clientHeight); wantTurn += dx * k; if (e.pointerType === 'mouse') wantTilt = Math.min(1.1, Math.max(-0.9, wantTilt + dy * k));
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (fingers.size) return; canvas.classList.remove('held'); if (n === 'pointerup' && moved < 6) select(touched(e)); });
  canvas.addEventListener('pointerleave', () => { mouse = null; over(null); });
  canvas.addEventListener('click', (e) => { if (free || !own || !visible) return; const name = touched(e); if (name) { turn = D.turn; tilt = D.tilt; show(name, false); } }); // clicked while the story is still being told: go straight to that part
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey || !free) return; e.preventDefault(); wantZoom = Math.min(3.4, Math.max(0.7, wantZoom * Math.exp(-e.deltaY * 0.01))); }, { passive: false });
  room.addEventListener('keydown', (e) => { if (e.key === 'Escape' && D.selected) select(null); });
  act.querySelector('.try')?.addEventListener('click', () => scrollTo({ top: scrollY + act.getBoundingClientRect().top + last * room.clientHeight, behavior: calm ? 'auto' : 'smooth' }));

  function tick(now) {
    if (!visible) { before = 0; return; } requestAnimationFrame(tick); if (frozen) return;
    const dt = Math.min(0.05, (now - (before || now)) / 1000); if (!before) p = place(); before = now; if (!calm) D.time += dt;
    p = calm ? Math.round(place()) : near(p, place(), 9, dt); if (Math.abs(p - place()) < 0.0005) p = place();
    const i = Math.min(last - 1, Math.floor(p)), k = smooth(0.2, 0.86, p - i), here = Math.round(p), still = Math.abs(p - here) < 0.22;
    says.forEach((el, j) => { const d = p - j, o = 1 - smooth(0.2, 0.42, Math.abs(d)); el.style.opacity = o; el.style.visibility = o < 0.01 ? 'hidden' : 'visible'; el.style.translate = `0 ${(-d * 90).toFixed(1)}px`; });
    const mine = own && p > last - 0.25; if (mine !== free) { free = mine; room.classList.toggle('free', free); if (!free) release(); }
    // things that happen by themselves while you read
    if (here !== step) { step = here; since = 0; count = 0; } const q = story[step]; if (still) { since += dt; if (q.go && !calm && (count ? since > q.every : since > 0.15)) { piece.trigger(D, q.go[count % q.go.length]); count++; since = 0; } }
    if (free && M.keep) press(modeB, D.mode);

    turn = near(turn, wantTurn, 9, dt); tilt = near(tilt, wantTilt, 9, dt); zoom = near(zoom, wantZoom, 9, dt); const f = wantApart - openNow; openNow = Math.abs(f) < 0.001 ? wantApart : openNow + f * (1 - Math.exp(-dt * 5));
    const a = told(story[i]), b = told(story[i + 1]), v = {}; for (const n in a) v[n] = n === 'tall' ? Math.exp(mix(Math.log(a[n]), Math.log(b[n]), k)) : mix(a[n], b[n], k); D.turn = v.turn; D.tilt = v.tilt; D.apart = v.apart < 0.001 ? 0 : v.apart;
    const g = first ? 1 : free ? 1 - Math.exp(-dt * 7) : 1 - Math.exp(-dt * 16); K.h += (v.tall - K.h) * g; K.x += (v.x - K.x) * g; K.y += (v.y - K.y) * g; first = false; D.height = K.h; D.middle.set(K.x, K.y, 0);
    const e = room.clientWidth / room.clientHeight; D.reach = Math.max(1.9, (K.x + (e < 1 ? 0.24 : 0.33) * K.h * e) / Math.max(0.5, Math.cos(D.turn)));
    if (!own) { D.style = story[i].look; D.next = story[i + 1].look; D.wipe = S.can(D.next) ? k : 0; room.dataset.look = STYLES[k > 0.5 ? D.next : D.style].id; } else if (slide < 1) { slide = Math.min(1, slide + dt / 0.75); D.wipe = smooth(0, 1, slide); if (slide === 1) { D.style = D.next; D.wipe = 0; } } else D.wipe = 0;
    if (own && slide === 1 && asked !== D.style && S.can(asked)) setStyle(asked);
    piece.act(D, dt, D.apart < 0.02, calm); if (piece.can) modeB.forEach((b, i) => { const off = !piece.can(i); if (b.disabled !== off) b.disabled = off; }); if (S.can(D.style)) { S.draw(); room.classList.add('live'); }
    dots(now, dt); if (own && mouse && !fingers.size && now - look > 90) { look = now; over(free || still ? S.partAt(...mouse) : null); }
  }
  // far away it gives its memory back
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible === was) return; awake = visible; if (visible) { fit(); before = 0; requestAnimationFrame(tick); } else S.resize(4, 4); }, { rootMargin: '120px' }).observe(room);
  D.style = D.next = own ? style : 0; setStyle(style, true); S.resize(4, 4); S.warm(D.style);

  return {
    setStyle, can: S.can, piece, place: S.placeOf, select, apart, go, names, room, act, last, state: () => ({ ...D, middle: D.middle.toArray() }), isFree: () => free,
    show, onScreen: S.onScreen, partAt: S.partAt,
    // for the picture tool: freezes one moment, draws it twice as large and scales it down
    shoot({ w = 1600, h = 1000, times = 2, middle = [F.whole.x, F.whole.y, 0], type = 'image/png', quality = 0.86, ...set }) {
      frozen = true; Object.assign(D, { time: 1.3, apart: 0, turn: 0, tilt: 0.06, height: F.whole.h, selected: null, wipe: 0 }, set); D.middle.set(...middle); S.resize(w * times, h * times); S.draw();
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h); return c.toDataURL(type, quality).split(',')[1];
    },
    run(seconds, set = {}) { frozen = true; Object.assign(D, set); for (let t = 0; t < seconds; t += 1 / 60) { D.time += 1 / 60; piece.act(D, 1 / 60, true, false); } }, thaw() { frozen = false; fit(); },
    // a visible point of every part on screen, so a test can really click it
    where() { const all = new Map(), r = canvas.getBoundingClientRect(); for (const [name, x, y] of S.seen(170)) (all.get(name) || all.set(name, []).get(name)).push([r.left + x * r.width, r.top + y * r.height]); return [...all].map(([name, L]) => [name, ...L[L.length >> 1]]); },
  };
}
