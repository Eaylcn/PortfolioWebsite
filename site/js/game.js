// Level data and player physics. No rendering in here, so it can run in Node too.
// Units are metres and seconds. x runs along the level, y is up.

// The ten numbers the panel can change.
export const DEFAULTS = {
  gravity: 32, // pull on the way up, m/s²
  jump: 3, // height of a full jump
  fall: 1.5, // how much harder gravity pulls on the way down
  speed: 8, // running speed
  accel: 0.1, // seconds from standing still to full speed
  coyote: 0.1, // still allowed to jump this long after leaving a roof
  buffer: 0.12, // a jump pressed this early still counts on landing
  rest: 1.7, // seconds between two bursts of steam
  lift: 6, // seconds for the lift to go up and down once
  ahead: 2.4, // how far the camera looks ahead at full speed
};

export const STREET = -14;
const OUT = -7; // falling below this costs a retry

// Buildings are multiples of 2 m wide and whole metres high, so the city kit fits them.
export const LEVEL = {
  spawn: 1,
  roofs: [
    { id: 'A', x0: -7, x1: 9, top: 0 },
    { id: 'B', x0: 12.5, x1: 18.5, top: 1 },
    { id: 'C', x0: 21.5, x1: 25.5, top: 3 },
    { id: 'D', x0: 30, x1: 42, top: 2 },
    { id: 'E', x0: 50.5, x1: 64.5, top: 5 },
  ],
  lift: { x0: 44.5, x1: 47.9, lo: 1, hi: 5.4, phase: 0.3 },
  vent: { x0: 35.2, x1: 36.4, base: 2, height: 2.4, on: 1.3, phase: 0 },
  balls: [[10.75, 3.2], [23.5, 6.5], [27.8, 6.6], [35.8, 5.4], [46.2, 8.4]],
  goal: 56,
};

export const HALF = 0.36; // half the player's width
const STOP = 0.8; // stopping takes this share of the time that starting takes
const AIR = 0.7; // steering in the air, compared with the ground

export const launchSpeed = t => Math.sqrt(2 * t.gravity * t.jump);
export const riseTime = t => launchSpeed(t) / t.gravity;

// Seconds in the air for a full jump that lands dy metres higher than it started.
export function airTime(t, dy = 0) {
  const drop = t.jump - dy;
  return drop < 0 ? 0 : riseTime(t) + Math.sqrt((2 * drop) / (t.gravity * t.fall));
}
export const reach = (t, dy = 0) => t.speed * airTime(t, dy);

// Height above the take-off, s seconds into a full jump.
export function arcAt(t, s) {
  const up = riseTime(t);
  return s < up ? launchSpeed(t) * s - 0.5 * t.gravity * s * s : t.jump - 0.5 * t.gravity * t.fall * (s - up) ** 2;
}
export const startDistance = t => (t.speed * t.accel) / 2;
export const stopDistance = t => (t.speed * t.accel * STOP) / 2;

export const liftHeight = u => LEVEL.lift.lo + (LEVEL.lift.hi - LEVEL.lift.lo) * (0.5 - 0.5 * Math.cos(2 * Math.PI * u));
export const steamPeriod = t => LEVEL.vent.on + t.rest;
export const steamOn = (u, t) => (u % 1) * steamPeriod(t) < LEVEL.vent.on;
// How long it takes to run through the steam column, body included.
export const steamCross = t => (LEVEL.vent.x1 - LEVEL.vent.x0 + HALF * 1.4) / t.speed;

export const GAPS = (() => {
  const [a, b, c, d, e] = LEVEL.roofs;
  const l = LEVEL.lift;
  return [
    { from: a.x1, to: b.x0, y: a.top, dy: b.top - a.top, name: 'the second roof' },
    { from: b.x1, to: c.x0, y: b.top, dy: c.top - b.top, name: 'the third roof' },
    { from: c.x1, to: d.x0, y: c.top, dy: d.top - c.top, name: 'the fourth roof' },
    { from: d.x1, to: l.x0, y: d.top, dy: l.lo - d.top, name: 'the lift' },
    { from: l.x1, to: e.x0, y: l.hi, dy: e.top - l.hi, name: 'the last roof' },
  ].map(g => ({ ...g, width: g.to - g.from }));
})();

