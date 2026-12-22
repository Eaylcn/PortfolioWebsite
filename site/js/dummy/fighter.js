// The character of the level with something in its hand. Main.js says what it does and when, this only shows it.
import * as THREE from 'three';
import { seg, ease } from '../kit.js';

const Q = Math.PI / 2;
// clip, the moment in it when the weapon lands, and how much of the wind-up goes into raising it
const SWINGS = {
  sword: [['Sword_Regular_A', 0.248, 0], ['Sword_Regular_B', 0.25, 0]],
  axe: [['TreeChopping_Loop', 0.17, 0.42]],
  spell: [['Spell_Simple_Shoot', 0.12, 0.6]],
};
const READY = { sword: 'Sword_Idle', axe: 'Sword_Idle', spell: 'Spell_Simple_Idle_Loop' };
const GRIP = { // where each one sits in the right hand
  sword: ['Sword_Bronze', [-0.03, 0.09, 0.08], [Q, Q, 0]],
  axe: ['Axe_Bronze', [-0.03, 0.09, 0.25], [Q, -Q, 0]],
  spell: ['Book_7', [-0.045, 0.12, 0.02], [Math.PI, 0, Q]],
};
const EDGE = { sword: [[0, 0.25, 0], [0, 0.9, 0]], axe: [[-0.12, 0.2, 0], [-0.12, 0.45, 0]] }; // the part that leaves a trail
export const REACH = { sword: 1.16, axe: 1.1, spell: 2.35 }; // how far from the dummy it stands
export const ASIDE = { sword: 0, axe: -0.2, spell: -0.12 }; // and how far to the side, so the blade meets the middle of it
export const FLIGHT = 0.15; // seconds the spell is in the air

export class Fighter {
  constructor(runner, gear) {
    Object.assign(this, { runner, group: runner.group, body: runner.body, acts: runner.acts });
    this.own = gear.moves.map(c => c.name);
    for (const clip of gear.moves) {
      const a = runner.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      this.acts[clip.name] = a;
    }
    this.weight = Object.fromEntries(Object.keys(this.acts).map(n => [n, 0]));
    const bone = {};
    this.body.traverse(o => { bone[o.name] = o; });
    this.palm = bone.hand_l;
    this.held = {};
    for (const [w, [name, p, r]] of Object.entries(GRIP)) {
      const o = new THREE.Group();
      o.add(gear.thing[name]);
      o.position.set(...p);
      o.rotation.set(...r);
      o.visible = false;
      bone.hand_r.add(o);
      this.held[w] = o;
    }
    this.yaw = Q;
    this.count = 0;
    this.trail = new Trail();
  }

  // s: weapon, x, z, run (metres per second, negative when stepping back), face (radians), t (seconds into a swing, or -1), windup, every, crit
  pose(s, time, dt) {
    const want = {};
    const at = {};
    if (Math.abs(s.run) > 0.1) {
      this.stride = ((this.stride || 0) + (s.run * dt) / 2.9 + 1) % 1;
      want.Jog_Fwd_Loop = 1;
      at.Jog_Fwd_Loop = this.stride * this.acts.Jog_Fwd_Loop.getClip().duration;
    } else {
      const ready = READY[s.weapon];
      let busy = 0;
      if (s.t >= 0) {
        const list = SWINGS[s.weapon];
        const [name, land, raise] = list[(this.count - 1) % list.length];
        const end = this.acts[name].getClip().duration - 0.001;
        const stop = s.t < s.windup ? 0 : Math.min(s.t - s.windup, s.weapon === 'axe' || s.crit ? 0.09 : 0.045); // the weapon sticks for a moment
        const after = s.t - s.windup - stop;
        const pace = Math.max(1, (end - land) / Math.max(0.05, s.every - s.windup - stop));
        const moment = t => (t < s.windup ? land * seg(t / s.windup, raise, 1) ** 1.5 : t < s.windup + stop ? land : Math.min(end, land + (t - s.windup - stop) * pace));
        at[name] = moment(s.t);
        this.swing = { act: this.acts[name], moment };
        const rest = s.every - s.windup - stop - (end - land) / pace; // time left before the next swing
        busy = 1 - (rest > 0.12 ? ease(seg(after, (end - land) / pace, (end - land) / pace + Math.min(rest, 0.35))) : 0);
        want[name] = busy;
      }
      want[ready] = 1 - busy;
      at[ready] = time % this.acts[ready].getClip().duration;
    }
    const pull = dt ? 1 - Math.exp(-dt * 24) : 1;
    let sum = 0;
    for (const n in this.weight) { this.weight[n] += ((want[n] || 0) - this.weight[n]) * pull; sum += this.weight[n]; }
    for (const n in this.weight) {
      const a = this.acts[n];
      const w = this.weight[n] / sum;
      a.enabled = w > 0.002;
      a.setEffectiveWeight(w);
      if (at[n] !== undefined) a.time = at[n];
    }
    this.runner.mixer.update(0);
    let turn = s.face - this.yaw;
    turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    this.yaw += turn * (dt ? 1 - Math.exp(-dt * 14) : 1);
    this.body.rotation.set(0, this.yaw, 0);
    this.group.position.set(s.x, 0, s.z);
    this.group.scale.setScalar(1);
    this.group.visible = true;
    for (const w in this.held) this.held[w].visible = w === s.weapon;
    this.group.updateMatrixWorld(true);
    const edge = EDGE[s.weapon];
    if (edge && s.t >= s.windup * 0.55 && s.t < s.windup + 0.2) {
      // The blade is quick, so the streak looks at a few moments in between as well.
      for (let k = 4; k >= 0; k--) {
        const t = s.t - (k / 5) * dt;
        if (t < 0) continue;
        this.swing.act.time = this.swing.moment(t);
        this.runner.mixer.update(0);
        this.body.updateMatrixWorld(true);
        this.trail.add(edge.map(p => this.held[s.weapon].localToWorld(new THREE.Vector3(...p))), dt / 5);
      }
    } else this.trail.add(null, dt);
  }

  // The level uses the same body, so everything of the fight has to be put away and taken out again.
  rest() {
    for (const n of this.own) { this.acts[n].enabled = false; this.acts[n].setEffectiveWeight(0); }
    for (const w in this.held) this.held[w].visible = false;
  }

  wake() { for (const n in this.weight) this.weight[n] = 0; }

  hand(out) { return this.palm.localToWorld(out.set(0.02, 0.16, 0)); }
}

// A short white streak behind the blade.
class Trail {
  constructor() {
    this.max = 44;
    this.list = [];
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(this.max * 6), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(this.max * 8), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.col);
    g.setIndex(Array.from({ length: this.max - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  add(edge, dt) {
    for (const s of this.list) s.age += dt;
    this.list = this.list.filter(s => s.age < 0.13);
    if (edge) this.list.push({ edge, age: 0 });
    if (this.list.length > this.max) this.list.shift();
    const n = this.list.length;
    this.mesh.visible = n > 1;
    this.list.forEach(({ edge: [a, b], age }, i) => {
      this.pos.setXYZ(i * 2, a.x, a.y, a.z);
      this.pos.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      const o = (1 - age / 0.13) ** 1.4;
      this.col.setXYZW(i * 2, 1, 1, 1, o * 0.05);
      this.col.setXYZW(i * 2 + 1, 1, 1, 1, o * 0.75);
    });
    this.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
