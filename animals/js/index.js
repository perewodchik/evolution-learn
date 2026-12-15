import { LINES } from './data.js';
import { topbar, BY_ID, branchUrl, chapterUrl, photoUrl, srcset, esc } from './common.js';
import { CHAPTERS } from './chapters.js';

topbar('home');

document.getElementById('chlist').innerHTML = CHAPTERS.map(c => `<li style="--c:${LINES[c.line]}">
  <a href="${chapterUrl(c.id)}">
    <img src="${photoUrl(c.hero, 500)}" srcset="${srcset(c.hero)}" sizes="(max-width: 619px) 34vw, 200px" alt="" loading="lazy">
    <span class="tx"><span class="n">Глава ${c.n} · ${esc(c.when)}</span><b>${esc(c.title)}</b><span class="ld">${esc(c.lede)}</span></span>
  </a></li>`).join('');

const keyIds = ['porifera', 'cnidaria', 'bilateria', 'arthropoda', 'mollusca', 'echinodermata', 'vertebrata', 'tetrapoda', 'mammalia', 'dinosauria', 'aves'];
document.getElementById('chips').innerHTML = keyIds.map(id => {
  const n = BY_ID[id];
  return `<li><a href="${branchUrl(id)}"><i style="background:${LINES[n.line]}"></i>${esc(n.short || n.ru)}</a></li>`;
}).join('');
