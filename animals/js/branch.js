import { NODES, LINES, SOURCES } from './data.js';
import { topbar, chapterUrl, BY_ID, kids, path, branchUrl, photoUrl, srcset, credit, filePage, esc, photo } from './common.js';
import { drawTree } from './tree.js';
import { CHAPTERS } from './chapters.js';

topbar('branch');
const main = document.getElementById('main');
const id = new URLSearchParams(location.search).get('b');
const n = BY_ID[id];

if (!n) {
  document.title = 'Ветвь не найдена · Ветви животных';
  main.innerHTML = `<section class="hero"><h1>Такой ветви нет</h1><p class="lead">Возможно, ссылка устарела. <a href="tree.html">Открыть всё древо</a></p></section>`;
} else {
  render();
}

function fig(k, cls = '') {
  const cap = n.cap?.[k] || '';
  const sizes = cls === 'hero' ? '(max-width: 860px) 92vw, 600px' : '(max-width: 620px) 92vw, 380px';
  return `<figure><img src="${photoUrl(k, 960)}" srcset="${srcset(k)}" sizes="${sizes}" alt="${esc(cap || n.ru)}"${cls === 'hero' ? '' : ' loading="lazy"'}>
    <figcaption>${esc(cap)}<span class="credit"><a href="${filePage(k)}">${esc(credit(k))}</a></span></figcaption></figure>`;
}

function render() {
  document.title = `${n.ru} · Ветви животных`;
  const desc = document.querySelector('meta[name="description"]');
  desc.setAttribute('content', `${n.ru} (${n.lat}): ${n.lead}`);
  const col = LINES[n.line];
  main.style.setProperty('--c', col);

  const chain = path(n.id);
  const route = `<nav class="route" aria-label="Путь от корня древа"><ol>${chain.map(s => {
    const c = LINES[s.line];
    return `<li style="--c:${c}"><i class="dot"></i>${s.id === n.id ? `<span aria-current="page">${esc(s.short || s.ru)}</span>` : `<a href="${branchUrl(s.id)}">${esc(s.short || s.ru)}</a>`}</li>`;
  }).join('')}</ol></nav>`;

  const parent = BY_ID[n.p];
  const ch = kids(n.id);
  const facts = [];
  if (parent) facts.push(['Отделилась', `около ${parent.t} млн лет назад`]);
  if (ch.length) facts.push(['Разделилась дальше', `около ${n.t} млн лет назад`]);
  if (n.end) facts.push(['Вымерла', `${n.end} млн лет назад`, 'gone']);
  else if (n.n) facts.push(['Видов сейчас', n.n]);
  if (n.first) facts.push(['Первые находки', n.first]);
  const ph = (n.ph || []).filter(k => photo(k));
  const inCh = CHAPTERS.filter(c => c.branches.includes(n.id));

  const head = `<header class="bhead${ph.length ? '' : ' nophoto'}">
    <div><div class="bar"></div><h1>${esc(n.ru)}${n.end ? ' †' : ''}</h1><p class="lat">${esc(n.lat)}</p><p class="lead">${esc(n.lead)}</p>${inCh.length ? `<p class="inch">Подробнее в ${inCh.length > 1 ? 'главах' : 'главе'} ${inCh.map(c => `<a href="${chapterUrl(c.id)}">«${esc(c.title)}»</a>`).join(', ')}</p>` : ''}
    <dl class="facts">${facts.map(([a, b, c]) => `<div><dt>${a}</dt><dd${c ? ` class="${c}"` : ''}>${esc(b)}</dd></div>`).join('')}</dl></div>
    ${ph.length ? fig(ph[0], 'hero') : ''}
  </header>`;

  const adds = n.adds?.length ? `<aside class="side"><h2>Что появилось на этой ветке</h2><ul class="adds">${n.adds.map(a => `<li>${esc(a)}</li>`).join('')}</ul></aside>` : '';
  const body = `<section class="cols" aria-label="Рассказ"><div class="body">${n.text.map(p => `<p>${esc(p)}</p>`).join('')}</div>${adds}</section>`;

  const treeRoot = ch.length ? n.id : (n.p || n.id);
  const treeSec = `<section aria-labelledby="map-h"><h2 id="map-h">Место на древе</h2>
    <p class="measure muted">${ch.length ? 'Эта ветвь и всё, что из неё выросло.' : 'Эта ветвь и её ближайшая родня.'}<span id="later-note"></span></p>
    <div class="figure"><div class="treebox" id="subtree"></div></div></section>`;

  const kidsSec = ch.length ? `<section aria-labelledby="k-h"><h2 id="k-h">Ветви внутри</h2><ul class="kids">${ch.map(k => `<li><a href="${branchUrl(k.id)}">${esc(k.ru)}${k.end ? ' †' : ''}</a> <span class="tag">${k.n ? esc(k.n) + ' видов' : k.end ? 'вымерли ' + k.end + ' млн лет назад' : ''}</span><p>${esc(k.lead)}</p></li>`).join('')}</ul>
    ${n.later?.length ? `<p class="soonlist" style="margin-top:16px">Позже здесь появятся: ${n.later.map(esc).join(', ')}.</p>` : ''}</section>`
    : n.later?.length ? `<section aria-labelledby="k-h"><h2 id="k-h">Ветви внутри</h2><p class="soonlist">Пока не нарисованы, появятся позже: ${n.later.map(esc).join(', ')}.</p></section>` : '';

  const sis = parent ? kids(parent.id).filter(s => s.id !== n.id) : [];
  const sisSec = sis.length ? `<p class="muted" style="margin-top:18px">${sis.length > 1 ? 'Сестринские ветви' : 'Сестринская ветвь'}: ${sis.map(s => `<a href="${branchUrl(s.id)}">${esc(s.ru)}</a>`).join(', ')}.</p>` : '';

  const more = ph.slice(1);
  const gal = more.length ? `<section aria-labelledby="g-h"><h2 id="g-h">Ещё фото</h2><div class="gallery">${more.map(k => fig(k)).join('')}</div></section>` : '';

  const order = NODES.map(x => x.id);
  const i = order.indexOf(n.id);
  const prev = BY_ID[order[i - 1]], next = BY_ID[order[i + 1]];
  const pager = `<section><nav class="pager" aria-label="Соседние страницы">${prev ? `<a href="${branchUrl(prev.id)}"><small>Назад</small><b>${esc(prev.ru)}</b></a>` : '<span></span>'}${next ? `<a class="next" href="${branchUrl(next.id)}"><small>Дальше</small><b>${esc(next.ru)}</b></a>` : ''}</nav></section>`;

  const src = n.src?.length ? `<section aria-labelledby="s-h"><h2 id="s-h">Источники</h2><ol class="src">${n.src.map(s => `<li>${esc(SOURCES[s])}</li>`).join('')}</ol></section>` : '';

  main.innerHTML = route + head + body + treeSec + (kidsSec ? kidsSec.replace('</section>', sisSec + '</section>') : (sisSec ? `<section>${sisSec}</section>` : '')) + gal + src + pager;
  const rt = main.querySelector('.route');
  rt.scrollLeft = rt.scrollWidth;
  const box = document.getElementById('subtree');
  drawTree(box, { root: treeRoot, focus: n.id, later: true, label: `Ветвь «${n.ru}» на шкале времени` });
  if (box.dataset.later) document.getElementById('later-note').textContent = ' Пунктиром отмечены группы, которые появятся на сайте позже; их развилки нарисованы условно.';
}

