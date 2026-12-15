// Draws the tree as a metro map on a time axis: time runs left to right, each living or extinct branch is a row.
import { NODES, LINES, PERIODS, EXTINCTIONS } from './data.js';
import { BY_ID, kids, branchUrl, esc } from './common.js';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

function measure(text, size) {
  // Rough width of Cyrillic text in IBM Plex Sans; good enough to decide what fits.
  return text.length * size * 0.56;
}

// Time scale that gives every split its own room. Half of the width follows time linearly,
// the other half is shared equally between consecutive split dates, so the crowded
// Ediacaran and Cambrian splits spread out while the axis still reads in real dates.
function scaleFor(times, start, x0, x1) {
  const bk = [...new Set([start, ...times, 0].map(t => Math.min(start, Math.max(0, t))))].sort((a, b) => b - a);
  const n = bk.length - 1;
  const g = bk.map((t, i) => 0.5 * (start - t) / start + 0.5 * i / n);
  return t => {
    if (t >= start) return x0;
    if (t <= 0) return x1;
    let i = 0;
    while (i < n - 1 && t < bk[i + 1]) i++;
    const f = g[i] + (g[i + 1] - g[i]) * (bk[i] - t) / (bk[i] - bk[i + 1]);
    return x0 + f * (x1 - x0);
  };
}

// Build the drawable subtree: real nodes plus dashed "later" placeholders.
function collect(rootId, withLater) {
  const out = [];
  const walk = (n, depth) => {
    const ch = kids(n.id).map(c => walk(c, depth + 1));
    const item = { n, ch, depth, virtual: false };
    if (withLater && n.later?.length) {
      const v = n.later.map(name => ({ n: { id: `${n.id}~${name}`, ru: name, line: n.line, virtual: true }, ch: [], virtual: true }));
      item.ch = ch.concat(v);
      if (!ch.length) item.laterOnLeaf = true;
    }
    out.push(item);
    return item;
  };
  const root = walk(BY_ID[rootId], 0);
  return { root, all: out };
}

