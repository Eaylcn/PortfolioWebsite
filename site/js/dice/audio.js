// The original's sounds, all made in the browser. Music is left out here, and it starts silent.
const CLOSE_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
class Sound {
  on = false;
  ctx = null;
  noiseBuffer = null;
  /** Call from a click, browsers only allow sound after one. */
  toggle() {
    this.on = !this.on;
    if (!this.on) return;
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext();
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.5;
      this.sfxBus.connect(ctx.destination);
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }
  roll() {
    for (let i = 0; i < 7; i++) {
      this.noise({ duration: 0.035, gain: 0.22, filter: 1800 + Math.random() * 2400, type: "bandpass", when: i * 0.065 });
    }
  }
  land() {
    this.tone({ freq: 140, to: 60, duration: 0.14, type: "sine", gain: 0.35 });
    this.noise({ duration: 0.08, gain: 0.25, filter: 900, type: "lowpass" });
  }
  close(step) {
    const freq = CLOSE_NOTES[Math.min(step - 1, CLOSE_NOTES.length - 1)];
    this.tone({ freq, duration: 0.45, type: "sine", gain: 0.22 });
    this.tone({ freq: freq * 2, duration: 0.25, type: "triangle", gain: 0.06 });
    this.tone({ freq: freq * 1.5, duration: 0.3, type: "sine", gain: 0.05, when: 0.04 });
  }
  mine() {
    this.noise({ duration: 0.7, gain: 0.55, filter: 2800, to: 160, type: "lowpass" });
    this.tone({ freq: 160, to: 38, duration: 0.55, type: "sine", gain: 0.5 });
    this.tone({ freq: 90, to: 30, duration: 0.4, type: "square", gain: 0.06 });
  }
  noMove() {
    this.tone({ freq: 392, to: 370, duration: 0.22, type: "triangle", gain: 0.18 });
    this.tone({ freq: 311, to: 277, duration: 0.42, type: "triangle", gain: 0.18, when: 0.2 });
  }
  keep() {
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this.tone({ freq, duration: 0.45, type: "triangle", gain: 0.13, when: i * 0.07 });
    });
  }
  tone(o) {
    const ctx = this.ctx;
    if (!this.on) return;
    playTone(ctx, this.sfxBus, ctx.currentTime + (o.when ?? 0), o);
  }
  noise(o) {
    const ctx = this.ctx;
    if (!this.on) return;
    playNoise(ctx, this.sfxBus, this.noiseBuffer, ctx.currentTime + (o.when ?? 0), o);
  }
}
function playTone(ctx, out, t0, o) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = o.type;
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.duration);
  env.gain.setValueAtTime(1e-4, t0);
  env.gain.exponentialRampToValueAtTime(o.gain, t0 + (o.attack ?? 8e-3));
  env.gain.exponentialRampToValueAtTime(1e-4, t0 + o.duration);
  osc.connect(env).connect(out);
  osc.start(t0);
  osc.stop(t0 + o.duration + 0.02);
}
function playNoise(ctx, out, buffer, t0, o) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = o.type;
  filter.frequency.setValueAtTime(o.filter, t0);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t0 + o.duration);
  const env = ctx.createGain();
  env.gain.setValueAtTime(o.gain, t0);
  env.gain.exponentialRampToValueAtTime(1e-4, t0 + o.duration);
  src.connect(filter).connect(env).connect(out);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + o.duration + 0.02);
}
export {
  Sound
};
