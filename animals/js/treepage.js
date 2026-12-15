import { NODES, LINES, EXTINCTIONS } from './data.js';
import { topbar, branchUrl, photoUrl, srcset, credit, filePage, esc, BY_ID } from './common.js';
import { drawTree } from './tree.js';

topbar('tree');
drawTree(document.getElementById('treebox'), { later: false, collapsed: ['cnidaria', 'ecdysozoa', 'spiralia', 'ambulacraria', 'gnathostomata'] });

const sw = c => `<svg class="sw" viewBox="0 0 30 30" aria-hidden="true"><line x1="2" x2="28" y1="15" y2="15" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="15" cy="15" r="7" fill="var(--bg)" stroke="${c}" stroke-width="3.4"/></svg>`;
const keyIds = ['metazoa', 'porifera', 'cnidaria', 'bilateria', 'ecdysozoa', 'arthropoda', 'spiralia', 'mollusca', 'deuterostomia', 'chordata', 'vertebrata', 'gnathostomata', 'tetrapoda', 'amniota', 'dinosauria'];
document.getElementById('lines-list').innerHTML = keyIds.map(id => {
  const n = BY_ID[id];
  const parentT = n.p ? BY_ID[n.p].t : null;
  return `<li>${sw(LINES[n.line])}<div><a href="${branchUrl(id)}">${esc(n.ru)}</a> <span class="t">около ${parentT} млн лет назад</span></div><p>${esc(n.lead)}</p></li>`;
}).join('');

const wit = [
  ['dickinsonia', 'metazoa', 'Дикинсония', 'около 558 млн лет'],
  ['kimberella', 'bilateria', 'Кимберелла', 'около 555 млн лет'],
  ['marrella', 'arthropoda', 'Маррелла', 'около 508 млн лет'],
  ['haikouichthys', 'vertebrata', 'Хайкоуихтис', 'около 518 млн лет'],
  ['tiktaalik', 'tetrapoda', 'Тиктаалик', 'около 375 млн лет'],
  ['archaeopteryx', 'dinosauria', 'Археоптерикс', 'около 150 млн лет'],
];
document.getElementById('strip').innerHTML = wit.map(([k, id, name, when]) => `
  <figure><a href="${branchUrl(id)}" tabindex="-1" aria-hidden="true"><img src="${photoUrl(k, 500)}" srcset="${srcset(k)}" sizes="(max-width: 620px) 80vw, 300px" alt="${esc(BY_ID[id].cap?.[k] || name)}" loading="lazy"></a>
  <figcaption><a href="${branchUrl(id)}">${name}</a>, ${when}. Ветвь «${esc(BY_ID[id].ru)}».<span class="cr"><a href="${filePage(k)}">${esc(credit(k))}</a></span></figcaption></figure>`).join('');

document.getElementById('ext-list').innerHTML = EXTINCTIONS.map(e => {
  const ended = NODES.filter(n => n.end && Math.abs(n.end - e.t) <= 14);
  const tail = ended.length ? ` Конец ветви: ${ended.map(n => `<a href="${branchUrl(n.id)}">${esc(n.ru.toLowerCase())}</a>`).join(', ')}.` : '';
  return `<li><div class="when">${e.t}<small>млн лет назад</small></div><div><b>${e.ru} вымирание</b><p>Исчезло ${e.lost} видов.${tail}</p></div></li>`;
}).join('');
