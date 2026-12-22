// The clips on the game pages play while they are on screen, and each has a pause button.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ICON = { stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>', go: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l16-9z"/></svg>' };
const seen = new IntersectionObserver(list => {
  for (const { target: v, isIntersecting } of list) {
    if (isIntersecting && !v.held) v.play().catch(() => {});
    else v.pause();
  }
}, { threshold: .35 });
for (const v of document.querySelectorAll('video')) {
  v.held = calm;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'halt';
  const face = () => { b.innerHTML = v.held ? ICON.go : ICON.stop; b.setAttribute('aria-label', v.held ? 'Play clip' : 'Pause clip'); };
  b.onclick = () => { v.held = !v.held; face(); v.held ? v.pause() : v.play().catch(() => {}); };
  face();
  v.after(b);
  seen.observe(v);
}

for (const more of document.querySelectorAll('.more')) {
  more.addEventListener('toggle', () => { more.querySelector('summary span').textContent = more.open ? 'Hide' : 'Show'; });
}
