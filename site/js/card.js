// The clips on the cards. A clip plays when its card comes into view, and once more every time it comes back or the mouse goes over it.
// A clip with "loop" keeps going for as long as you can see it. Without this script, or with reduced motion, a card simply shows its poster.
// data-first: a different picture to start from, when the poster is the clip's last frame.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const card of document.querySelectorAll('.film')) {
  const film = card.querySelector('video'), poster = film.poster; let broken = false;
  const settle = () => card.classList.remove('rolling');
  const giveUp = () => { broken = true; film.poster = poster; film.removeAttribute('src'); film.replaceChildren(); film.load(); settle(); };
  // leaving the screen while a clip is still starting is not a failure
  const roll = () => { if (broken || !film.paused) return; card.classList.add('rolling'); film.play().catch((e) => e.name !== 'AbortError' && giveUp()); };
  card.classList.add('rolling');
  if (film.dataset.first) film.poster = film.dataset.first;
  film.addEventListener('ended', settle);
  film.addEventListener('error', () => broken || giveUp());
  new IntersectionObserver(([e], eye) => {
    if (e.isIntersecting) { film.preload = 'auto'; eye.disconnect(); }
  }, { rootMargin: '100%' }).observe(card);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) roll(); else if (film.loop) film.pause();
  }, { threshold: .55 }).observe(card);
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && film.ended) roll(); });
}