// First place the player can no longer get to with these numbers, or null.
export const firstBlocked = t => GAPS.find(g => reach(t, g.dy) + HALF * 2 < g.width + 0.05) || null;
export const steamBlocked = t => t.rest < steamCross(t) && t.jump < LEVEL.vent.height + 0.1;

const approach = (v, to, by) => (v < to ? Math.min(v + by, to) : Math.max(v - by, to));

export class Game {
  constructor(tuning) {
    this.tuning = tuning;
    this.reset();
  }

  reset() {
    Object.assign(this, {
      t: 0, clock: 0, x: LEVEL.spawn, y: 0, vx: 0, vy: 0, dir: 1,
      grounded: true, onLift: false, late: 0, early: 0, held: false,
      air: 0, since: 9, stride: 0, // only read by the character's animation
      liftU: LEVEL.lift.phase, steamU: LEVEL.vent.phase,
      out: 0, done: false, check: 0, retries: 0, balls: new Set(), events: [],
    });
  }

  step(dt, input) {
    const { gravity, fall: weight, speed, accel, coyote, buffer } = this.tuning;
    this.t += dt;
    if (!this.done) this.clock += dt;
    const before = liftHeight(this.liftU);
    this.liftU += dt / this.tuning.lift;
    this.steamU += dt / steamPeriod(this.tuning);
    const now = liftHeight(this.liftU);

    if (this.out > 0) {
      this.out -= dt;
      if (this.out <= 0) {
        const r = LEVEL.roofs[this.check];
        Object.assign(this, { x: this.check ? r.x0 + 1.4 : LEVEL.spawn, y: r.top, vx: 0, vy: 0, dir: 1, grounded: true, onLift: false, early: 0, air: 0, since: 9 });
        this.events.push('back');
      }
      return;
    }

    const want = this.done ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (want) this.dir = want;
    const grip = (speed / accel) * (want ? 1 : 1 / STOP) * (this.grounded ? 1 : want ? AIR : 0.3);
    this.vx = approach(this.vx, want * speed, grip * dt);

    if (input.jump && !this.held && !this.done) this.early = Math.max(buffer, dt);
    else this.early -= dt;
    if (!input.jump && this.held && this.vy > 0) this.vy *= 0.5; // let go early for a short hop
    this.held = input.jump;
    this.late = this.grounded ? Math.max(coyote, dt) : this.late - dt;

    if (this.early > 0 && this.late > 0) {
      this.vy = launchSpeed(this.tuning);
      this.early = this.late = 0;
      this.grounded = this.onLift = false;
      this.events.push('jump');
    }

    const lift = LEVEL.lift;
    const over = (a, x) => x + HALF > a.x0 && x - HALF < a.x1;

    // Sideways, with a small forgiveness when the feet just clip a corner.
    let nx = this.x + this.vx * dt;
    for (const r of LEVEL.roofs) {
      if (!over(r, nx) || this.y >= r.top - 0.01) continue;
      if (r.top - this.y < 0.35 && this.vy < 4) { this.y = r.top; this.vy = Math.max(this.vy, 0); continue; }
      nx = this.x < (r.x0 + r.x1) / 2 ? r.x0 - HALF : r.x1 + HALF;
      this.vx = 0;
    }
    nx = Math.max(nx, LEVEL.roofs[0].x0 + HALF);
    nx = Math.min(nx, LEVEL.roofs[4].x1 - HALF);

    // Up and down.
    const falling = this.vy;
    const was = this.grounded;
    if (this.onLift && over(lift, nx)) {
      this.y = now;
      this.vy = 0;
    } else {
      this.onLift = false;
      const half = 0.5 * gravity * (this.vy > 0 ? 1 : weight) * dt;
      this.vy = Math.max(this.vy - half, -32);
      let ny = this.y + this.vy * dt;
      this.vy -= half;
      this.grounded = false;
      if (this.vy <= 0) {
        LEVEL.roofs.forEach((r, i) => {
          if (over(r, nx) && this.y >= r.top - 0.01 && ny <= r.top) {
            ny = r.top; this.vy = 0; this.grounded = true;
            this.check = Math.max(this.check, i);
          }
        });
        if (!this.grounded && over(lift, nx) && this.y >= before - 0.08 && ny <= now) {
          ny = now; this.vy = 0; this.grounded = this.onLift = true;
        }
      }
      this.y = ny;
    }
    this.x = nx;
    if (this.grounded && !was) { this.since = 0; if (falling < -3) this.events.push('land'); }
    if (this.grounded) { this.air = 0; this.since += dt; } else this.air += dt;
    const v = Math.abs(this.vx);
    this.stride += (v * dt) / (3.3 + 1.7 * Math.min(1, Math.max(0, (v - 4) / 3.5)));

    LEVEL.balls.forEach(([bx, by], i) => {
      if (!this.balls.has(i) && Math.hypot(bx - this.x, by - (this.y + 0.9)) < 1.15) {
        this.balls.add(i);
        this.events.push('ball' + i);
      }
    });

    const s = LEVEL.vent;
    const steamed = steamOn(this.steamU, this.tuning) && this.x + HALF * 0.7 > s.x0 && this.x - HALF * 0.7 < s.x1 && this.y < s.base + s.height;
    if (!this.done && (steamed || this.y < OUT)) {
      this.out = 0.55;
      this.retries++;
      this.events.push(steamed ? 'steam' : 'fell');
    }
    if (!this.done && this.grounded && this.x > LEVEL.goal) {
      this.done = true;
      this.events.push('goal');
    }
  }
}

