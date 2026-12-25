// English or Turkish. The page holds both; this only decides which one shows. ?lang=tr opens it in Turkish.
const root = document.documentElement, KEY = 'museum-lang', listeners = [];
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let now = new URLSearchParams(location.search).get('lang') || saved() || 'en'; if (now !== 'tr') now = 'en';
root.lang = now;
export const say = (pair) => pair[now === 'tr' ? 1 : 0], lang = () => now, onLang = (fn) => { listeners.push(fn); fn(); };
export function setLang(l) { now = l; root.lang = l; try { localStorage.setItem(KEY, l); } catch { /* private mode: it just will not be remembered */ } for (const fn of listeners) fn(); }
