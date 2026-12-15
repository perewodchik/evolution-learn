import { LINES, NODES } from './data.js';
import { topbar, BY_ID, branchUrl, chapterUrl, photoUrl, srcset, credit, filePage, esc, photo } from './common.js';
import { CHAPTERS } from './chapters.js';
import { mount } from './anims.js';

topbar('chapter');
const main = document.getElementById('main');
const id = new URLSearchParams(location.search).get('c');
const i = CHAPTERS.findIndex(c => c.id === id);
const c = CHAPTERS[i];

// **bold** after escaping
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const capOf = k => {
  for (const n of NODES) if (n.cap?.[k]) return n.cap[k];
  return '';
};

function fig(k, cap, cls = '', eager = false) {
  if (!photo(k)) return '';
  const sizes = cls === 'hero' ? '(max-width: 1240px) 96vw, 1200px' : cls === 'half' ? '(max-width: 700px) 92vw, 380px' : '(max-width: 760px) 92vw, 720px';
  return `<figure class="ph ${cls}"><img src="${photoUrl(k, 960)}" srcset="${srcset(k)}" sizes="${sizes}" alt="${esc(cap || capOf(k))}"${eager ? '' : ' loading="lazy"'}>
    <figcaption>${esc(cap || '')}<span class="credit"><a href="${filePage(k)}">${esc(credit(k))}</a></span></figcaption></figure>`;
}

function block(b) {
  if (typeof b === 'string') return `<p>${md(b)}</p>`;
  if (b.ph) return fig(b.ph, b.cap);
  if (b.pair) return `<div class="pair">${b.pair.map(([k, cap]) => fig(k, cap, 'half')).join('')}</div>`;
  if (b.anim) return `<figure class="anim-host" data-anim="${b.anim}" data-cap="${esc(b.cap || '')}"></figure>`;
  if (b.ev) return `<aside class="ev"><h2>Откуда мы это знаем</h2><p>${md(b.ev)}</p></aside>`;
  return '';
}

if (!c) {
  document.title = 'Глава не найдена · Ветви животных';
  main.innerHTML = `<section class="hero"><h1>Такой главы нет</h1><p class="lead">Возможно, ссылка устарела. <a href="./">Открыть список глав</a></p></section>`;
} else {
  document.title = `${c.title} · Ветви животных`;
  document.querySelector('meta[name="description"]').setAttribute('content', c.lede);
  main.style.setProperty('--c', LINES[c.line]);
  const prev = CHAPTERS[i - 1], next = CHAPTERS[i + 1];
  const br = c.branches.filter(b => BY_ID[b]);
  main.innerHTML = `
  <header class="chead">
    <p class="chn">Глава ${c.n} из ${CHAPTERS.length} · ${esc(c.when)}</p>
    <h1>${esc(c.title)}</h1>
    <p class="lead">${esc(c.lede)}</p>
  </header>
  ${fig(c.hero, c.heroCap || capOf(c.hero), 'hero', true)}
  <article class="chbody">${c.body.map(block).join('')}</article>
  ${br.length ? `<section aria-labelledby="br-h"><h2 id="br-h">Эти ветви на древе</h2>
    <p class="measure muted">У каждой ветви своя статья: когда отделилась, что на ней появилось, кто на ней живёт.</p>
    <ul class="chbr">${br.map(b => { const n = BY_ID[b]; return `<li><a href="${branchUrl(b)}"><i style="background:${LINES[n.line]}"></i>${esc(n.ru)}${n.end ? ' †' : ''}</a><span>${esc(n.lead)}</span></li>`; }).join('')}</ul></section>` : ''}
  <section><nav class="pager" aria-label="Соседние главы">${prev ? `<a href="${chapterUrl(prev.id)}"><small>Глава ${prev.n}</small><b>${esc(prev.title)}</b></a>` : `<a href="./"><small>Начало</small><b>Все главы</b></a>`}${next ? `<a class="next" href="${chapterUrl(next.id)}"><small>Глава ${next.n}</small><b>${esc(next.title)}</b></a>` : `<a class="next" href="tree.html"><small>Дальше</small><b>Древо со статьями</b></a>`}</nav></section>`;
  main.querySelectorAll('.anim-host').forEach(el => mount(el, el.dataset.anim));
}
