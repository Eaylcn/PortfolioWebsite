// What the panel shows for each number: its name, range, what it changes and why it has the value it has.
import { through } from './rules.js';

const pct = v => `${Math.round(v * 100)}%`;
// 5% says little on its own, 1 in 20 does
const odds = v => { const n = Math.round(1 / v); return v === 1 ? '100%, every hit' : v && Math.abs(n * v - 1) < 0.04 ? `${pct(v)}, 1 in ${n}` : pct(v); };
const guard = v => (v ? `${v}, stops ${pct(1 - through(v))}` : '0');

export const NAMES = { sword: 'Sword', axe: 'Axe', spell: 'Spell', plain: 'Plain', armored: 'Armored', cloaked: 'Cloaked' };
const same = 'Double is easy to notice and easy to count with. It’s the same for all three weapons, so there’s one thing less to remember.';
const health = 'It’s the same for all three dummies, so the only difference between them is what they wear.';

export const WEAPON_ROWS = [
  { id: 'damage', name: 'Damage', min: 5, max: 150, step: 1, show: v => `${v}`, what: 'What one hit does before armor or magic resistance.', why: {
    sword: 'It’s low on purpose. The sword gets its damage from hitting often.',
    axe: 'One hit takes about a fifth of a full health bar. It’s slow, so every hit has to count.',
    spell: 'Between the sword and the axe, because armor does nothing against it.' } },
  { id: 'rate', name: 'Hits per second', min: 0.3, max: 4, step: 0.05, show: v => v.toFixed(2), what: 'How often it hits while you keep attacking.', why: {
    sword: 'It swings more than twice as often as the axe, so you feel the difference right away.',
    axe: 'You wait 1.3 seconds between swings. I didn’t want it slower than that, because then you’re only waiting.',
    spell: 'Without anything in the way it’s the slowest way to break a dummy, so you don’t use it for everything.' } },
  { id: 'chance', name: 'Crit chance', min: 0, max: 1, step: 0.01, show: odds, what: 'How many of your hits are lucky ones.', why: {
    sword: 'It hits often, so it can be lucky often without one crit deciding the fight.',
    axe: 'Half of what the sword has. The axe already hits hard enough.',
    spell: 'Almost never. The spell is the one you can count on.' } },
  { id: 'crit', name: 'Crit damage', min: 1, max: 5, step: 0.1, show: v => `${v.toFixed(1)}×`, what: 'What a lucky hit is multiplied by.', why: { sword: same, axe: same, spell: same } },
  { id: 'pierce', name: 'Ignores armor', nameSpell: 'Ignores resistance', min: 0, max: 1, step: 0.05, show: pct, what: 'The part of the armor this weapon goes straight through.', whatSpell: 'The part of the magic resistance the spell goes straight through.', why: {
    sword: 'None at all. Armor is supposed to be a problem for the sword.',
    axe: 'This is what the axe is for. The more armor there is, the further it gets ahead of the sword.',
    spell: 'None at all. Magic resistance should make you put the book away.' } },
];
export const DUMMY_ROWS = [
  { id: 'health', name: 'Health', min: 50, max: 1000, step: 10, show: v => `${v}`, what: 'How much it takes before the dummy breaks.', why: { plain: health, armored: health, cloaked: health } },
  { id: 'armor', name: 'Armor', min: 0, max: 400, step: 5, show: guard, what: 'Makes sword and axe hits smaller. 100 stops half of the damage, 200 stops two thirds.', why: {
    plain: 'It wears nothing, so you can see what the weapons do when nothing is in the way.',
    armored: 'The sword still works here, it just needs more than twice as long.',
    cloaked: 'That’s the small shield. Without it the sword would be the answer here too.' } },
  { id: 'resist', name: 'Magic resistance', min: 0, max: 400, step: 5, show: guard, what: 'The same as armor, but only for spells.', why: {
    plain: 'It wears nothing, so you can see what the weapons do when nothing is in the way.',
    armored: 'A bucket and a shield don’t help against magic.',
    cloaked: 'The cloak stops more than half of every spell.' } },
];
export const rowsOf = id => (id in { sword: 1, axe: 1, spell: 1 } ? WEAPON_ROWS : DUMMY_ROWS);
export const label = (row, id) => (id === 'spell' && row.nameSpell) || row.name;
export const about = (row, id) => (id === 'spell' && row.whatSpell) || row.what;
