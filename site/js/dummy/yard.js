// The second thing on the home page: a fight that gets built while you scroll, and then you can play it.
// It borrows the roof, the character, the camera and the canvas of the level. main.js decides which of the two is on.
import * as THREE from 'three';
import { liftHeight } from '../game.js';
import { seg, ease } from '../kit.js';
import { DEFAULTS, WEAPONS, DUMMIES, copy, fight, guardOf, hit, table, windup } from './rules.js';
import { NAMES, WEAPON_ROWS, DUMMY_ROWS, rowsOf, label, about } from './numbers.js';
import { Bits, Dummy, loadGear } from './gear.js';
import { Fighter, REACH, ASIDE, FLIGHT } from './fighter.js';

const { clamp, lerp, degToRad } = THREE.MathUtils;
const SPOTS = { plain: 1.2, armored: 4.3, cloaked: 7.4 }; // where the dummies stand on the roof
const STRAW = [0xe0b558, 0xc9963c, 0xf0d58a];
const CHIPS = [0xffffff, 0xd9d9d6, 0xbdbdba]; // what flies off a grey box
const SPARKS = [0x9dbcff, 0x5f8dff, 0xe0b558];
const NOBALLS = new Set([0, 1, 2, 3, 4]);

/* One timeline, U, from 0 to 7. One unit is one --beat of scrolling. */
const END = 7;
const STEPS = [['Hit', 0, 0.9], ['Luck', 1.35, 1.95], ['Armor', 2.55, 3.2], ['Weapons', 3.75, 4.2], ['Art', 5.35, 6.3], ['Play', 6.6, END]];
// From when on the character hits which dummy with what. No luck in the first part.
const SCRIPT = [[-1, 'sword', 'plain', 0], [1.35, 'sword', 'plain', 1], [2.6, 'sword', 'armored', 0], [3.8, 'axe', 'armored', 0], [4.25, 'spell', 'armored', 0], [4.75, 'spell', 'cloaked', 0], [5.3, 'axe', 'cloaked', 0], [6.6, 'sword', 'plain', 1]];
const RISE = { plain: [-1, 0], armored: [2.2, 2.6], cloaked: [4.3, 4.7] }; // when each dummy comes out of the floor
const SHOTS = [ // moment, yaw, pitch, how far back
  [0, 17, 8, 1], [1.4, 8, 6, 0.95], [2.8, 2, 6, 1], [4, -7, 6, 1], [5.2, -13, 8, 1.1], [5.95, -21, 13, 2.5], [6.35, -10, 9, 1.8], [6.8, 9, 6, 1], [END, 9, 6, 1],
];

