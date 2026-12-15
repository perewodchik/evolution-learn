import { PHOTOS } from './photos.js';
import { NODES } from './data.js';

export const BY_ID = Object.fromEntries(NODES.map(n => [n.id, n]));
export const kids = id => NODES.filter(n => n.p === id);
export function path(id) {
  const out = [];
  for (let n = BY_ID[id]; n; n = BY_ID[n.p]) out.unshift(n);
  return out;
}
export const branchUrl = id => `branch.html?b=${encodeURIComponent(id)}`;
export const chapterUrl = id => `chapter.html?c=${encodeURIComponent(id)}`;

const BASE = 'https://upload.wikimedia.org/wikipedia/commons';
const enc = s => encodeURIComponent(s).replace(/%2C/g, ',');

export function photoUrl(key, px) {
  const p = PHOTOS[key];
  if (!p) return '';
  const f = enc(p.file);
  if (!px || p.w <= px) return `${BASE}/${p.path}/${f}`;
  return `${BASE}/thumb/${p.path}/${f}/${px}px-${f}`;
}
export function srcset(key) {
  const p = PHOTOS[key];
  return [500, 960, 1280].filter(w => w < p.w).map(w => `${photoUrl(key, w)} ${w}w`)
    .concat([`${photoUrl(key, Math.min(p.w, 1920))} ${Math.min(p.w, 1920)}w`]).join(', ');
}
export const filePage = key => `https://commons.wikimedia.org/wiki/File:${enc(PHOTOS[key].file)}`;
export function credit(key) {
  const p = PHOTOS[key];
  return `Фото: ${p.author}, ${p.lic}, Викисклад`;
}
export const photo = key => PHOTOS[key];

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Top bar with the switcher between the three sites.
export function topbar(active = 'home') {
  const el = document.querySelector('.top');
  if (!el) return;
  el.innerHTML = `
    <a class="brand" href="./"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 22H11M11 22V8H24M11 15H20M11 22H24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11" cy="8" r="2.6" fill="var(--bg)" stroke="currentColor" stroke-width="2"/><circle cx="11" cy="15" r="2.6" fill="var(--bg)" stroke="currentColor" stroke-width="2"/></svg><span>Ветви животных</span></a>
    <nav class="sites" aria-label="Другие сайты">
      <a href="/">Растения</a>
      <a href="/fungi/" data-fungi>Грибы</a>
      <a href="./" aria-current="page">Животные</a>
    </nav>
    <nav class="local" aria-label="Разделы">
      <a href="./"${active === 'home' ? ' aria-current="page"' : active === 'chapter' ? ' aria-current="true"' : ''}>Главы</a>
      <a href="tree.html"${active === 'tree' ? ' aria-current="page"' : active === 'branch' ? ' aria-current="true"' : ''}>Древо</a>
      <a href="sources.html"${active === 'sources' ? ' aria-current="page"' : ''}>Источники</a>
    </nav>`;
  // The fungi site is built separately; until it is online the link stays as plain text.
  const f = el.querySelector('[data-fungi]');
  fetch('/fungi/', { method: 'HEAD' }).then(r => {
    if (!r.ok) throw 0;
  }).catch(() => {
    const s = document.createElement('span');
    s.className = 'soon';
    s.textContent = 'Грибы скоро';
    f.replaceWith(s);
  });
}

export function fmtMa(t) {
  if (t == null) return '';
  return `${String(Math.round(t)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} млн лет назад`;
}