// A scripted player runs the level once with the real physics. Scrolling scrubs this recording.
export function recordRun(tuning = DEFAULTS, fps = 60) {
  const g = new Game({ ...tuning });
  const frames = [];
  const marks = []; // what the scripted player pressed, and where
  const sub = 2;
  const v = LEVEL.vent;
  const l = LEVEL.lift;
  let hold = 0;
  let wait = 0;
  for (let i = 0; i < fps * 40 && !(g.done && Math.abs(g.vx) < 0.01); i++) {
    for (let s = 0; s < sub; s++) {
      const input = { right: true, left: false, jump: hold > 0 };
      hold -= 1 / fps / sub;
      const edge = g.onLift ? l.x1 : LEVEL.roofs.find(r => g.x > r.x0 - 0.5 && g.x < r.x1 + 0.5)?.x1;
      const near = edge !== undefined && g.x > edge - 0.35;
      const fresh = (g.steamU % 1) * steamPeriod(g.tuning);
      if (g.x > v.x0 - 1.5 && g.x < v.x0 - 0.7 && (fresh < v.on || fresh > steamPeriod(g.tuning) - 0.4)) input.right = false;
      let go = g.grounded && near && hold <= 0;
      if (go && edge === LEVEL.roofs[3].x1) {
        go = liftHeight(g.liftU + 0.4 / g.tuning.lift) < 3.4;
        if (!go) input.right = false;
      }
      if (go && g.onLift) {
        go = liftHeight(g.liftU) > 4;
        if (!go) input.right = false;
      }
      if (go) { hold = 0.5; input.jump = true; marks.push({ kind: 'jump', x: g.x, y: g.y, t: g.t }); }
      if (!input.right && !g.done) wait += 1 / fps / sub;
      else if (wait > 0.05) { marks.push({ kind: 'wait', x: g.x, y: g.y, t: g.t, for: wait }); wait = 0; }
      g.step(1 / fps / sub, input);
    }
    frames.push({
      t: g.t, x: g.x, y: g.y, vx: g.vx, vy: g.vy, dir: g.dir, grounded: g.grounded, air: g.air, since: g.since, stride: g.stride,
      liftY: liftHeight(g.liftU), steam: steamOn(g.steamU, g.tuning), balls: [...g.balls],
    });
  }
  return { frames, marks, done: g.done, retries: g.retries, duration: frames.length / fps, fps };
}
