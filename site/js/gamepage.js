// Where's My Car? The opening shot follows the scroll.
import { filmstrip, clamp, calm } from './filmstrip.js';
import './clips.js';
const rise = document.querySelector('.rise');
const open = document.getElementById('open');
const count = document.getElementById('count');
const film = filmstrip(document.getElementById('film'), 'assets/wmc', { w: 115, t: 58 });
let at = 0;

function tick() {
  const box = rise.getBoundingClientRect();
  document.body.classList.toggle('past', box.bottom < 40);
  if (box.bottom > 0) {
    const goal = calm ? 0 : clamp(-box.top / (box.height - innerHeight));
    at += (goal - at) * (Math.abs(goal - at) > .3 ? 1 : .16);
    film.draw(at / .9);
    const o = 1 - clamp((at - .1) / .14);
    open.style.opacity = o;
    open.style.visibility = o ? 'visible' : 'hidden';
    count.style.opacity = clamp((at - .76) / .12);
  }
  requestAnimationFrame(tick);
}
film.start();
tick();
