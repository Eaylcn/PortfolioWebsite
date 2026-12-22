// A very small stand-in for the parts of PixiJS the board uses, drawn with the browser's own 2D canvas.
// Same names and same behaviour, so the board code stays the way it was written for the original game.
const css = (color, alpha = 1) => typeof color === 'string' ? color
  : `rgb(${color >> 16 & 255} ${color >> 8 & 255} ${color & 255} / ${Math.min(1, alpha)})`;

class Point {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  set(x, y = x) { this.x = x; this.y = y; }
}

export class Container {
  position = new Point();
  scale = new Point(1, 1);
  pivot = new Point();
  rotation = 0;
  alpha = 1;
  visible = true;
  parent = null;
  children = [];
  get x() { return this.position.x; }
  set x(v) { this.position.x = v; }
  get y() { return this.position.y; }
  set y(v) { this.position.y = v; }
  addChild(...nodes) {
    for (const n of nodes) { n.parent = this; this.children.push(n); }
    return nodes[0];
  }
  destroy() {
    const list = this.parent?.children;
    if (list) list.splice(list.indexOf(this), 1);
    this.parent = null;
  }
  render(ctx, alpha) {
    const a = alpha * this.alpha;
    if (!this.visible || a <= 0) return;
    ctx.save();
    ctx.translate(this.position.x, this.position.y);
    if (this.rotation) ctx.rotate(this.rotation);
    ctx.scale(this.scale.x, this.scale.y);
    ctx.translate(-this.pivot.x, -this.pivot.y);
    this.draw(ctx, a);
    for (const c of this.children) c.render(ctx, a);
    ctx.restore();
  }
  draw() {}
}

export class FillGradient {
  constructor(options) { Object.assign(this, options); }
  on(ctx, [x, y, w, h]) {
    const g = ctx.createLinearGradient(x + this.start.x * w, y + this.start.y * h, x + this.end.x * w, y + this.end.y * h);
    for (const s of this.colorStops) g.addColorStop(s.offset, s.color);
    return g;
  }
}

export class Graphics extends Container {
  ops = [];
  path = new Path2D();
  box = [0, 0, 1, 1];
  used = false;
  tint = null;
  clear() { this.ops = []; this.path = new Path2D(); this.used = false; return this; }
  shape(box) {
    if (this.used) { this.path = new Path2D(); this.used = false; }
    if (box) this.box = box;
    return this.path;
  }
  roundRect(x, y, w, h, r) { this.shape([x, y, w, h]).roundRect(x, y, w, h, Math.max(0, r)); return this; }
  rect(x, y, w, h) { this.shape([x, y, w, h]).rect(x, y, w, h); return this; }
  circle(x, y, r) { this.shape([x - r, y - r, 2 * r, 2 * r]).arc(x, y, r, 0, 7); return this; }
  ellipse(x, y, a, b) { this.shape([x - a, y - b, 2 * a, 2 * b]).ellipse(x, y, a, b, 0, 0, 7); return this; }
  moveTo(x, y) { this.shape().moveTo(x, y); return this; }
  lineTo(x, y) { this.shape().lineTo(x, y); return this; }
  quadraticCurveTo(a, b, x, y) { this.shape().quadraticCurveTo(a, b, x, y); return this; }
  fill(style) { return this.op('fill', style?.on || typeof style !== 'object' ? { color: style } : style); }
  stroke(style) { return this.op('stroke', style); }
  op(kind, style) { this.ops.push({ kind, path: this.path, box: this.box, ...style }); this.used = true; return this; }
  draw(ctx, alpha) {
    ctx.globalAlpha = Math.min(1, alpha);
    for (const o of this.ops) {
      const paint = o.color?.on ? o.color.on(ctx, o.box) : css(this.tint ?? o.color, o.alpha);
      if (o.kind === 'fill') { ctx.fillStyle = paint; ctx.fill(o.path); continue; }
      ctx.strokeStyle = paint;
      ctx.lineWidth = o.width;
      ctx.lineCap = o.cap ?? 'butt';
      ctx.lineJoin = o.join ?? 'miter';
      ctx.stroke(o.path);
    }
  }
}

export class Text extends Container {
  anchor = new Point();
  constructor({ text, style }) { super(); this.text = text; this.style = style; }
  draw(ctx, alpha) {
    if (!this.text) return;
    const s = this.style, shadow = s.dropShadow;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.font = `${s.fontWeight ?? 400} ${s.fontSize}px ${s.fontFamily}`;
    ctx.letterSpacing = `${s.letterSpacing ?? 0}px`;
    ctx.textAlign = ['left', 'center', 'right'][this.anchor.x * 2];
    ctx.textBaseline = ['top', 'middle', 'bottom'][this.anchor.y * 2];
    // "middle" sits a little high for numbers, which have no descenders.
    const y = this.anchor.y === .5 ? s.fontSize * .045 : 0;
    if (shadow) {
      const m = ctx.getTransform();
      ctx.shadowColor = css(shadow.color, shadow.alpha);
      ctx.shadowBlur = shadow.blur * 1.6 * Math.hypot(m.a, m.b);
    }
    if (s.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = s.stroke.width;
      ctx.strokeStyle = css(s.stroke.color);
      ctx.strokeText(this.text, 0, y);
    }
    ctx.fillStyle = css(s.fill);
    ctx.fillText(this.text, 0, y);
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
  }
}

/** Runs the clock and draws the stage, but only while something moves and the board is on screen. */
export class Application {
  stage = new Container();
  screen = { width: 0, height: 0 };
  canvas = document.createElement('canvas');
  onResize = () => {};
  ticks = new Set();
  ticker = { add: f => { this.ticks.add(f); this.wake(); }, remove: f => this.ticks.delete(f) };
  /** Says whether anything still moves on its own (glowing tiles, sparks). */
  busy = () => false;
  frame = 0;
  last = 0;
  seen = true;
  rest = 0;

  init(host) {
    this.ctx = this.canvas.getContext('2d');
    host.append(this.canvas);
    new ResizeObserver(() => this.resize(host)).observe(host);
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.wake(); }).observe(host);
    this.resize(host);
  }
  resize(host) {
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    this.screen.width = w;
    this.screen.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.onResize();
    this.paint();
  }
  wake() {
    this.rest = 0;
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(now => this.step(now));
  }
  step(now) {
    this.frame = 0;
    const deltaMS = Math.min(100, Math.max(0, now - this.last));
    this.last = now;
    this.advance(deltaMS);
    // A few extra frames at the end, so whatever was set after the last animation gets drawn too.
    this.rest = this.ticks.size || (this.seen && this.busy()) ? 0 : this.rest + 1;
    if (this.rest < 4) this.frame = requestAnimationFrame(n => this.step(n));
  }
  advance(deltaMS) {
    for (const f of [...this.ticks]) f({ deltaMS });
    this.update?.(deltaMS);
    this.paint();
  }
  paint() {
    const { ctx, dpr, canvas } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.stage.render(ctx, 1);
  }
}
