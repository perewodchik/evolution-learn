import { initNav } from './nav.js';
import { CHAPTERS } from './chapters.js';
initNav();

// four stretches of the story; each gets its own light, as on the chapter pages
const ERAS = [
  { key: 'water', name: 'В воде', span: '3,5 млрд — 700 млн лет назад', big: 'около 3 млрд лет', cap: 'до выхода на сушу почти вся жизнь с фотосинтезом оставалась в воде', from: 1, to: 4 },
  { key: 'land', name: 'Выход на сушу', span: '470 — 400 млн лет назад', big: '70 млн лет', cap: 'от плёнки на мокрых камнях до ветвистых стеблей', from: 5, to: 8 },
  { key: 'forest', name: 'Первые леса', span: '400 — 360 млн лет назад', big: '40 млн лет', cap: 'от голого стебля до деревьев с листьями и семенами', from: 9, to: 12 },
  { key: 'bloom', name: 'Хвоя и цветы', span: 'с 310 млн лет назад до сегодня', big: '310 млн лет', cap: 'семенные растения расходятся по всей суше', from: 13, to: 15 },
];
const pic = (src) => (src ? `<img src="${src}" alt="" loading="lazy">` : '');

// the procession: every chapter's model in a row, growing from a speck of bacteria to a tree
const proc = document.querySelector('.proc');
proc.innerHTML = ERAS.map((e) => {
  const items = CHAPTERS.slice(e.from - 1, e.to).map((c) => {
    const s = (0.42 + 0.58 * (c.n - 1) / 14).toFixed(3);
    return `<li><a href="${c.id}.html" style="--s:${s}" aria-label="Глава ${c.n}: ${c.title}"><span class="fig">${pic(c.img)}</span><span class="p-l">${c.label.replace('Цианобактерии', 'Циано\u00adбактерии')}</span></a></li>`;
  }).join('');
  return `<section class="band era-${e.key}"><div class="band-h"><b>${e.name}</b><span>${e.span}</span></div><ol>${items}</ol></section>`;
}).join('');

// chapters grouped by era, each era on its own field
document.querySelector('.eras').innerHTML = ERAS.map((e) => {
  const cards = CHAPTERS.slice(e.from - 1, e.to).map((c) => {
    const p = c.photo ? `<span class="thumb photo">${pic(c.photo)}</span>` : `<span class="thumb">${pic(c.img)}</span>`;
    return `<li><a href="${c.id}.html">${p}<span class="c-n">Глава ${c.n}</span><span class="c-t">${c.title}</span><span class="c-w">${c.when}</span></a></li>`;
  }).join('');
  return `<section class="era era-${e.key}"><div class="wrap"><header class="era-h"><h3>${e.name}</h3><p class="era-span">${e.span}</p><p class="era-big"><b>${e.big}</b><span>${e.cap}</span></p></header><ol class="ch-grid">${cards}</ol></div></section>`;
}).join('');
