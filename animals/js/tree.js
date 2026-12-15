// Draws the tree as a collapsible outline: each branch is a row, its subgroups sit indented under it,
// and every branch with subgroups can be folded and unfolded. There is no time axis on purpose.
import { NODES, LINES } from './data.js';
import { BY_ID, kids, branchUrl, esc } from './common.js';

let uid = 0;

function path(id) {
  const out = [];
  for (let n = BY_ID[id]; n; n = BY_ID[n.p]) out.push(n.id);
  return out;
}

function countIn(id) {
  let c = 0;
  for (const k of kids(id)) c += 1 + countIn(k.id);
  return c;
}

function groups(n) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return `${n} группа`;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return `${n} группы`;
  return `${n} групп`;
}

function name(n) {
  const full = esc(n.ru) + (n.end ? ' †' : '');
  if (!n.short || n.short === n.ru) return full;
  return `<span class="full">${full}</span><span class="sh">${esc(n.short)}${n.end ? ' †' : ''}</span>`;
}

// opts: root, focus, later (show groups that come later), label, collapsed (ids folded by default)
export function drawTree(host, opts = {}) {
  const rootId = opts.root || NODES[0].id;
  const focus = opts.focus || null;
  const onPath = new Set(focus ? path(focus) : []);
  const tag = `${uid++}`;

  let withLater = !!opts.later;
  if (withLater) {
    const leaves = NODES.filter(n => !kids(n.id).length && path(n.id).includes(rootId));
    if (leaves.length > 16) withLater = false;
  }
  let anyLater = false;

  const storeKey = `animals-tree:${rootId}:${focus || ''}`;
  let shut;
  try { const s = sessionStorage.getItem(storeKey); if (s) shut = new Set(JSON.parse(s)); } catch (e) { /* private mode */ }
  if (!shut && !opts.collapsed && focus) {
    // On a branch page keep the branch itself open and fold the neighbours' insides.
    shut = new Set(NODES.filter(n => kids(n.id).length && path(n.id).includes(rootId) && !onPath.has(n.id) && !path(n.id).includes(focus)).map(n => n.id));
  }
  if (!shut) shut = new Set(opts.collapsed || []);
  for (const id of onPath) if (id !== focus) shut.delete(id);

  const item = (n, depth, pc) => {
    const ch = kids(n.id);
    const soon = withLater && n.later?.length ? n.later : [];
    if (soon.length) anyLater = true;
    const has = ch.length + soon.length > 0;
    const c = LINES[n.line];
    const closed = has && shut.has(n.id) && depth > 0;
    const cls = ['nd', has && 'has', closed && 'shut', n.end && 'gone', n.key && 'key', n.id === focus && 'focus'].filter(Boolean).join(' ');
    const total = countIn(n.id) + soon.length;
    const subId = `ot${tag}-${n.id}`;
    const mark = has
      ? `<button class="tg" type="button" aria-expanded="${!closed}" aria-controls="${subId}" aria-label="${closed ? 'Раскрыть' : 'Свернуть'} «${esc(n.ru)}», внутри ${groups(total)}"><span class="o" aria-hidden="true"></span></button>`
      : `<span class="dot" aria-hidden="true"></span>`;
    const pill = has ? `<span class="pill" aria-hidden="true">+${total}</span>` : '';
    const sub = has
      ? `<ul id="${subId}" style="--pc:${c}"${closed ? ' hidden' : ''}>${ch.map(k => item(k, depth + 1, c)).join('')}${soon.map(s => `<li class="nd soon" style="--c:${c}"><div class="rw"><span class="dot" aria-hidden="true"></span><span class="nm">${esc(s)}<span class="vh">, появится на сайте позже</span></span></div></li>`).join('')}</ul>`
      : '';
    return `<li class="${cls}" style="--c:${c}" data-id="${n.id}"><div class="rw">${mark}<a class="nm" href="${branchUrl(n.id)}"${n.id === focus ? ' aria-current="page"' : ''}>${name(n)}</a>${pill}</div>${sub}</li>`;
  };

  const body = item(BY_ID[rootId], 0, LINES[BY_ID[rootId].line]);
  host.innerHTML = `<div class="otbar"><button type="button" data-all="open">Раскрыть всё</button><button type="button" data-all="shut">Свернуть всё</button></div>
    <div class="otree" role="group" aria-label="${esc(opts.label || 'Древо животных')}"><ul>${body}</ul></div>`;
  host.dataset.later = anyLater ? '1' : '';
  const tree = host.querySelector('.otree');

  const save = () => {
    const ids = [...tree.querySelectorAll('li.shut')].map(li => li.dataset.id);
    try { sessionStorage.setItem(storeKey, JSON.stringify(ids)); } catch (e) { /* ignore */ }
  };

  // Indent by as much as fits: deep ladders get a tighter step so names keep room.
  const fit = () => {
    let deep = 0;
    for (const li of tree.querySelectorAll('li')) {
      if (li.closest('ul[hidden]')) continue;
      let d = 0;
      for (let p = li.parentElement; p && p !== tree; p = p.parentElement) if (p.tagName === 'UL') d++;
      deep = Math.max(deep, d - 1);
    }
    const W = tree.clientWidth || host.clientWidth || 360;
    const room = W < 620 ? 150 : 230;
    const step = Math.max(10, Math.min(W < 620 ? 22 : 28, Math.floor((W - room) / Math.max(1, deep))));
    tree.style.setProperty('--step', `${step}px`);
  };

  const set = (li, open, anim) => {
    const btn = li.querySelector(':scope > .rw > .tg');
    const ul = li.querySelector(':scope > ul');
    if (!btn || !ul) return;
    li.classList.toggle('shut', !open);
    ul.hidden = !open;
    btn.setAttribute('aria-expanded', open);
    const n = BY_ID[li.dataset.id];
    btn.setAttribute('aria-label', btn.getAttribute('aria-label').replace(/^(Раскрыть|Свернуть)/, open ? 'Свернуть' : 'Раскрыть'));
    if (open && anim) { ul.classList.remove('in'); void ul.offsetWidth; ul.classList.add('in'); }
    return n;
  };

  tree.addEventListener('click', e => {
    if (e.target.closest('a')) return;
    const rw = e.target.closest('.rw');
    if (!rw) return;
    const li = rw.parentElement;
    if (!li.classList.contains('has') || li === tree.querySelector('li')) return;
    set(li, li.classList.contains('shut'), true);
    fit(); save();
  });

  host.querySelector('.otbar').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const open = b.dataset.all === 'open';
    const all = [...tree.querySelectorAll('li.has')].slice(1);
    for (const li of all) set(li, open, false);
    if (open) tree.querySelector('ul').classList.add('in');
    fit(); save();
  });

  // The root row cannot be folded: it is the whole picture.
  const rootBtn = tree.querySelector('li > .rw > .tg');
  if (rootBtn) rootBtn.replaceWith(Object.assign(document.createElement('span'), { className: 'tg root', innerHTML: '<span class="o" aria-hidden="true"></span>' }));

  if (tree.querySelectorAll('li.has').length < 3) host.querySelector('.otbar').hidden = true;
  fit();
  let last = host.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(host.clientWidth - last) > 8) { last = host.clientWidth; fit(); }
  }).observe(host);
}
