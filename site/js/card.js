// The clips on the game cards. Each plays once, when its card comes into view.
// Without this script, or with reduced motion, a card simply shows its poster.
// data-first: a different picture to start from, when the poster is the clip's last frame.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (const card of document.querySelectorAll('.film')) {
  const film = card.querySelector('video'), poster = film.poster;
  const settle = () => card.classList.remove('rolling');
  const giveUp = () => { film.poster = poster; film.removeAttribute('src'); film.load(); settle(); };
  card.classList.add('rolling');
  if (film.dataset.first) film.poster = film.dataset.first;
  film.addEventListener('ended', settle);
  film.addEventListener('error', giveUp, { once: true });
  new IntersectionObserver(([e], eye) => {
    if (e.isIntersecting) { film.preload = 'auto'; eye.disconnect(); }
  }, { rootMargin: '100%' }).observe(card);
  new IntersectionObserver(([e], eye) => {
    if (e.isIntersecting) { eye.disconnect(); film.play().catch(giveUp); }
  }, { threshold: .55 }).observe(card);
}
