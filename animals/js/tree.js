// Draws the tree as a metro map on a time axis: time runs left to right, each living or extinct branch is a row.
import { NODES, LINES, PERIODS, EXTINCTIONS } from './data.js';
import { BY_ID, kids, branchUrl, esc } from './common.js';

const NS = 'http://www.w3.org/2000/svg';

function measure(text, size) {
  // Rough width of Cyrillic text in IBM Plex Sans; good enough to decide what fits.
  return text.length * size * 0.56;
}

function scaleFor(start, x0, x1) {
  const B = 540;
  if (start <= B + 20) return t => x0 + (start - t) / start * (x1 - x0);
  const a = Math.max(0.12, Math.min(0.42, 0.42 * (start - B) / 300));
  return t => {
    const f = t >= B ? (start - t) / (start - B) * a : a + (B - t) / B * (1 - a);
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
    const fs = narrow ? 13 : 14;
    const rowH = narrow ? 34 : 31;
    const top = 58;
    // leaves in order
    const leaves = [];
    const place = it => {
      if (!it.ch.length || it.laterOnLeaf) { it.y = top + 14 + leaves.length * rowH; leaves.push(it); if (!it.ch.length) return; it.ch.forEach(place); return; }
      it.ch.forEach(place);
      it.y = (it.ch[0].y + it.ch[it.ch.length - 1].y) / 2;
    };
    place(root);
    const label = it => (narrow && it.n.short ? it.n.short : it.n.ru) + (it.n.end ? ' †' : '') + (it.virtual && !narrow ? ' · скоро' : '');
    const labelW = Math.min(narrow ? 150 : 250, Math.max(...leaves.map(l => measure(label(l), fs))) + 18);
    const x0 = narrow ? 6 : 14;
    const x1 = W - labelW - (narrow ? 4 : 12);
    const X = scaleFor(start, x0, x1);
    const H = top + 14 + leaves.length * rowH + 34;
    const parts = [];

    // geological periods
    parts.push(`<g class="periods">`);
    for (const p of PERIODS) {
      const a = Math.min(p.a, start), b = Math.max(p.b, 0);
      if (a <= b) continue;
      const xa = X(a), xb = X(b);
      parts.push(`<rect x="${xa}" y="0" width="${xb - xa}" height="18" fill="${p.c}"><title>${p.ru}, ${Math.round(p.a)}–${Math.round(p.b)} млн лет назад</title></rect>`);
      if (xb - xa > (p.s.length * 8 + 6)) parts.push(`<text x="${(xa + xb) / 2}" y="13" class="pl">${p.s}</text>`);
    }
    parts.push(`</g>`);
    // axis
    const step = start > 400 ? 100 : start > 150 ? 50 : 20;
    for (let t = Math.floor(start / step) * step; t >= 0; t -= step) {
      const x = X(t);
      if (narrow && start > 400 && t % 200) continue;
      parts.push(`<line x1="${x}" x2="${x}" y1="20" y2="${H - 26}" class="grid"/><text x="${x}" y="36" class="ax">${t}</text>`);
    }
    parts.push(`<text x="${x1 + 8}" y="36" class="ax start">млн лет назад</text>`);
    // mass extinctions
    let lastX = -99;
    for (const e of EXTINCTIONS) {
      if (e.t >= start) continue;
      const x = X(e.t);
      const lab = x - lastX > 26 ? `<text x="${x}" y="${H - 6}">${e.t}</text>` : '';
      if (lab) lastX = x;
      parts.push(`<g class="ext"><line x1="${x}" x2="${x}" y1="42" y2="${H - 20}"/>${lab}<title>${e.ru} вымирание, ${e.t} млн лет назад: исчезло ${e.lost} видов</title></g>`);
    }

    // branches
    const segs = [];
    const drawItem = (it, parentT) => {
      const n = it.n;
      const col = LINES[n.line] || LINES.base;
      const s = parentT;
      const isLeaf = !it.ch.length;
      let endT = isLeaf ? (n.end || 0) : n.t;
      if (it.laterOnLeaf) endT = Math.max(s * 0.5, 30);
      if (it.virtual) endT = 0;
      const xs = X(s), xe = X(endT), y = it.y;
      const cls = ['seg'];
      if (it.virtual) cls.push('later');
      if (n.end) cls.push('gone');
      if (focus && n.id === focus) cls.push('focus');
      let g = `<g class="${cls.join(' ')}" data-id="${esc(n.id)}" style="--c:${col}">`;
      g += `<line class="ln" x1="${xs}" x2="${xe}" y1="${y}" y2="${y}"/>`;
      if (!isLeaf) {
        const ys = it.ch.map(c => c.y).concat(it.laterOnLeaf ? [y] : []);
        g += `<line class="ln" x1="${xe}" x2="${xe}" y1="${Math.min(...ys)}" y2="${Math.max(...ys)}"/>`;
      }
      if (it.laterOnLeaf) {
        // the leaf keeps going to the present; the later branches fan out from its middle
        g += `<line class="ln" x1="${xe}" x2="${X(0)}" y1="${y}" y2="${y}"/>`;
      }
      if ((isLeaf || it.laterOnLeaf) && !it.virtual) {
        if (n.end) g += `<line class="cap" x1="${xe}" x2="${xe}" y1="${y - 6}" y2="${y + 6}"/>`;
        else g += `<circle class="st" cx="${it.laterOnLeaf ? X(0) : xe}" cy="${y}" r="4"/>`;
      }
      if (!it.virtual) {
        const lx = (it.laterOnLeaf ? X(0) : xe) + 10;
        if (isLeaf || it.laterOnLeaf) {
          g += `<a href="${branchUrl(n.id)}" class="row"><rect x="${Math.min(xs, xe) - 4}" y="${y - rowH / 2}" width="${W - Math.min(xs, xe) + 4}" height="${rowH}"/><text x="${lx}" y="${y + fs * 0.36}" class="lb">${esc(label(it))}</text><title>${esc(n.ru)}, ${esc(n.lat)}</title></a>`;
        } else {
          // internal station: a circle you can open, and a name if there is room on its segment
          const name = n.short || n.ru;
          const room = xe - xs - 10;
          const show = (n.key || (focus && (n.id === focus || n.id === rootId))) && measure(name, fs - 1.5) < room;
          if (show) g += `<text x="${xe - 8}" y="${y - 8}" class="nl">${esc(name)}</text>`;
          g += `<a href="${branchUrl(n.id)}" class="stop"><circle class="hit" cx="${xe}" cy="${y}" r="15"/><circle class="st" cx="${xe}" cy="${y}" r="5"/><title>${esc(n.ru)}, ${esc(n.lat)}: разделение около ${n.t} млн лет назад</title></a>`;
        }
      } else {
        g += `<text x="${X(0) + 10}" y="${y + fs * 0.36}" class="lb soon">${esc(label(it))}</text>`;
      }
      g += `</g>`;
      segs.push({ depth: it.depth ?? 99, g });
      for (const c of it.ch) drawItem(c, endT);
    };
    drawItem(root, start);
    // draw deeper branches first so stations of ancestors sit on top
    segs.sort((a, b) => b.depth - a.depth).forEach(s => parts.push(s.g));

    const svg = `<svg xmlns="${NS}" class="tree" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opts.label || 'Древо животных на шкале времени')}">${parts.join('')}</svg>`;
    host.innerHTML = svg;
    wire(host.firstElementChild);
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