export function drawTree(host, opts = {}) {
  const rootId = opts.root || NODES[0].id;
  const focus = opts.focus || null;
  const rootNode = BY_ID[rootId];
  const start = rootNode.p ? BY_ID[rootNode.p].t : rootNode.t + 40;

  let withLater = !!opts.later;
  if (withLater) {
    const leaves = NODES.filter(n => !kids(n.id).length && path(n.id).includes(rootId));
    if (leaves.length > 16) withLater = false;
  }
  const { root, all } = collect(rootId, withLater);
  host.dataset.later = withLater && all.some(it => it.n.later?.length) ? '1' : '';

  const render = () => {
    const W = Math.max(320, host.clientWidth || 800);
    const narrow = W < 620;
    // On a phone the names sit above the end of each branch, so the tree gets the whole width.
    const above = narrow;
    const fs = narrow ? 13.5 : 14;
    const rowH = narrow ? 40 : 32;
    const top = narrow ? 64 : 50;
    const gap = narrow ? 11 : 16;
    // leaves in order
    const leaves = [];
    const place = it => {
      if (!it.ch.length || it.laterOnLeaf) { it.y = top + 16 + leaves.length * rowH; leaves.push(it); if (!it.ch.length) return; it.ch.forEach(place); return; }
      it.ch.forEach(place);
      // phone: a split sits on the row of its first branch, so every row is one straight line
      // and the space above each line stays free for its name
      it.y = above ? it.ch[0].y : (it.ch[0].y + it.ch[it.ch.length - 1].y) / 2;
    };
    place(root);
    const label = it => (narrow && it.n.short ? it.n.short : it.n.ru) + (it.n.end ? ' †' : '') + (it.virtual && !narrow ? ' · скоро' : '');
    const labelW = above ? 0 : Math.min(340, Math.max(...leaves.map(l => measure(label(l), fs))) * 1.12 + 18);
    const x0 = narrow ? 4 : 14;
    const x1 = W - labelW - (narrow ? 10 : 12);
    const H = top + 16 + leaves.length * rowH + 30;

    // times on this tree: split dates and the ends of extinct branches
    const times = [];
    const endOf = (it, s) => {
      if (it.virtual) return 0;
      if (it.laterOnLeaf) return Math.max(s * 0.5, 30);
      return it.ch.length ? it.n.t : (it.n.end || 0);
    };
    const timeWalk = (it, s) => { const e = endOf(it, s); times.push(e); it.ch.forEach(c => timeWalk(c, e)); };
    timeWalk(root, start);
    const X = scaleFor(times, start, x0, x1);
    // positions: a split never sits closer than `gap` to the split before it
    const posWalk = (it, s, px) => {
      it.t0 = s; it.t1 = endOf(it, s);
      it.xs = px;
      it.xe = Math.max(X(it.t1), px + (it.ch.length || it.laterOnLeaf ? gap : gap * 1.6));
      if (!it.ch.length || it.virtual) it.xe = Math.min(it.xe, X(it.t1) + gap * 3, x1);
      it.ch.forEach(c => posWalk(c, it.t1, it.xe));
    };
    posWalk(root, start, x0);
    const tipX = X(0);

    const id = `t${++uid}`;
    const parts = [];
    // geological periods, a rounded strip
    parts.push(`<defs><clipPath id="${id}c"><rect x="${x0}" y="0" width="${tipX - x0}" height="20" rx="6"/></clipPath></defs><g class="periods" clip-path="url(#${id}c)">`);
    for (const p of PERIODS) {
      const a = Math.min(p.a, start), b = Math.max(p.b, 0);
      if (a <= b) continue;
      const xa = X(a), xb = X(b);
      parts.push(`<rect x="${xa}" y="0" width="${xb - xa + 0.5}" height="20" fill="${p.c}"><title>${p.ru}, ${Math.round(p.a)}–${Math.round(p.b)} млн лет назад</title></rect>`);
      if (xb - xa > (p.s.length * 8 + 6)) parts.push(`<text x="${(xa + xb) / 2}" y="14.5" class="pl">${p.s}</text>`);
    }
    parts.push(`</g>`);
    // axis: ticks every 100 million years, skipped where they would crowd
    const ticks = [];
    for (let t = 0; t < start; t += start > 300 ? 100 : 50) {
      const x = X(t);
      if (ticks.length && ticks[ticks.length - 1].x - x < 34) continue;
      ticks.push({ t, x });
    }
    for (const { t, x } of ticks) parts.push(`<line x1="${x}" x2="${x}" y1="24" y2="${H - 24}" class="grid"/><text x="${x}" y="38" class="ax">${t}</text>`);
    if (narrow) parts.push(`<text x="${x0}" y="55" class="ax unit">млн лет назад</text>`);
    else parts.push(`<text x="${tipX + 14}" y="38" class="ax start">млн лет назад</text>`);
    // mass extinctions
    let lastX = -99;
    for (const e of EXTINCTIONS) {
      if (e.t >= start) continue;
      const x = X(e.t);
      const lab = x - lastX > 26 ? `<text x="${x}" y="${H - 6}">${e.t}</text>` : '';
      if (lab) lastX = x;
      parts.push(`<g class="ext"><line x1="${x}" x2="${x}" y1="${top - 6}" y2="${H - 20}"/>${lab}<title>${e.ru} вымирание, ${e.t} млн лет назад: исчезло ${e.lost} видов</title></g>`);
    }

    // branches: each one is drawn from its parent's split, with a rounded elbow
    const boxes = [];
    const labels = [];
    const lines = [];
    const pending = [];
    const elbow = (xp, yp, x, y) => {
      if (Math.abs(y - yp) < 0.5) return `M${xp} ${y}H${x}`;
      const r = Math.min(9, Math.abs(y - yp), Math.max(0, x - xp));
      const sg = y > yp ? 1 : -1;
      return `M${xp} ${yp}V${y - sg * r}Q${xp} ${y} ${xp + r} ${y}H${x}`;
    };
    const segs = [];
    const drawItem = (it, parent) => {
      const n = it.n;
      const col = LINES[n.line] || LINES.base;
      const isLeaf = !it.ch.length;
      const y = it.y, xs = it.xs, xe = it.xe;
      const cls = ['seg'];
      if (it.virtual) cls.push('later');
      if (n.end) cls.push('gone');
      if (n.line === 'base') cls.push('stem');
      if (focus && n.id === focus) cls.push('focus');
      let g = `<g class="${cls.join(' ')}" data-id="${esc(n.id)}" style="--c:${col}">`;
      g += `<path class="ln" d="${parent ? elbow(xs, parent.y, xe, y) : `M${xs} ${y}H${xe}`}"/>`;
      if (parent && Math.abs(y - parent.y) >= 0.5) lines.push({ v: true, x: xs, a: Math.min(y, parent.y), b: Math.max(y, parent.y), id: n.id });
      lines.push({ v: false, y, a: xs, b: it.laterOnLeaf ? tipX : xe, id: n.id });
      const tip = it.laterOnLeaf ? tipX : xe;
      if (it.laterOnLeaf) g += `<path class="ln" d="M${xe} ${y}H${tipX}"/>`;
      if ((isLeaf || it.laterOnLeaf) && !it.virtual) {
        if (n.end) g += `<line class="cap" x1="${xe}" x2="${xe}" y1="${y - 6}" y2="${y + 6}"/>`;
        else g += `<circle class="st tipdot" cx="${tip}" cy="${y}" r="4.5"/>`;
      }
      const txt = esc(label(it));
      const lx = above ? tip - (n.end ? 4 : 6) : tip + 11;
      const ly = above ? y - 9 : y + fs * 0.36;
      // on a phone the place of the name is chosen later, away from other branches
      const spot = above ? `data-spot="${pending.push({ it, w: measure(label(it), fs), tip: lx, xs, xe, y, end: !!n.end }) - 1}"` : '';
      if (!it.virtual) {
        if (isLeaf || it.laterOnLeaf) {
          const rx = Math.min(xs, xe) - 4;
          g += `<a href="${branchUrl(n.id)}" class="row" tabindex="-1" aria-hidden="true"><rect x="${rx}" y="${y - rowH / 2 - (above ? 6 : 0)}" width="${W - rx}" height="${rowH}" rx="8"/></a>`;
          // the name goes on a top layer, so no branch line crosses it
          labels.push(`<g class="seg lbl${n.end ? ' gone' : ''}${focus && n.id === focus ? ' focus' : ''}" data-id="${esc(n.id)}"><a href="${branchUrl(n.id)}" class="row"><text ${spot} x="${lx}" y="${ly}" class="lb${above ? ' up' : ''}">${txt}</text><title>${esc(n.ru)}, ${esc(n.lat)}</title></a></g>`);
        } else {
          g += `<a href="${branchUrl(n.id)}" class="stop"><circle class="hit" cx="${xe}" cy="${y}" r="15"/><circle class="st" cx="${xe}" cy="${y}" r="5.5"/><title>${esc(n.ru)}, ${esc(n.lat)}: разделение около ${n.t} млн лет назад</title></a>`;
          if (n.key || (focus && (n.id === focus || n.id === rootId))) segs.push({ late: true, it, n, xs, xe, y });
        }
      } else {
        labels.push(`<g class="seg lbl later" data-id="${esc(n.id)}"><text ${spot} x="${lx}" y="${ly}" class="lb soon${above ? ' up' : ''}">${txt}</text></g>`);
      }
      g += `</g>`;
      segs.push({ depth: it.depth ?? 99, g });
      for (const c of it.ch) drawItem(c, it);
    };
    drawItem(root, null);
    // phone: put each name where it crosses no branch. First choice is right-aligned at the
    // branch tip; then just after the cross of an extinct branch; then right after its split.
    const placed = [];
    for (const L of pending) {
      const t = L.y - 9 - fs * 0.8, bt = L.y - 6;
      const hits = (a, b) => lines.filter(l => l.v
        ? l.x > a - 4 && l.x < b + 4 && l.a < bt && l.b > t
        : l.y > t - 4 && l.y < bt + 3 && l.a < b && l.b > a).length;
      const cross = lines.filter(l => l.v && l.a < bt && l.b > t).map(l => l.x);
      const lastX = Math.max(-1e9, ...cross.filter(x => x < L.tip));
      const firstX = Math.min(L.xs, ...cross);
      const cands = [{ a: L.tip - L.w, b: L.tip, end: true }];
      if (L.end) cands.push({ a: L.xe + 8, b: L.xe + 8 + L.w });
      cands.push({ a: L.xs + 13, b: L.xs + 13 + L.w });
      if (lastX > 0) cands.push({ a: lastX + 7, b: lastX + 7 + L.w });
      if (!L.it.virtual) cands.push({ a: firstX - 8 - L.w, b: firstX - 8, end: true });
      let best = null;
      for (const c of cands) {
        if (c.b > W - 2 || c.a < 2) continue;
        c.h = hits(c.a, c.b);
        if (!best || c.h < best.h || (L.it.virtual && c === cands[0] && c.h <= best.h)) best = c;
        if (!c.h) break;
      }
      best ||= cands[0];
      placed.push(best);
      boxes.push({ a: best.a, b: best.b, y: L.y });
    }
    // names of the main splits, where they do not cover a branch name
    const names = [];
    for (const s of segs.filter(s => s.late)) {
      const name = s.n.short || s.n.ru;
      const w = measure(name, 12.5);
      const a = s.xe - 9 - w, b = s.xe - 9;
      if (a < s.xs + 2) continue;
      if (boxes.some(o => Math.abs(o.y - s.y) < rowH * 0.6 && o.a < b && a < o.b)) continue;
      names.push(`<text x="${b}" y="${s.y - 8}" class="nl">${esc(name)}</text>`);
    }
    // draw deeper branches first so stations of ancestors sit on top
    segs.filter(s => !s.late).sort((a, b) => b.depth - a.depth).forEach(s => parts.push(s.g));
    parts.push(...names, ...labels.map(h => h.replace(/data-spot="(\d+)" x="[^"]*"/, (m, i) => {
      const c = placed[+i];
      return c.end ? `x="${c.b}"` : `x="${c.a}" text-anchor="start"`;
    })));

    const svg = `<svg xmlns="${NS}" class="tree" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opts.label || 'Древо животных на шкале времени')}">${parts.join('')}</svg>`;
    host.innerHTML = svg;
    const svgEl = host.firstElementChild;
    if (above) for (const t of svgEl.querySelectorAll('.lb.up')) {
      const b = t.getBBox();
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('class', 'plate');
      r.setAttribute('x', b.x - 4); r.setAttribute('y', b.y - 1);
      r.setAttribute('width', b.width + 8); r.setAttribute('height', b.height + 2);
      r.setAttribute('rx', 4);
      t.parentNode.insertBefore(r, t);
    }
    wire(svgEl);
  };

  render();
  let last = host.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(host.clientWidth - last) > 8) { last = host.clientWidth; render(); }
  }).observe(host);
}

function path(id) {
  const out = [];
  for (let n = BY_ID[id]; n; n = BY_ID[n.p]) out.push(n.id);
  return out;
}

function wire(svg) {
  const groups = [...svg.querySelectorAll('.seg')];
  const on = id => {
    if (!id || id.includes('~')) return;
    const keep = new Set(path(id));
    const desc = [id];
    for (let i = 0; i < desc.length; i++) for (const k of kids(desc[i])) { desc.push(k.id); keep.add(k.id); }
    svg.classList.add('hl');
    for (const g of groups) g.classList.toggle('on', keep.has(g.dataset.id));
  };
  const off = () => { svg.classList.remove('hl'); };
  for (const g of groups) {
    const a = g.querySelector('a');
    if (!a) continue;
    a.addEventListener('pointerenter', () => on(g.dataset.id));
    a.addEventListener('pointerleave', off);
    a.addEventListener('focus', () => on(g.dataset.id));
    a.addEventListener('blur', off);
  }
}
