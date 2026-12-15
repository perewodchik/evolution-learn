// Top bar with the chapter menu, prev/next arrows and a progress strip; pager cards at the end of a chapter.
import { CHAPTERS } from './chapters.js';
import { mountSiteSwitch } from '/shared/sites.js';

const el = (tag, attrs = {}, html = '') => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (html) e.innerHTML = html;
  return e;
};
const thumb = (c) => (c.img ? `<img src="${c.img}" alt="" loading="lazy" width="64" height="64">` : '<span class="ph"></span>');

export function initNav() {
  const bar = document.getElementById('topbar');
  const n = +document.body.dataset.ch || 0;
  const cur = CHAPTERS[n - 1];
  const prev = CHAPTERS[n - 2], next = n ? CHAPTERS[n] : CHAPTERS[0];

  const btn = el('button', { type: 'button', class: 'nav-menu-btn', 'aria-expanded': 'false', 'aria-controls': 'menu' },
    cur ? `<span class="n">${n}.</span><span class="t">${cur.label}</span>` : '<span class="t">Главы</span>');
  const aPrev = el('a', { class: `nav-arrow prev${prev ? '' : ' off'}`, href: prev ? `${prev.id}.html` : '#', 'aria-label': prev ? `Назад: ${prev.label}` : 'Назад' }, '‹');
  const aNext = el('a', { class: `nav-arrow next${next ? '' : ' off'}`, href: next ? `${next.id}.html` : '#', 'aria-label': next ? `Дальше: ${next.label}` : 'Дальше' }, '›');
  // the three sibling sites: plants, fungi, animals
  const sw = el('nav', { 'aria-label': 'Летописи' });
  mountSiteSwitch(sw, 'plants');
  bar.append(sw, btn, aPrev, aNext);
  const hero = document.querySelector('.hero');
  if (hero) {
    const hsw = el('nav', { class: 'hero-switch', 'aria-label': 'Летописи' });
    mountSiteSwitch(hsw, 'plants');
    hero.prepend(hsw);
  }

  if (n) {
    const prog = el('div', { id: 'progress', 'aria-hidden': 'true' });
    CHAPTERS.forEach((c) => prog.append(el('a', { href: `${c.id}.html`, tabindex: '-1', class: c.n < n ? 'done' : c.n === n ? 'cur' : '' })));
    bar.append(prog);
  }

  // menu
  const menu = el('nav', { id: 'menu', 'aria-label': 'Все главы', hidden: '' });
  const ol = el('ol');
  for (const c of CHAPTERS) {
    const li = el('li');
    li.append(el('a', { href: `${c.id}.html`, class: c.n === n ? 'cur' : '' },
      `${c.img ? `<img src="${c.img}" alt="" loading="lazy" width="56" height="56">` : '<span class="ph"></span>'}<span><span class="m-n">Глава ${c.n}</span><span class="m-t">${c.label}</span><span class="m-w">${c.when}</span></span>`));
    ol.append(li);
  }
  const msw = el('nav', { class: 'menu-switch', 'aria-label': 'Летописи' });
  mountSiteSwitch(msw, 'plants');
  menu.append(msw, ol, el('div', { class: 'm-more' }, '<a href="index.html">Начало</a><a href="graphics.html">Вся история на шкале</a><a href="sources.html">Источники</a>'));
  document.body.append(menu);
  const setOpen = (o) => {
    menu.hidden = !o;
    btn.setAttribute('aria-expanded', String(o));
    document.body.classList.toggle('menu-open', o);
    if (o) menu.querySelector('a.cur, a')?.focus({ preventScroll: true });
  };
  btn.addEventListener('click', () => setOpen(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target === menu) setOpen(false); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey || /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' && prev && n) location.href = `${prev.id}.html`;
    if (e.key === 'ArrowRight' && next && n) location.href = `${next.id}.html`;
  });

  // pager at the end of a chapter
  const pager = document.querySelector('.pager');
  if (pager && n) {
    if (prev) pager.append(el('a', { class: 'prev', href: `${prev.id}.html` }, `${thumb(prev)}<span><span class="p-dir">← Глава ${prev.n}</span><span class="p-t">${prev.label}</span></span>`));
    if (next) pager.append(el('a', { class: 'next', href: `${next.id}.html` }, `${thumb(next)}<span><span class="p-dir">Глава ${next.n} →</span><span class="p-t">${next.label}</span></span>`));
    else pager.append(el('a', { class: 'next', href: 'graphics.html' }, `<span class="ph"></span><span><span class="p-dir">Итоги →</span><span class="p-t">Вся история на шкале</span></span>`));
  }
}
