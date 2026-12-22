// The board from the original game: tiles, dice, sparks. Money, winners and the big-win screen are gone.
import { Application, Container, Graphics, Text } from "./canvas.js";
import { Particles } from "./fx.js";
import { FONT, NEON, gradient, reducedMotion } from "./theme.js";
import { easeOutBack, easeOutCubic, tween } from "./tween.js";
const TILE_STYLES = {
  open: { edge: NEON.indigo, edgeAlpha: 0.55, glow: 0.35, shine: 0.07, text: 16777215 },
  option: { edge: NEON.gold, edgeAlpha: 1, glow: 1, shine: 0.12, text: 16774351 },
  closed: { edge: NEON.green, edgeAlpha: 1, glow: 0.9, shine: 0.1, text: 15400948 },
  mine: { edge: NEON.red, edgeAlpha: 0.7, glow: 0.45, shine: 0.05, text: 16766686 },
  mineHit: { edge: 16747164, edgeAlpha: 1, glow: 1.4, shine: 0.16, text: 16777215 }
};
class TileView extends Container {
  tile;
  state = "open";
  size = 80;
  hovered = false;
  glow = new Graphics();
  /** Red ring shown on closed tiles that blocked a dead-end roll (alpha driven by the scene). */
  blockedMark = new Graphics();
  body = new Graphics();
  shine = new Graphics();
  icon = new Graphics();
  numberText;
  cornerText;
  constructor(tile) {
    super();
    this.tile = tile;
    this.numberText = new Text({
      text: String(tile),
      style: { fontFamily: FONT, fontWeight: "800", fontSize: 32, fill: 16777215 }
    });
    this.numberText.anchor.set(0.5);
    this.cornerText = new Text({
      text: String(tile),
      style: { fontFamily: FONT, fontWeight: "700", fontSize: 14, fill: 16777215 }
    });
    this.cornerText.alpha = 0.8;
    this.blockedMark.alpha = 0;
    this.addChild(this.glow, this.body, this.shine, this.icon, this.numberText, this.cornerText, this.blockedMark);
  }
  setSize(size) {
    this.size = size;
    this.redraw();
  }
  setState(state) {
    this.state = state;
    this.scale.set(1);
    this.glow.alpha = 1;
    this.blockedMark.alpha = 0;
    this.redraw();
  }
  redraw() {
    const s = this.size;
    const h = s / 2;
    const r = s * 0.2;
    const st = TILE_STYLES[this.state];
    this.glow.clear();
    const glowLayers = [
      [0.26, 0.04],
      [0.17, 0.07],
      [0.1, 0.12],
      [0.055, 0.2]
    ];
    for (const [width, alpha] of glowLayers) {
      this.glow.roundRect(-h, -h, s, s, r).stroke({ width: s * width, color: st.edge, alpha: alpha * st.glow });
    }
    this.body.clear().roundRect(-h, -h, s, s, r).fill(gradient(this.state)).stroke({ width: Math.max(1.5, s * 0.022), color: st.edge, alpha: st.edgeAlpha });
    const mark = this.blockedMark.clear();
    mark.roundRect(-h, -h, s, s, r).fill({ color: NEON.red, alpha: 0.32 });
    mark.roundRect(-h, -h, s, s, r).stroke({ width: s * 0.2, color: NEON.red, alpha: 0.14 });
    mark.roundRect(-h, -h, s, s, r).stroke({ width: s * 0.09, color: NEON.red, alpha: 0.3 });
    mark.roundRect(-h, -h, s, s, r).stroke({ width: Math.max(2, s * 0.035), color: 16747164, alpha: 1 });
    const lineH = Math.max(1.5, s * 0.02);
    this.shine.clear().roundRect(-h + r * 0.7, -h + s * 0.045, s - r * 1.4, lineH, lineH / 2).fill({ color: 16777215, alpha: st.shine * 3 });
    const showBig = this.state === "open" || this.state === "option";
    this.numberText.visible = showBig;
    this.numberText.style.fontSize = s * 0.42;
    this.numberText.style.fill = st.text;
    this.numberText.style.dropShadow = {
      alpha: this.state === "open" ? 0.55 : 0.95,
      angle: 0,
      blur: s * 0.12,
      color: this.state === "open" ? NEON.cyan : st.edge,
      distance: 0
    };
    this.cornerText.visible = !showBig;
    this.cornerText.style.fontSize = Math.max(10, s * 0.19);
    this.cornerText.style.fill = st.text;
    this.cornerText.position.set(-h + s * 0.11, -h + s * 0.07);
    const g = this.icon.clear();
    if (this.state === "closed") {
      const check = (width, color, alpha) => g.moveTo(-s * 0.17, s * 0.03).lineTo(-s * 0.04, s * 0.16).lineTo(s * 0.2, -s * 0.12).stroke({ width, color, alpha, cap: "round", join: "round" });
      check(s * 0.2, NEON.green, 0.18);
      check(s * 0.08, 15400948, 1);
    } else if (this.state === "mine" || this.state === "mineHit") {
      const hit = this.state === "mineHit";
      const by = s * 0.06;
      const br = s * 0.18;
      g.circle(0, by, br * 1.55).fill({ color: NEON.red, alpha: hit ? 0.35 : 0.14 });
      g.circle(0, by, br).fill(hit ? 2819600 : 1706514).stroke({ width: s * 0.03, color: hit ? 16777215 : NEON.red });
      g.circle(-br * 0.35, by - br * 0.35, br * 0.24).fill({ color: 16777215, alpha: 0.4 });
      g.roundRect(-s * 0.05, by - br - s * 0.06, s * 0.1, s * 0.07, s * 0.02).fill(hit ? 16777215 : NEON.red);
      g.moveTo(0, by - br - s * 0.06).quadraticCurveTo(s * 0.07, by - br - s * 0.16, s * 0.15, by - br - s * 0.12).stroke({ width: s * 0.025, color: 13620223, alpha: 0.8 });
      const sx = s * 0.16;
      const sy = by - br - s * 0.13;
      g.circle(sx, sy, s * 0.06).fill({ color: NEON.gold, alpha: 0.35 });
      g.circle(sx, sy, s * 0.03).fill(16774864);
    }
  }
}
const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]
};
class DieView extends Container {
  face = 6;
  size = 64;
  shadow = new Graphics();
  body = new Graphics();
  constructor() {
    super();
    this.addChild(this.body);
  }
  setFace(face) {
    this.face = face;
    this.redraw();
  }
  setSize(size) {
    this.size = size;
    this.shadow.clear().ellipse(0, 0, size * 0.5, size * 0.13).fill({ color: 0, alpha: 0.45 });
    this.redraw();
  }
  redraw() {
    const s = this.size;
    const h = s / 2;
    const r = s * 0.22;
    const g = this.body.clear();
    g.roundRect(-h, -h, s, s, r).stroke({ width: s * 0.22, color: NEON.cyan, alpha: 0.07 });
    g.roundRect(-h, -h, s, s, r).stroke({ width: s * 0.1, color: NEON.cyan, alpha: 0.12 });
    g.roundRect(-h, -h, s, s, r).fill(gradient("die")).stroke({ width: 2, color: 16777215, alpha: 0.95 });
    g.roundRect(-h + s * 0.1, -h + s * 0.07, s * 0.8, s * 0.26, r * 0.6).fill({ color: 16777215, alpha: 0.6 });
    const pr = s * 0.085;
    for (const [px, py] of PIPS[this.face]) {
      const x = px * s * 0.26;
      const y = py * s * 0.26;
      g.circle(x, y + s * 0.012, pr).fill({ color: 8012544, alpha: 0.45 });
      g.circle(x, y, pr).fill(NEON.goldDeep);
      g.circle(x - pr * 0.28, y - pr * 0.28, pr * 0.45).fill({ color: 16773552, alpha: 0.95 });
    }
  }
}
class GameScene {
  app = new Application();
  /** Called with the place of every tile, so real buttons can sit on top of the drawing. */
  onPlace = () => {};
  root = new Container();
  fxLayer = new Container();
  overlay = new Container();
  flash = new Graphics();
  particles = new Particles(this.fxLayer);
  tiles = [];
  dice = [new DieView(), new DieView()];
  diceLabel;
  tileCount = 12;
  time = 0;
  boardCenter = { x: 0, y: 0 };
  init(host, tileCount) {
    this.app.stage.addChild(this.root, this.fxLayer, this.overlay, this.flash);
    this.flash.alpha = 0;
    this.tileCount = tileCount;
    for (let t = 1; t <= tileCount; t++) {
      const view = new TileView(t);
      this.tiles.push(view);
      this.root.addChild(view);
    }
    for (const die of this.dice) {
      die.alpha = 0.4;
      this.root.addChild(die.shadow, die);
    }
    this.diceLabel = new Text({
      text: "",
      style: {
        fontFamily: FONT,
        fontWeight: "700",
        fontSize: 16,
        fill: 14081279,
        letterSpacing: 1,
        dropShadow: { alpha: 0.6, angle: 0, blur: 6, color: NEON.violet, distance: 0 }
      }
    });
    this.diceLabel.anchor.set(0.5, 0);
    this.root.addChild(this.diceLabel);
    this.app.onResize = () => this.layout();
    this.app.update = (deltaMS) => this.update(deltaMS);
    this.app.busy = () => this.particles.list.length > 0 || !reducedMotion && this.tiles.some((t) => t.state === "option");
    this.app.init(host);
  }
  layout() {
    const { width: w, height: h } = this.app.screen;
    const pad = 16;
    const topReserve = 16;
    const gap = Math.max(8, Math.min(w, h) * 0.022);
    const dieSize = Math.max(40, Math.min(72, w * 0.16, h * 0.14));
    const labelSize = Math.max(13, Math.min(18, dieSize * 0.26));
    const diceBlockH = dieSize + 12 + labelSize + 20;
    const boardW = w - pad * 2;
    const boardH = h - diceBlockH - topReserve - pad;
    let cols = 6;
    let size = 0;
    for (const c of [6, 4, 3]) {
      const r = Math.ceil(this.tileCount / c);
      const s = Math.min((boardW - gap * (c - 1)) / c, (boardH - gap * (r - 1)) / r, 116);
      if (s > size + 0.5) {
        cols = c;
        size = s;
      }
    }
    size = Math.max(24, size);
    const rows = Math.ceil(this.tileCount / cols);
    const totalW = cols * size + (cols - 1) * gap;
    const totalH = rows * size + (rows - 1) * gap;
    const top = Math.max(topReserve, (h - diceBlockH - totalH) / 2);
    const diceY = top + dieSize / 2;
    this.dice.forEach((die, i) => {
      die.position.set(w / 2 + (i === 0 ? -1 : 1) * dieSize * 0.72, diceY);
      die.setSize(dieSize);
      die.shadow.position.set(die.x, diceY + dieSize * 0.56);
    });
    this.diceLabel.position.set(w / 2, top + dieSize + 14);
    this.diceLabel.style.fontSize = labelSize;
    const x0 = (w - totalW) / 2 + size / 2;
    const y0 = top + diceBlockH + size / 2;
    this.tiles.forEach((view, i) => {
      view.position.set(x0 + i % cols * (size + gap), y0 + Math.floor(i / cols) * (size + gap));
      view.setSize(size);
    });
    this.boardCenter = { x: w / 2, y: y0 - size / 2 + totalH / 2 };
    this.flash.clear().rect(0, 0, w, h).fill(16777215);
    this.onPlace(this.tiles.map((v) => ({ tile: v.tile, x: v.x - size / 2, y: v.y - size / 2, size })));
  }
  hover(tile, on) {
    this.tiles[tile - 1].hovered = on;
    this.app.wake();
  }
  resetBoard() {
    for (const tile of this.tiles) {
      tile.setState("open");
      tile.alpha = 1;
    }
    this.diceLabel.text = "";
    this.app.wake();
  }
  /** Back to the waiting look: open board, dimmed dice. */
  idle() {
    this.resetBoard();
    for (const die of this.dice) {
      die.alpha = 0.4;
      die.setFace(6);
    }
  }
  async rollDice(a, b, sumLabel, onLand) {
    const dice = this.dice;
    const drop = dice[0].size * 1.4;
    const spins = dice.map(() => (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random()));
    for (const die of dice) die.alpha = 1;
    this.diceLabel.text = "";
    let lastSwap = -1;
    await tween(this.app, 560, (t) => {
      const elapsed = t * 560;
      if (t < 0.85 && elapsed - lastSwap > 60) {
        lastSwap = elapsed;
        for (const die of dice) die.setFace(1 + Math.floor(Math.random() * 6));
      }
      const e = easeOutCubic(t);
      dice.forEach((die, i) => {
        die.rotation = spins[i] * (1 - e) * Math.PI * 2;
        const bounce = Math.abs(Math.sin(t * Math.PI * 2.2)) * (1 - t) * drop * 0.35;
        die.pivot.y = drop * (1 - t) ** 2 + bounce;
        die.shadow.scale.set(0.55 + 0.45 * t);
        die.shadow.alpha = 0.2 + 0.8 * t;
      });
    });
    dice[0].setFace(a);
    dice[1].setFace(b);
    for (const die of dice) {
      die.rotation = 0;
      die.pivot.y = 0;
      this.particles.burst(die.x, die.shadow.y, {
        count: reducedMotion ? 0 : 8,
        colors: [NEON.indigo, NEON.cyan, 16777215],
        speed: [40, 120],
        size: [1.5, 3],
        life: [0.3, 0.6],
        angle: [Math.PI * 0.9, Math.PI * 2.1],
        drag: 3
      });
    }
    onLand();
    await tween(this.app, 240, (t) => {
      const squash = Math.sin(t * Math.PI) * (1 - t) * 0.16;
      for (const die of dice) die.scale.set(1 + squash, 1 - squash);
    });
    for (const die of dice) die.scale.set(1);
    this.diceLabel.text = sumLabel;
  }
  showOptions(options) {
    for (const tile of this.tiles) {
      if (options.includes(tile.tile)) tile.setState("option");
    }
    this.app.wake();
  }
  clearOptions() {
    for (const tile of this.tiles) if (tile.state === "option") tile.setState("open");
    this.app.wake();
  }
  async closeTile(tile, floatText) {
    const view = this.tiles[tile - 1];
    await tween(this.app, 110, (t) => view.scale.x = 1 - t);
    view.setState("closed");
    view.scale.x = 0;
    this.particles.burst(view.x, view.y, {
      count: reducedMotion ? 4 : 18,
      colors: [NEON.green, 11993056, 16777215],
      speed: [120, 320],
      size: [1.5, 3.2],
      life: [0.35, 0.7],
      shape: "spark",
      drag: 3.5
    });
    await tween(this.app, 220, (t) => {
      view.scale.x = easeOutBack(t);
      view.scale.y = 1 + 0.08 * Math.sin(t * Math.PI);
    });
    view.scale.set(1);
    void this.floatText(view, floatText);
  }
  async explodeTile(tile) {
    const view = this.tiles[tile - 1];
    view.setState("mineHit");
    this.flashScreen(NEON.red, 0.35, 420);
    this.particles.burst(view.x, view.y, {
      count: reducedMotion ? 8 : 34,
      colors: [NEON.red, 16751181, NEON.gold, 16777215],
      speed: [180, 520],
      size: [2, 4.5],
      life: [0.45, 0.9],
      shape: "spark",
      gravity: 420,
      drag: 2.2
    });
    this.particles.burst(view.x, view.y, {
      count: reducedMotion ? 4 : 14,
      colors: [3805216, 5904940, 2763322],
      speed: [30, 110],
      size: [6, 12],
      life: [0.6, 1.1],
      drag: 2,
      gravity: -40
    });
    const baseX = this.root.x;
    const baseY = this.root.y;
    await tween(this.app, 420, (t) => {
      view.scale.set(1 + 0.28 * Math.sin(t * Math.PI) * (1 - t * 0.5));
      if (!reducedMotion) {
        const k = 10 * (1 - t);
        this.root.x = baseX + Math.sin(t * 61) * k;
        this.root.y = baseY + Math.cos(t * 47) * k * 0.6;
      }
    });
    view.scale.set(1);
    this.root.position.set(baseX, baseY);
  }
  /**
   * Dead-end roll: the dice shake and the closed tiles that blocked them pulse red, then stay
   * marked so the player can see why the round ended (e.g. 6-6 with 6 and 12 already closed).
   */
  async noMove(blockers = []) {
    this.flashScreen(NEON.red, 0.18, 360);
    const dice = this.dice;
    const base = dice.map((d) => d.x);
    const marked = blockers.map((t) => this.tiles[t - 1]).filter((v) => v !== void 0);
    await tween(this.app, 900, (t) => {
      const shake = t < 0.45 && !reducedMotion ? Math.sin(t * 90) * 6 * (1 - t / 0.45) : 0;
      dice.forEach((die, i) => die.x = base[i] + shake);
      const pulse = Math.abs(Math.sin(t * Math.PI * 2));
      for (const view of marked) {
        view.blockedMark.alpha = 0.35 + 0.65 * pulse;
        if (!reducedMotion) view.scale.set(1 + 0.06 * pulse);
      }
    });
    dice.forEach((die, i) => die.x = base[i]);
    for (const view of marked) {
      view.blockedMark.alpha = 0.9;
      view.scale.set(1);
    }
  }
  async revealMines(mineMask) {
    const hidden = this.tiles.filter((v) => mineMask & 1 << v.tile - 1 && v.state !== "mineHit");
    for (const view of hidden) {
      view.setState("mine");
      view.alpha = 0;
    }
    await tween(this.app, 300, (t) => {
      for (const view of hidden) {
        view.alpha = easeOutCubic(t);
        view.scale.set(0.85 + 0.15 * easeOutBack(t));
      }
    });
  }
  /** Points kept: a few sparks and the number, nothing louder. */
  kept(text) {
    const { x, y } = this.boardCenter;
    this.particles.burst(x, y, {
      count: reducedMotion ? 0 : 20,
      colors: [NEON.gold, 16773552, 16777215],
      speed: [120, 340],
      size: [1.5, 3],
      life: [0.4, 0.8],
      shape: "spark",
      drag: 3
    });
    return this.floatText({ x, y, size: Math.min(160, this.app.screen.width * 0.3) }, text);
  }
  flashScreen(color, alpha, duration) {
    if (reducedMotion) return;
    this.flash.tint = color;
    void tween(this.app, duration, (t) => {
      this.flash.alpha = alpha * (1 - easeOutCubic(t));
    });
  }
  async floatText(view, text) {
    const label = new Text({
      text,
      style: {
        fontFamily: FONT,
        fontWeight: "900",
        fontSize: Math.max(16, view.size * 0.3),
        fill: NEON.gold,
        stroke: { color: 1053471, width: 4 },
        dropShadow: { alpha: 0.9, angle: 0, blur: 10, color: NEON.goldDeep, distance: 0 }
      }
    });
    label.anchor.set(0.5);
    label.position.set(view.x, view.y - view.size * 0.25);
    this.overlay.addChild(label);
    const startY = label.y;
    await tween(this.app, 950, (t) => {
      label.y = startY - 46 * easeOutCubic(t);
      label.scale.set(0.8 + 0.2 * easeOutBack(Math.min(1, t * 3)));
      label.alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    });
    label.destroy();
  }
  update(deltaMS) {
    this.time += deltaMS;
    this.particles.update(deltaMS);
    const pulse = 0.65 + 0.35 * Math.sin(this.time / 170);
    for (const tile of this.tiles) {
      if (tile.state === "option") {
        tile.glow.alpha = tile.hovered ? 1.2 : pulse;
        tile.scale.set(tile.hovered ? 1.05 : 1 + 0.02 * pulse);
      }
    }
  }
}
export {
  GameScene
};
