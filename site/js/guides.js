// Drawings inside the scene that show what a number does.
import * as THREE from 'three';
import { DEFAULTS, LEVEL, HALF, airTime, reach, riseTime, arcAt, startDistance, stopDistance, steamPeriod, steamCross } from './game.js';
import { ORANGE } from './world.js';

const INK = 0x17181a;
const m1 = v => `${v.toFixed(1)} m`;
const s2 = v => `${v.toFixed(2)} s`;
const layer = (geo, color, order) => new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false });

// A full jump as dots, one every 0.03 seconds: tight dots mean slow, wide dots mean fast.
export class Arc {
  constructor(scene, color, size = 0.09) {
    const disc = new THREE.CircleGeometry(1, 20);
    this.size = size;
    this.halo = new THREE.InstancedMesh(disc, layer(disc, 0xffffff), 90);
    this.dots = new THREE.InstancedMesh(disc, layer(disc, color), 90);
    this.halo.renderOrder = 20;
    this.dots.renderOrder = 21;
    for (const m of [this.halo, this.dots]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  }

  // big(s, total): how much larger the dot at s seconds is drawn
  draw(t, x, y, dir, alpha = 1, big = () => 1) {
    this.halo.visible = this.dots.visible = alpha > 0.01;
    if (alpha <= 0.01) return;
    const total = airTime(t);
    const step = Math.max(0.03, total / 88);
    const n = Math.floor(total / step) + 1;
    const M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const s = i * step;
      const r = this.size * big(s, total);
      M.makeScale(r, r, 1).setPosition(x + dir * t.speed * s, y + arcAt(t, s) + 0.06, 0);
      this.dots.setMatrixAt(i, M);
      M.makeScale(r + 0.045, r + 0.045, 1).setPosition(x + dir * t.speed * s, y + arcAt(t, s) + 0.06, 0);
      this.halo.setMatrixAt(i, M);
    }
    this.dots.count = this.halo.count = n;
    this.dots.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true;
    this.dots.material.opacity = alpha;
    this.halo.material.opacity = alpha * 0.85;
  }
}

