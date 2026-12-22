// What the panel shows for each number: its name, range, what it changes and why it has the value it has.
import { DEFAULTS as D, GAPS, LEVEL, airTime, reach, startDistance, stopDistance, steamCross } from './game.js';

const m = v => `${v.toFixed(1)} m`;
const s = v => `${v.toFixed(2)} s`;
const ms = v => `${Math.round(v * 1000)} ms`;
const tallest = Math.max(...GAPS.map(g => g.dy));
const widest = Math.max(...GAPS.map(g => g.width));

export const GROUPS = [
  ['Jump', [
    { id: 'gravity', name: 'Gravity', min: 10, max: 80, step: 1, show: v => `${v} m/s²`, what: 'How quickly a jump is over. The height stays the same.', why: `A full jump takes ${s(airTime(D))}. Much longer and you’re floating, much shorter and you can’t steer it.` },
    { id: 'jump', name: 'Jump height', min: 1, max: 7, step: 0.1, show: m, what: 'How high you go if you hold the button. You also land further away.', why: `The biggest step up is ${m(tallest)}. With ${m(D.jump)} you get up there without a perfect jump.` },
    { id: 'fall', name: 'Fall weight', min: 1, max: 3, step: 0.1, show: v => `${v.toFixed(1)}×`, what: 'Pulls you down harder once you’re past the top.', why: 'There isn’t much to do while you fall, so I made that part quicker.' },
  ]],
  ['Run', [
    { id: 'speed', name: 'Run speed', min: 3, max: 16, step: 0.1, show: v => `${v.toFixed(1)} m/s`, what: 'How fast you run. Jumps get longer or shorter with it.', why: `At this speed a full jump covers ${m(reach(D))}. The widest gap is ${m(widest)}.` },
    { id: 'accel', name: 'Time to full speed', min: 0.02, max: 0.7, step: 0.01, show: s, what: 'How long it takes to get up to speed. Stopping is a bit quicker.', why: `You stop in about ${m(stopDistance(D))}, so you can run up to an edge without sliding off.` },
  ]],
  ['Forgiveness', [
    { id: 'coyote', name: 'Late jump', min: 0, max: 0.3, step: 0.01, show: ms, what: 'How long you can still jump after running off the edge.', why: `Everybody presses a bit late sometimes. At full speed this gives you ${m(D.speed * D.coyote)} past the edge.` },
    { id: 'buffer', name: 'Early press', min: 0, max: 0.3, step: 0.01, show: ms, what: 'If you press jump just before you land, the game remembers it for this long.', why: 'Without it that press does nothing, and it feels like the button is broken.' },
  ]],
  ['Level', [
    { id: 'rest', name: 'Steam break', min: 0.1, max: 4, step: 0.1, show: v => `${v.toFixed(1)} s`, what: 'How long the steam stays off between two bursts.', why: `Running through only takes ${s(steamCross(D))}. The rest is there so you can see it and decide.` },
    { id: 'lift', name: 'Lift round trip', min: 2, max: 12, step: 0.5, show: v => `${v.toFixed(1)} s`, what: 'How long the lift takes to go up and come back.', why: 'If you miss it you have to wait for the next one, and I didn’t want that wait to get boring.' },
  ]],
  ['Camera', [
    { id: 'ahead', name: 'Look ahead', min: 0, max: 7, step: 0.1, show: m, what: 'How far the camera looks ahead while you run.', why: 'You need to see the next roof before you get to it.' },
  ]],
];
export const PARAMS = GROUPS.flatMap(([, list]) => list);

// Whole sets of numbers, to feel the difference at once. Reset goes back to DEFAULTS.
export const PRESETS = [
  ['Floaty', { ...D, gravity: 13, jump: 3.6, fall: 1, speed: 6.5, accel: 0.4 }],
  ['Heavy', { ...D, gravity: 62, jump: 2.8, fall: 2.2, speed: 11, accel: 0.05 }],
  ['No help', { ...D, coyote: 0, buffer: 0 }],
];