export function createYard({ stage, renderer, scene, camera, world, view, screen, calm, touch, hush }) {
  const $ = s => stage.querySelector(s);
  const $$ = s => [...stage.querySelectorAll(s)];
  const pin = $('.pin');
  const ui = $('.ui');
  const hud = $('.hud');
  const set = copy(DEFAULTS); // the numbers of whoever plays
  const mine = copy(DEFAULTS); // the numbers while scrolling
  let mode = 'watch';
  const rules = () => (mode === 'play' ? set : mine);
  let weapon = 'sword';
  let target = 'plain';
  let ready = false;
  let live = false;
  if (touch) $('.keys').textContent = 'Hold the button to keep hitting';

  /* ---------- the table: how long every weapon needs for every dummy ---------- */
  const grid = $('.odds table');
  grid.insertAdjacentHTML('beforeend', `<thead><tr><td></td>${WEAPONS.map((w, i) => `<th scope="col"><button type="button" data-w="${w}" title="Key ${i + 1}">${NAMES[w]}</button></th>`).join('')}</tr></thead>
    <tbody>${DUMMIES.map(d => `<tr><th scope="row"><button type="button" data-d="${d}">${NAMES[d]}</button></th>${WEAPONS.map(w => `<td><button type="button" data-w="${w}" data-d="${d}"></button></td>`).join('')}</tr>`).join('')}</tbody>`);
  grid.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    choose(b.dataset.w || weapon, b.dataset.d || target);
    if (e.detail) b.blur();
  });

  // Swaps the weapon or walks to another dummy.
  function pick(w, d) {
    if (w === weapon && d === target) return false;
    const [was, wasAt] = [weapon, target];
    weapon = w;
    target = d;
    stopSwing();
    const full = rules();
    if (wasAt !== d) for (const o of Object.values(dummies)) if (o.kind !== d && !o.down) { o.share = 1; o.hp = full[o.kind].health; }
    if (wasAt === d && was !== w && dummies[d] && !dummies[d].down) { dummies[d].share = 1; dummies[d].hp = full[d].health; }
    clock = null;
    forget();
    return true;
  }
  function choose(w, d) {
    if (!pick(w, d)) return;
    buildRows();
    read();
  }

  /* ---------- the panel ---------- */
  const panel = $('.panel');
  let active = ['sword', 'damage'];
  function buildRows() {
    $('.rows').innerHTML = [[weapon, WEAPON_ROWS, NAMES[weapon]], [target, DUMMY_ROWS, `${NAMES[target]} dummy`]].map(([id, list, name]) => `<section><h3>${name}</h3>${list.map(p => `
      <div class="row" data-of="${id}" data-id="${p.id}"><label for="y-${p.id}">${label(p, id)} <output id="yo-${p.id}"></output></label>
      <div class="slide"><i style="--at:${(DEFAULTS[id][p.id] - p.min) / (p.max - p.min)}"></i><input type="range" id="y-${p.id}" min="${p.min}" max="${p.max}" step="${p.step}" aria-describedby="y-what"></div></div>`).join('')}</section>`).join('');
    for (const r of $$('.row')) {
      const el = r.querySelector('input');
      const { of, id } = r.dataset;
      el.addEventListener('input', () => {
        set[of][id] = +el.value;
        if (id === 'health') for (const d of Object.values(dummies)) if (d.kind === of) d.hp = Math.max(1, Math.round(d.share * set[of].health));
        clock = null;
        forget();
        explain(of, id);
        read();
      });
      el.addEventListener('focus', () => explain(of, id));
      el.addEventListener('pointerup', () => el.blur());
      r.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !e.buttons) explain(of, id); });
    }
    explain(rowsOf(active[0]) === WEAPON_ROWS ? weapon : target, active[1]);
  }
  function explain(of, id) {
    active = [of, id];
    const p = rowsOf(of).find(q => q.id === id);
    $('.what').textContent = about(p, of);
    $('.ask').textContent = `Why ${p.show(DEFAULTS[of][id]).split(',')[0]}?`;
    $('.because').textContent = p.why[of];
    for (const r of $$('.row')) r.classList.toggle('on', r.dataset.id === id);
  }
  $('.ask').onclick = () => {
    const on = $('.because').hidden;
    $('.because').hidden = !on;
    $('.ask').setAttribute('aria-expanded', on);
    $('.ask').blur();
  };
  $('.reset').onclick = () => {
    Object.assign(set, copy(DEFAULTS));
    for (const d of Object.values(dummies)) d.hp = Math.max(1, Math.round(d.share * set[d.kind].health));
    clock = null;
    forget();
    read();
  };
  panel.addEventListener('submit', e => e.preventDefault());

  const changed = id => Object.keys(DEFAULTS[id]).some(k => set[id][k] !== DEFAULTS[id][k]);
  const sec = v => (v < 99.95 ? v.toFixed(1) : `${Math.round(v)}`);
  function verdict(t) {
    const wins = Object.fromEntries(WEAPONS.map(w => [w, DUMMIES.filter(d => t[d].best.includes(w))]));
    const unused = WEAPONS.filter(w => !wins[w].length);
    const king = WEAPONS.find(w => wins[w].length === 3);
    const low = w => NAMES[w].toLowerCase();
    if (king && unused.length) return [`The ${low(king)} is the fastest against everything now. Nobody would pick anything else.`, true];
    if (unused.length) return [`Nobody needs the ${unused.map(low).join(' or the ')} any more. Something else is always faster.`, true];
    return ['Every weapon is the fastest against one dummy, and none of them against all three.', false];
  }
  function read() {
    for (const [id, list] of [[weapon, WEAPON_ROWS], [target, DUMMY_ROWS]]) for (const p of list) {
      $('#y-' + p.id).value = set[id][p.id];
      $('#yo-' + p.id).textContent = p.show(set[id][p.id]);
      $(`.row[data-of=${id}][data-id=${p.id}]`).classList.toggle('changed', set[id][p.id] !== DEFAULTS[id][p.id]);
    }
    const t = table(set);
    for (const b of grid.querySelectorAll('td button')) {
      const { w, d } = b.dataset;
      const best = t[d].best.includes(w);
      b.textContent = `${sec(t[d].cells[w].seconds)} s`;
      b.classList.toggle('best', best);
      b.setAttribute('aria-pressed', w === weapon && d === target);
      b.setAttribute('aria-label', `${NAMES[w]} against the ${NAMES[d].toLowerCase()} dummy, ${b.textContent}${best ? ', the fastest' : ''}`);
    }
    for (const b of grid.querySelectorAll('th button')) {
      const id = b.dataset.w || b.dataset.d;
      b.classList.toggle('changed', changed(id));
      b.setAttribute('aria-pressed', id === weapon || id === target);
    }
    $('.reset').disabled = !Object.keys(DEFAULTS).some(changed);
    const [text, bad] = verdict(t);
    $('.verdict').textContent = text;
    $('.verdict').classList.toggle('bad', bad);
    paintSigns();
  }

  /* ---------- the signs over the dummies ---------- */
  const stacked = () => innerWidth < 1100;
  const signs = Object.fromEntries(DUMMIES.map(d => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'sign away';
    el.tabIndex = -1;
    el.innerHTML = '<b></b><em></em><span class="bar"><i class="left"></i><i class="lucky"></i><i class="next"></i></span><small></small>';
    el.querySelector('b').textContent = NAMES[d];
    el.onclick = () => { if (mode === 'play') choose(weapon, d); };
    $('.signs').append(el);
    return [d, el];
  }));
  const note = {}; // what is said after a dummy breaks
  const forget = () => { for (const d of DUMMIES) note[d] = ''; };
  function paintSigns() {
    const now = rules();
    for (const d of DUMMIES) {
      const el = signs[d];
      const on = d === target;
      el.classList.toggle('on', on);
      const h = hit(now, weapon, d);
      const o = dummies[d];
      const full = now[d].health;
      const hp = o ? (o.down ? 0 : o.hp) : full;
      const luck = now[weapon].chance > 0 && h.crit !== h.normal;
      el.querySelector('em').textContent = on ? `${hp} of ${full}` : '';
      const share = v => `${clamp(v / full, 0, 1) * 100}%`;
      const next = Math.min(hp, h.normal);
      el.style.setProperty('--hp', share(hp));
      el.style.setProperty('--next', share(on ? next : 0));
      el.style.setProperty('--lucky', share(on ? (luck ? Math.min(hp, h.crit) : next) : 0));
      const stopped = h.raw - h.normal;
      const armor = guardOf(weapon) === 'armor';
      const lines = [`Next hit ${h.normal}${luck ? `, or ${h.crit} with luck` : ''}`];
      if (mode === 'play' && stacked()) { // the table may be scrolled away while you use the sliders, so the time goes in here
        const time = `reaks in ${sec(fight(now, weapon, d).seconds)} s`;
        lines.push(stopped > 0 ? `${armor ? 'Armor' : 'Resistance'} stops ${stopped}, b${time}` : `B${time}`);
      } else if (stopped > 0) lines.push(`${armor ? 'Armor' : 'Magic resistance'} stops ${stopped}`);
      else if (!armor && now[d].armor) lines.push('Armor doesn’t stop spells');
      else if (now[d][guardOf(weapon)]) lines.push(`It goes straight through the ${armor ? 'armor' : 'resistance'}`);
      el.querySelector('small').innerText = !on ? '' : note[d] || lines.join('\n');
    }
  }

  /* ---------- the dummies, the weapons and the character ---------- */
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const dummies = {};
  let fighter;
  const bits = new Bits();
  const orb = new THREE.Group();
  group.add(bits.mesh, orb);
  {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const shine = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    shine.addColorStop(0, 'rgba(90,140,255,.95)');
    shine.addColorStop(1, 'rgba(60,110,255,0)');
    g.fillStyle = shine;
    g.fillRect(0, 0, 64, 64);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
    halo.scale.setScalar(0.62);
    orb.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshBasicMaterial({ color: 0xe8f1ff, fog: false })), halo);
    orb.visible = false;
  }
  let asked = false;
  async function load() {
    if (asked) return;
    asked = true;
    try {
      const gear = await loadGear(renderer);
      for (const d of DUMMIES) {
        dummies[d] = Object.assign(new Dummy(d, SPOTS[d], gear), { hp: DEFAULTS[d].health });
        group.add(dummies[d].group);
      }
      fighter = new Fighter(world.runner, gear);
      group.add(fighter.trail.mesh);
      if (!live) fighter.rest();
      look = SPOTS[target];
      who.x = look - REACH[weapon];
      const was = group.visible;
      group.visible = true;
      const compiled = renderer.compileAsync(scene, camera);
      group.visible = was;
      await compiled;
      ready = true;
      $('.wait').hidden = true;
      $('.play').disabled = false;
    } catch (e) {
      console.error(e);
      $('.wait').textContent = 'The dummies could not be loaded, so you can’t play this one right now.';
    }
  }

  /* ---------- attacking ---------- */
  const who = { x: 0, z: 0, run: 0, face: Math.PI / 2, t: -1, windup: 0, every: 1, crit: false, weapon };
  const held = { key: false, button: false, mouse: false };
  let tapped = false; // a press shorter than a frame still counts
  const attack = () => (mode === 'play' ? held.key || held.button || held.mouse || tapped : !calm);
  let luck = 0; // while scrolling the lucky hits come in a fixed order: one in five
  let landed = false;
  let walk = null; // { from, to, t, long }
  let clock = null; // the fight being timed: { t, hits }
  let look = SPOTS.plain;
  let age = 0;
  let shake = 0;
  let idle = 0;
  const palm = new THREE.Vector3();
  const chest = new THREE.Vector3();

  function stopSwing() { who.t = -1; orb.visible = false; }
  function swing(over) {
    const w = rules()[weapon];
    who.t = over;
    who.every = 1 / w.rate;
    who.windup = windup(w.rate);
    who.crit = mode === 'play' ? Math.random() < w.chance : w.chance > 0 && weapon === 'sword' && lucky && ++luck % 5 === 2;
    landed = false;
    fighter.count++;
    if (!clock) note[target] = '';
  }
  let lucky = false;

  function land(d) {
    const now = rules();
    const h = hit(now, weapon, d.kind);
    const took = Math.min(d.hp, who.crit ? h.crit : h.normal);
    if (!clock) clock = { t: who.windup, hits: 0 };
    clock.hits++;
    note[d.kind] = '';
    d.hp -= took;
    d.share = d.hp / now[d.kind].health;
    const force = clamp(took / 90, 0.15, 1.4);
    d.knock(2.2 + force * 3.4);
    if (!calm) shake = Math.max(shake, 0.02 + force * 0.05 + (who.crit ? 0.06 : 0));
    const magic = weapon === 'spell';
    const stuff = art > 0.5 ? STRAW : CHIPS;
    bits.throw(d.x - 0.1, 1.3, (magic ? 12 : 5) + Math.round(force * 14) + (who.crit ? 12 : 0), magic ? SPARKS : stuff, 1.6 + force * 0.9);
    pop(took, who.crit, d);
    if (d.hp <= 0) {
      d.down = 1.7;
      d.speed += 3;
      bits.throw(d.x, 1.2, 34, stuff, 3);
      note[d.kind] = `Broke in ${clock.t.toFixed(1)} seconds, ${clock.hits} ${clock.hits === 1 ? 'hit' : 'hits'}.`;
      clock = null;
    }
    paintSigns();
  }

  /* ---------- numbers that jump off the dummy ---------- */
  const pops = [];
  function pop(value, big, d) {
    const el = document.createElement('span');
    el.textContent = value;
    el.className = big ? 'pop lucky' : 'pop';
    $('.pops').append(el);
    pops.push({ el, t: 0, x: d.x - 0.2, y: 1.42, z: 0.3, dx: (Math.random() - 0.7) * 0.8, lucky: big });
    if (pops.length > 14) pops.shift().el.remove();
  }
  const v3 = new THREE.Vector3();

  /* ---------- scrolling, captions and steps ---------- */
  const caps = $$('[data-from]').map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
  const stepBox = $('.steps');
  stepBox.innerHTML = STEPS.map(([n], i) => `<button type="button" data-i="${i}"><i></i>${n}</button>`).join('');
  const bars = $$('.steps i');
  stepBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) goTo(STEPS[b.dataset.i][2]); });
  let goal = 0;
  let U = 0;
  let art = 0;
  let bare = false; // grey boxes instead of the city
  let bareNow = 0;
  const travel = () => stage.offsetHeight - pin.offsetHeight;
  const readScroll = () => { goal = clamp((scrollY - stage.offsetTop) / travel(), 0, 1) * END; };
  const goTo = t => scrollTo({ top: stage.offsetTop + (t / END) * travel(), behavior: 'instant' });
  function paintText() {
    for (const c of caps) {
      const a = seg(U, c.from, c.from + 0.16) * (1 - seg(U, c.to - 0.16, c.to));
      c.el.style.opacity = a;
      c.el.style.transform = calm ? '' : `translateY(${(1 - seg(U, c.from, c.from + 0.2)) * 26 - seg(U, c.to - 0.2, c.to) * 26}px)`;
      c.el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
    }
    bars.forEach((b, i) => b.style.setProperty('--v', seg(U, STEPS[i][1], STEPS[i + 1]?.[1] ?? END)));
  }

  /* ---------- playing ---------- */
  function start() {
    if (!ready) return;
    goTo(END);
    readScroll();
    mode = 'play';
    pick('sword', 'plain');
    refill();
    Object.assign(held, { key: false, button: false, mouse: false });
    document.body.classList.add('playing');
    stage.classList.add('on');
    ui.hidden = hud.hidden = false;
    buildRows();
    read();
    document.activeElement?.blur();
  }
  function stop() {
    if (mode !== 'play') return;
    mode = 'watch';
    setBare(false);
    refill();
    document.body.classList.remove('playing');
    stage.classList.remove('on');
    ui.hidden = hud.hidden = true;
    paintSigns();
  }
  function refill() {
    for (const o of Object.values(dummies)) { o.share = 1; o.hp = rules()[o.kind].health; }
    clock = null;
    forget();
  }
  function setBare(on) {
    bare = on;
    $('.peel').setAttribute('aria-pressed', on);
    $('.peel').textContent = on ? 'Finished art' : 'Grey boxes';
  }
  $('.play').onclick = start;
  $('.stop').onclick = stop;
  $('.peel').onclick = () => { setBare(!bare); $('.peel').blur(); };

  /* ---------- input ---------- */
  const go = $('.hit');
  const press = k => { held[k] = true; tapped = true; };
  go.addEventListener('pointerdown', e => { e.preventDefault(); press('button'); go.setPointerCapture?.(e.pointerId); go.classList.add('down'); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) go.addEventListener(n, () => { held.button = false; go.classList.remove('down'); });
  go.addEventListener('contextmenu', e => e.preventDefault());
  go.addEventListener('click', e => { if (!e.detail) tapped = true; }); // keyboard and screen readers
  view.addEventListener('pointerdown', e => { if (mode === 'play' && e.pointerType === 'mouse' && e.button === 0) { press('mouse'); view.setPointerCapture(e.pointerId); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, () => { held.mouse = false; });
  addEventListener('keydown', e => {
    if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
    const on = document.activeElement;
    if (e.code === 'Escape') return stop();
    if (e.code === 'Space') {
      if (on?.matches?.('button, a, summary') && on !== go) return;
      e.preventDefault();
      if (!e.repeat) press('key');
      return;
    }
    const n = '123'.indexOf(e.key);
    if (e.key.length === 1 && n >= 0) return choose(WEAPONS[n], target);
    if (on?.type === 'range') return;
    const side = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 }[e.code];
    if (side) { const i = DUMMIES.indexOf(target) + side; if (DUMMIES[i]) choose(weapon, DUMMIES[i]); e.preventDefault(); }
  });
  addEventListener('keyup', e => { if (e.code === 'Space') held.key = false; });
  addEventListener('blur', () => Object.assign(held, { key: false, button: false, mouse: false }));

  /* ---------- taking over the roof, and giving it back ---------- */
  function enter() {
    live = true;
    group.visible = true;
    hush();
    readScroll();
    U = goal;
    lens = null;
    fighter?.wake();
    paintSigns();
  }
  function leave() {
    live = false;
    group.visible = false;
    fighter?.rest();
  }

  /* ---------- one frame ---------- */
  let lens = null; // where the subject sits on screen and how far away it is
  function step(dt) {
    age += dt;
    readScroll();
    U = calm || !dt ? goal : lerp(U, goal, 1 - Math.exp(-dt * 7));
    if (Math.abs(U - goal) < 0.0005) U = goal;
    if (mode === 'play') { if (goal < END - 0.35) stop(); else U = lerp(U, END, 1 - Math.exp(-dt * 5)); }
    bareNow = clamp(bareNow + (bare ? dt : -dt) / (calm ? 0.01 : 1.5), 0, 1);
    art = ease(seg(U, 6, 6.35)) * (1 - ease(seg(bareNow, 0.25, 0.8)));
    if (mode === 'watch') {
      const [, w, d, l] = SCRIPT.findLast(s => s[0] <= U);
      mine.sword.chance = l || U > 2 ? DEFAULTS.sword.chance : 0;
      if (Boolean(l) !== lucky) { lucky = Boolean(l); luck = 0; refill(); paintSigns(); }
      if (pick(w, d)) paintSigns();
    }
    if (ready) act(dt);

    /* camera: the chosen dummy sits in the middle of what the text and the panel leave free */
    const { W, H } = screen;
    const tall = stacked();
    const upright = W / H < 1;
    look = lerp(look, SPOTS[target], dt ? 1 - Math.exp(-dt * 4.5) : 1);
    let left = 0;
    let right = W;
    let high = 0.08; // how far below the middle it stands, as a share of the screen
    if (mode === 'play') {
      if (tall) high = -0.17;
      else { left = $('.side').offsetLeft + $('.side').offsetWidth; right = panel.offsetLeft; }
    } else if (upright) high = 0.18;
    else left = Math.min(caps[0].el.offsetLeft + caps[0].el.offsetWidth, W * 0.44);
    const k = Math.max(1, SHOTS.findIndex(s => s[0] >= U));
    const [a, b] = [SHOTS[k - 1], SHOTS[k]];
    const u = ease(seg(U, a[0], b[0]));
    const [, yawTo, pitchTo, back] = a.map((v, i) => lerp(v, b[i], u));
    const need = tall ? 3.9 : 4.6; // metres that have to fit in there
    const low = mode === 'play' && tall ? 0.48 : 1; // the sheet covers the rest
    const want = {
      sx: ((left + right) / 2 - W / 2) / W, sy: high,
      d: Math.max(clamp(need / (2 * Math.tan(degToRad(15)) * camera.aspect * Math.max(0.2, (right - left) / W)), 9.5, 17), low < 1 ? 4.1 / (2 * Math.tan(degToRad(15)) * low) : 0),
    };
    if (!lens || !dt) lens = want;
    else for (const f in want) lens[f] = lerp(lens[f], want[f], 1 - Math.exp(-dt * 6));
    const dist = lens.d * back;
    shake = Math.max(0, shake - dt * 0.5);
    const jx = Math.sin(age * 71) * shake;
    const jy = Math.cos(age * 83) * shake;
    const yaw = degToRad(yawTo);
    const pitch = degToRad(pitchTo);
    const cx = look - 0.85;
    const cy = 1.38;
    camera.position.set(cx + Math.sin(yaw) * Math.cos(pitch) * dist + jx, cy + Math.sin(pitch) * dist + jy, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(cx + jx, cy + jy, 0);
    camera.setViewOffset(W, H, -lens.sx * W, -lens.sy * H, W, H);
    camera.updateMatrixWorld();
    world.dome.position.copy(camera.position);
    scene.fog.near = world.ground.uNear.value = dist + lerp(30, 8, art);
    scene.fog.far = world.ground.uFar.value = dist + 260;
    world.update({
      dt, time: age, liftY: liftHeight(age / 6), steam: false, build: 1, rulers: 0, fly: seg(U, 5.3, 6.45) * (1 - bareNow), art, light: 0,
      balls: NOBALLS, focus: { x: cx }, span: Math.max(9, dist * 0.52), won: false,
    });
    const day = [226, 236, 242];
    pin.style.setProperty('--haze', [248, 248, 246].map((v, i) => Math.round(lerp(v, day[i], art))).join(' '));
    paintText();
    renderer.render(scene, camera);
    write(dt, left, right);
  }

  // The character walks, swings and hits. The dummies rock, break and stand up again.
  function act(dt) {
    const d = dummies[target];
    who.weapon = weapon;
    const spot = SPOTS[target] - REACH[weapon];
    if (Math.abs(spot - (walk ? walk.to : who.x)) > 0.01) {
      const long = Math.abs(spot - who.x) > 1.6; // round the front of the others
      walk = { from: who.x, z: who.z, to: spot, t: 0, long, time: Math.max(0.2, Math.abs(spot - who.x) / (long ? 7.5 : 4.5)) };
      stopSwing();
    }
    if (walk) {
      walk.t = Math.min(1, walk.t + dt / walk.time);
      const u = walk.long ? walk.t : ease(walk.t);
      const [wasX, wasZ] = [who.x, who.z];
      who.x = lerp(walk.from, walk.to, u);
      who.z = lerp(walk.z, ASIDE[weapon], u) + (walk.long ? Math.min(1, Math.sin(Math.PI * u) * 1.9) * 1.15 : 0);
      const [dx, dz] = [who.x - wasX, who.z - wasZ];
      const pace = dt ? Math.hypot(dx, dz) / dt : 0;
      who.run = walk.long ? pace : Math.sign(dx) * pace;
      who.face = walk.long && pace > 0.2 ? Math.atan2(dx, dz) : Math.PI / 2;
      if (walk.t >= 1) walk = null;
    } else {
      who.run = 0;
      who.face = Math.PI / 2;
    }

    if (clock) clock.t += dt;
    if (who.t >= 0) {
      who.t += dt;
      if (!landed && who.t >= who.windup) { landed = true; if (!d.down) land(d); }
      if (who.t >= who.every) {
        const over = who.t - who.every;
        who.t = -1;
        if (attack() && !d.down) swing(over);
        else fighter.count = 0;
      }
    } else if (dt && !walk && !d.down && attack()) swing(0);
    if (dt) tapped = false;
    idle = who.t >= 0 || d.down ? 0 : idle + dt;
    if (idle > 0.5 && clock) clock = null; // you stopped, so the next hit starts a new count
    const full = rules();
    if (idle > 2.5 && d.hp < full[target].health) { d.hp = full[target].health; d.share = 1; note[target] = ''; paintSigns(); }
    for (const o of Object.values(dummies)) {
      const was = o.down;
      o.update(dt);
      if (was && !o.down) { o.hp = full[o.kind].health; o.share = 1; paintSigns(); }
      signs[o.kind].style.setProperty('--shown', `${clamp(o.shown, 0, 1) * 100}%`);
      const i = DUMMIES.indexOf(o.kind);
      o.build(mode === 'play' ? 1 : ease(seg(U, ...RISE[o.kind])), ease(seg(U, 5.85 + i * 0.09, 6.05 + i * 0.09)) * (1 - ease(seg(bareNow, 0.35 + i * 0.1, 0.55 + i * 0.1))));
    }
    fighter.pose(who, age, dt);
    bits.update(dt);
    if (weapon === 'spell' && who.t >= 0 && !landed) {
      fighter.hand(palm);
      chest.set(d.x - 0.22, 1.3, 0);
      orb.visible = true;
      orb.position.copy(palm).lerp(chest, seg(who.t, who.windup - FLIGHT, who.windup));
      orb.scale.setScalar(Math.max(0.01, ease(seg(who.t, 0, who.windup - FLIGHT)) * (who.crit ? 1.45 : 1)));
    } else orb.visible = false;
  }

  // The words over the scene.
  function write(dt, left, right) {
    const { W, H } = screen;
    for (const k of DUMMIES) {
      const on = k === target;
      v3.set(SPOTS[k], k === 'armored' ? 2.36 : 2.14, 0).project(camera);
      const x = ((v3.x + 1) / 2) * W;
      const half = signs[k].offsetWidth / 2 + 8;
      const top = signs[k].offsetHeight + (mode === 'play' ? 58 : 8);
      signs[k].style.transform = `translate(${on ? clamp(x, left + half, Math.max(left + half, right - half)) : x}px, ${Math.max(top, ((1 - v3.y) / 2) * H)}px) translate(-50%, -100%)`;
      const far = mode === 'watch' && (!on || U > 5.5 && U < 6.7 || U < RISE[k][1]); // only the one being hit, and none while the city lands
      signs[k].classList.toggle('away', !ready || far || (!on && (x < left + 60 || x > right - 60)));
    }
    for (const p of [...pops]) {
      p.t += dt;
      const u = p.t / (p.lucky ? 1.05 : 0.8);
      if (u >= 1) { p.el.remove(); pops.splice(pops.indexOf(p), 1); continue; }
      const grow = calm ? 1 : 1 + 0.5 * (1 - ease(seg(p.t, 0, 0.12)));
      p.el.style.opacity = 1 - seg(u, 0.6, 1);
      v3.set(p.x + p.dx * u, p.y + 0.45 * (1 - (1 - u) ** 2), p.z).project(camera);
      p.el.style.transform = `translate(${((v3.x + 1) / 2) * W}px, ${((1 - v3.y) / 2) * H}px) translate(-50%, -50%) scale(${grow})`;
    }
  }

  forget();
  buildRows();
  read();
  paintText();
  $('.play').disabled = true;
  addEventListener('resize', () => { if (live) paintSigns(); });

  return {
    pin, stage, load, enter, leave, step, start, stop,
    // handy while designing
    set, mine, held, who, dummies, choose, read, pops, signs, at: (t, n = 1) => { goTo(t); readScroll(); U = goal; lens = null; for (let i = 0; i < n; i++) step(1 / 60); },
    get ready() { return ready; }, get mode() { return mode; }, get U() { return U; }, get clock() { return clock; },
  };
}