export class Guides {
  constructor(scene, tag) {
    this.scene = scene;
    this.tag = tag;
    this.mine = new Arc(scene, INK, 0.055);
    this.now = new Arc(scene, ORANGE, 0.1);
    this.bars = Array.from({ length: 12 }, () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const halo = new THREE.Mesh(g, layer(g, 0xffffff));
      const fill = new THREE.Mesh(g, layer(g, INK));
      halo.renderOrder = 22;
      fill.renderOrder = 23;
      halo.visible = fill.visible = false;
      scene.add(halo, fill);
      return { halo, fill };
    });
    this.used = 0;
    this.base = { x: 0, y: 0, dir: 1 };
  }

  bar(x0, y0, x1, y1, color = INK, alpha = this.a) {
    const b = this.bars[this.used++];
    if (!b) return;
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    for (const [m, pad] of [[b.halo, 0.09], [b.fill, 0]]) {
      m.visible = true;
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
      m.scale.set(w + pad, h + pad, 1);
    }
    b.fill.material.color.set(color);
    b.fill.material.opacity = alpha;
    b.halo.material.opacity = alpha * 0.85;
  }

  // Horizontal or vertical measurement with end ticks.
  rule(x0, y0, x1, y1, color) {
    const flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    const t = 0.035;
    if (flat) { this.bar(x0, y0 - t, x1, y0 + t, color); for (const x of [x0, x1]) this.bar(x - t, y0 - 0.22, x + t, y0 + 0.22, color); }
    else { this.bar(x0 - t, y0, x0 + t, y1, color); for (const y of [y0, y1]) this.bar(x0 - 0.22, y - t, x0 + 0.22, y + t, color); }
  }

  clear() {
    this.now.draw(DEFAULTS, 0, 0, 1, 0);
    this.mine.draw(DEFAULTS, 0, 0, 1, 0);
    for (const b of this.bars) b.halo.visible = b.fill.visible = false;
  }

  // Returns where the camera should look when the thing being changed is somewhere else.
  draw(id, a, game, t) {
    this.used = 0;
    this.a = a;
    for (const b of this.bars) b.halo.visible = b.fill.visible = false;
    if (game.grounded && !game.out) this.base = { x: game.x, y: game.y, dir: game.dir };
    const { x, y, dir } = this.base;
    const arcs = ['gravity', 'jump', 'fall', 'speed', 'buffer'].includes(id) || id === 'all';
    const up = riseTime(t);
    const total = airTime(t);
    const far = reach(t);
    this.now.draw(t, x, y, dir, arcs ? a : 0, (s, end) => (id === 'buffer' && s > end - t.buffer ? 1.9 : id === 'fall' && s > up ? 1.45 : 1));
    const changed = ['gravity', 'jump', 'fall', 'speed'].some(k => t[k] !== DEFAULTS[k]);
    this.mine.draw(DEFAULTS, x, y, dir, arcs && changed && id !== 'buffer' ? a * 0.75 : 0);
    const { tag } = this;
    const L = LEVEL.lift;
    const V = LEVEL.vent;
    const side = dir > 0 ? 'right' : 'left';

    if (id === 'gravity') tag(`${s2(total)} in the air`, x + dir * t.speed * up, y + t.jump + 0.35, 'up', a);
    if (id === 'jump') {
      this.rule(x + dir * t.speed * up, y + 0.04, x + dir * t.speed * up, y + t.jump);
      tag(`${m1(t.jump)} up`, x + dir * t.speed * up + dir * 0.35, y + t.jump * 0.5, side, a);
    }
    if (id === 'fall') {
      tag(`${s2(up)} up`, x + dir * t.speed * up * 0.3 - dir * 0.4, y + t.jump * 0.72, dir > 0 ? 'left' : 'right', a);
      tag(`${s2(total - up)} down`, x + dir * (far - t.speed * (total - up) * 0.3) + dir * 0.4, y + t.jump * 0.72, side, a);
    }
    if (id === 'speed' || id === 'all') {
      this.rule(x, y - 0.3, x + dir * far, y - 0.3);
      tag(`${m1(far)} across`, x + (dir * far) / 2, y - 0.6, 'down', a);
    }
    if (id === 'accel') {
      const go = Math.max(startDistance(t), 0.05);
      const stop = Math.max(stopDistance(t), 0.05);
      this.bar(x, y - 0.34, x + dir * go, y - 0.16, ORANGE);
      this.bar(x + dir * (go + 0.12), y - 0.34, x + dir * (go + 0.12 + stop), y - 0.16, INK);
      tag(`Full speed after ${m1(startDistance(t))}`, x + (dir * go) / 2, y + 2.35, 'up', a);
      tag(`Stops in ${m1(stopDistance(t))}`, x + dir * (go + 0.12 + stop / 2), y - 0.55, 'down', a);
    }
    if (id === 'coyote') {
      const on = game.onLift ? L : LEVEL.roofs.find(r => x + HALF > r.x0 - 0.1 && x - HALF < r.x1 + 0.1 && Math.abs(r.top - y) < 0.2) || LEVEL.roofs[0];
      const edge = dir > 0 ? on.x1 : on.x0;
      const extra = t.speed * t.coyote;
      if (extra > 0.02) this.bar(edge, y - 0.2, edge + dir * extra, y, ORANGE);
      this.rule(edge, y - 0.5, edge + dir * Math.max(extra, 0.02), y - 0.5);
      tag(extra > 0.02 ? `You can still jump ${m1(extra)} past the edge` : 'Past the edge you just fall', edge + (dir * extra) / 2, y - 0.8, 'down', a);
      return { x: edge, y };
    }
    if (id === 'buffer') tag(t.buffer > 0.005 ? `Press in the last ${s2(t.buffer)} and it still jumps` : 'You have to land before you press', x + dir * far + dir * 0.35, y + arcAt(t, total - t.buffer) * 0.5 + 0.35, side, a);
    if (id === 'rest') {
      const w = 5.4;
      const cx = (V.x0 + V.x1) / 2;
      const by = V.base + V.height + 1.5;
      const x0 = cx - w / 2;
      const split = (w * V.on) / steamPeriod(t);
      this.bar(x0, by, x0 + split, by + 0.3, INK);
      this.bar(x0 + split + 0.09, by, x0 + w, by + 0.3, ORANGE);
      const at = x0 + (game.steamU % 1) * w;
      this.bar(at - 0.05, by - 0.22, at + 0.05, by + 0.52, INK);
      tag(`${s2(t.rest)} to cross, you need ${s2(steamCross(t))}`, x0 + split + (w - split) / 2, by + 0.75, 'up', a);
      tag('Steam', x0 + split / 2, by - 0.3, 'down', a);
      return { x: cx, y: V.base };
    }
    if (id === 'lift') {
      const mx = L.x1 + 0.85;
      this.rule(mx, L.lo, mx, L.hi);
      for (const h of [L.lo, L.hi]) this.bar(L.x0, h - 0.03, L.x1, h + 0.03, INK);
      tag(`${s2(t.lift / 2)} to the top`, mx + 0.35, (L.lo + L.hi) / 2, 'right', a);
      return { x: (L.x0 + L.x1) / 2, y: L.lo };
    }
    if (id === 'ahead') {
      const to = x + dir * t.ahead;
      if (t.ahead > 0.05) this.bar(x, y - 0.32, to, y - 0.2, ORANGE);
      this.bar(to - 0.04, y - 0.6, to + 0.04, y + 4, INK);
      tag(`Screen centre, ${m1(t.ahead)} ahead`, to, y + 4.3, 'up', a);
      return { x, y, ahead: dir * t.ahead };
    }
    return null;
  }
}
