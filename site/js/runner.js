// The character. Its pose comes only from the physics state, so scrolling back plays it backwards.
import * as THREE from 'three';
import { seg, ease } from './kit.js';
import { ORANGE } from './world.js';

const SOFT = 0.09; // seconds to blend between running, air and landing

export class Runner {
  constructor(gltf) {
    this.group = new THREE.Group();
    this.body = gltf.scene;
    this.group.add(this.body);
    const skin = new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.55 });
    const joint = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7 });
    this.body.traverse(o => {
      if (!o.isMesh) return;
      o.material = o.material.name === 'M_Main' ? skin : joint;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    this.mixer = new THREE.AnimationMixer(this.body);
    this.acts = {};
    for (const clip of gltf.animations) {
      const a = this.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      this.acts[clip.name] = a;
    }
    this.yaw = Math.PI / 2;
  }

  // p: vx, vy, dir, grounded, air, since, stride. turn: 0 faces along the level, 1 faces the camera.
  pose(p, time, dt, turn = 0) {
    const v = Math.abs(p.vx);
    const air = p.grounded ? 1 - seg(p.since, 0, SOFT) : seg(p.air, 0, SOFT * 0.7);
    const landed = p.grounded ? (1 - ease(seg(p.since, 0.08, v > 1 ? 0.26 : 0.5))) * (v > 1 ? 0.35 : 0.9) : 0;
    const moving = seg(v, 0.2, 1.8);
    const sprint = seg(v, 4, 7);
    const down = ease(seg(p.vy, 4, -9));
    const ground = (1 - air) * (1 - landed);
    const cycle = p.stride % 1;
    this.set('Idle_Loop', ground * (1 - moving), (time / 2.5) % 1);
    this.set('Jog_Fwd_Loop', ground * moving * (1 - sprint), cycle);
    this.set('Sprint_Loop', ground * moving * sprint, cycle);
    this.set('Jump_Start', air * (1 - down), 0.09 + 0.22 * seg(p.air, 0, 0.4));
    this.set('Jump_Loop', air * down, 0.02);
    this.set('Jump_Land', (1 - air) * landed, 0.02 + 0.3 * seg(p.since, 0, 0.5));
    this.mixer.update(0);
    const want = (p.dir * Math.PI) / 2 * (1 - turn * 0.55);
    this.yaw += (want - this.yaw) * (dt ? 1 - Math.exp(-dt * 16) : 1);
    this.body.rotation.y = this.yaw;
    this.body.rotation.z = 0;
    this.group.position.set(p.x, p.y, 0);
  }

  set(name, weight, share) {
    const a = this.acts[name];
    a.enabled = weight > 0.001;
    a.setEffectiveWeight(weight);
    a.time = share * a.getClip().duration;
  }
}
