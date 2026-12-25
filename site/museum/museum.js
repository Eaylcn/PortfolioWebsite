// The museum page: opens the objects one after the other, keeps their style in step, writes the part lists and switches the language.
import { openRoom } from './viewer.js';
import { STORY } from './story.js';
import { buildStaff } from './staff.js';
import { buildMachine } from './machine.js';
import { buildBow } from './bow.js';
import { buildScythe } from './scythe.js';
import { BOW, MACHINE, STAFF, SCYTHE, UI } from './texts.js';
import { lang, onLang, say, setLang } from './lang.js';

const pieces = { machine: [buildMachine, MACHINE], staff: [buildStaff, STAFF], bow: [buildBow, BOW], scythe: [buildScythe, SCYTHE], styles: [buildStaff, STAFF] }, rooms = {};
const acts = [...document.querySelectorAll('.act')]; let style = Math.min(2, Math.max(0, +(new URLSearchParams(location.search).get('style') || 0) || 0));
for (const a of acts) a.style.setProperty('--steps', STORY[a.dataset.room].length);
const open = (key) => (key in rooms ? rooms[key] : (rooms[key] = openRoom(document.querySelector(`.act[data-room=${key}]`), ...pieces[key], STORY[key], style)));
// the one you look at first, the others while nothing else is going on, so scrolling never waits for them
const inView = (a) => { const r = a.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, queue = acts.map((a) => a.dataset.room).sort((a, b) => inView(document.getElementById(b)) - inView(document.getElementById(a)));
const nextUp = () => { const key = queue.shift(); if (!key) return; open(key); (window.requestIdleCallback || setTimeout)(nextUp, { timeout: 900 }); }; nextUp();
const doors = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { doors.unobserve(e.target); open(e.target.dataset.room); } }, { rootMargin: '300px' }); for (const a of acts) doors.observe(a);

// pick a style anywhere and the whole museum follows
const uses = [...document.querySelectorAll('[data-use]')];
const setStyle = (i) => { style = i; for (const r of Object.values(rooms)) r?.setStyle(i); for (const b of uses) b.setAttribute('aria-pressed', +b.dataset.use === i); };
document.addEventListener('style', (e) => setStyle(e.detail)); for (const b of uses) b.addEventListener('click', () => setStyle(+b.dataset.use)); setStyle(style);

document.getElementById('lang').addEventListener('click', () => setLang(lang() === 'tr' ? 'en' : 'tr'));
onLang(() => {
  document.title = say(['Museum by Emir Ata Yalçın', 'Müze, Emir Ata Yalçın']);
  for (const list of document.querySelectorAll('.every')) {
    const key = list.dataset.for, texts = pieces[key][1]; list.replaceChildren();
    for (const [name, m] of Object.entries(texts.parts)) {
      const li = document.createElement('li'), h = document.createElement('h4'), b = document.createElement('button'), add = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; li.append(p); };
      b.type = 'button'; b.className = 'plain'; b.textContent = say(m.name); b.title = say(UI.show); b.addEventListener('click', () => open(key)?.show(name)); h.append(b); li.append(h); add('what', say(m.what)); add('', say(m.why)); add('', say(m.choice)); list.append(li);
    }
  }
});

// which chapter are you in
let here = null; const links = [...document.querySelectorAll('.top nav a[href^="#"]')], mark = () => { let now = null; for (const a of links) { const t = document.querySelector(a.hash); if (t && t.getBoundingClientRect().top < innerHeight * 0.5) now = a; } for (const a of links) a === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); if (now !== here) { here = now; const n = now?.closest('nav'); n?.scrollTo({ left: now.offsetLeft - n.offsetLeft - n.clientWidth / 3, behavior: 'smooth' }); } };
addEventListener('scroll', mark, { passive: true }); mark();
window.__museum = { rooms, open, pieces: Object.keys(pieces), texts: (k) => pieces[k][1], names: (k, l = 0) => Object.fromEntries(Object.entries(pieces[k][1].parts).map(([n, m]) => [n, m.name[l]])) }; // used by the picture and test tools
