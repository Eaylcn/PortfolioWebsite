import { Graphics } from "./canvas.js";
const rand = ([min, max]) => min + Math.random() * (max - min);
class Particles {
  constructor(layer) {
    this.layer = layer;
  }
  layer;
  list = [];
  burst(x, y, o) {
    const shape = o.shape ?? "dot";
    for (let i = 0; i < o.count; i++) {
      const angle = rand(o.angle ?? [0, Math.PI * 2]);
      const speed = rand(o.speed);
      const size = rand(o.size);
      const color = o.colors[Math.floor(Math.random() * o.colors.length)];
      const g = new Graphics();
      if (shape === "dot") {
        g.circle(0, 0, size * 2.4).fill({ color, alpha: 0.18 });
        g.circle(0, 0, size).fill(color);
      } else if (shape === "spark") {
        g.roundRect(-size * 2.2, -size * 0.4, size * 4.4, size * 0.8, size * 0.4).fill(color);
      } else {
        g.rect(-size, -size * 0.6, size * 2, size * 1.2).fill(color);
        g.rotation = Math.random() * Math.PI;
      }
      g.position.set(x + (o.spread ? rand([-o.spread[0], o.spread[0]]) : 0), y + (o.spread ? rand([-o.spread[1], o.spread[1]]) : 0));
      this.layer.addChild(g);
      this.list.push({
        g,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        vr: rand([-8, 8]),
        life: 0,
        maxLife: rand(o.life),
        gravity: o.gravity ?? 0,
        drag: o.drag ?? 1.5,
        shape,
        flip: rand([6, 14])
      });
    }
  }
  update(deltaMS) {
    const dt = Math.min(deltaMS, 50) / 1e3;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.g.destroy();
        this.list.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      if (p.shape === "spark") {
        p.g.rotation = Math.atan2(p.vy, p.vx);
      } else if (p.shape === "confetti") {
        p.g.rotation += p.vr * dt;
        p.g.scale.x = Math.cos(p.life * p.flip);
      }
      const k = p.life / p.maxLife;
      p.g.alpha = 1 - k * k;
    }
  }
}
export {
  Particles
};
