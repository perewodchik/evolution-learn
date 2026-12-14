import { initNav } from './nav.js';
import { CHAPTERS } from './chapters.js';
initNav();
const grid = document.querySelector('.ch-grid');
for (const c of CHAPTERS) {
  const li = document.createElement('li');
  const pic = c.photo ? `<div class="thumb photo-thumb"><img src="${c.photo}" alt="" loading="lazy"></div>` : `<div class="thumb">${c.img ? `<img src="${c.img}" alt="" loading="lazy">` : ''}</div>`;
  li.innerHTML = `<a href="${c.id}.html">${pic}<div class="c-body"><div class="c-n">Глава ${c.n} · ${c.when}</div><div class="c-t">${c.title}</div></div></a>`;
  grid.append(li);
}
