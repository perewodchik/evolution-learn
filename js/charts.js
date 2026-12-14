// 2D SVG graphics: timeline, phylogenetic tree, life-cycle bars, species counts.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

// ---------------------------------------------------------------- timeline
const EVENTS = [
  { ma: 3500, short: 'Строматолиты', text: '<b>около 3,5 млрд лет назад.</b> Древнейшие слоистые постройки, которые многие учёные считают строматолитами микробных матов.' },
  { ma: 2400, short: 'Кислород', text: '<b>около 2,4 млрд лет назад.</b> Великое кислородное событие: кислород от цианобактерий начинает копиться в атмосфере.' },
  { ma: 1870, short: 'Цианобактерии', text: '<b>1,89–1,84 млрд лет назад.</b> Древнейшие несомненные окаменелости цианобактерий.' },
  { ma: 1050, short: 'Красные водоросли', text: '<b>около 1,05 млрд лет назад.</b> <i>Bangiomorpha</i>: красная водоросль, значит фотосинтезирующие эукариоты с хлоропластами уже есть.' },
  { ma: 470, short: 'Выход на сушу', text: '<b>461–472 млн лет назад (ордовик).</b> Споры первых наземных растений, похожих на мохообразных.' },
  { ma: 425, short: 'Куксония', text: '<b>428–423 млн лет назад (силур).</b> <i>Cooksonia</i>, одно из древнейших сосудистых растений: вильчатые стебли со спорангиями.' },
  { ma: 407, short: 'Райни', text: '<b>около 407 млн лет назад (ранний девон).</b> Райниевый кремень: целая экосистема растений, грибов и членистоногих, сохранившаяся до клеток.' },
  { ma: 385, short: 'Первые леса', text: '<b>около 385 млн лет назад (средний девон).</b> Первые деревья и леса: <i>Wattieza</i>, <i>Archaeopteris</i>. Появляются корни и крупные листья.' },
  { ma: 365, short: 'Семя', text: '<b>около 365 млн лет назад (поздний девон).</b> <i>Elkinsia</i>, древнейшее известное семенное растение.' },
  { ma: 320, short: 'Угольные леса', text: '<b>359–299 млн лет назад (карбон).</b> Болотные леса из лепидодендронов, каламитов и папоротников дают мировые запасы каменного угля.' },
  { ma: 252, short: 'Вымирание', text: '<b>около 252 млн лет назад.</b> Крупнейшее вымирание на границе перми и триаса. Дальше, в мезозое, сушей правят голосеменные.' },
  { ma: 136, short: 'Пыльца цветковых', text: '<b>140–133 млн лет назад (ранний мел).</b> Древнейшая достоверная пыльца цветковых растений.' },
  { ma: 125, short: 'Археофруктус', text: '<b>около 125 млн лет назад.</b> <i>Archaefructus</i>, одно из древнейших цветковых, водное растение из Китая.' },
  { ma: 66, short: 'Конец мела', text: '<b>66 млн лет назад.</b> Вымирание динозавров. Цветковые деревья становятся главными в лесах.' },
  { ma: 7, short: 'Саванны C4', text: '<b>8–6 млн лет назад.</b> Широко разрастаются травянистые саванны и степи из C4-злаков.' },
  { ma: 0.01, short: 'Земледелие', text: '<b>около 10 тысяч лет назад.</b> Люди одомашнивают пшеницу, рис, кукурузу: начинается совместная эволюция растений и человека.' },
];
const ERAS = [
  { from: 4000, to: 2500, name: 'Архей', color: '#d9cfe0' },
  { from: 2500, to: 539, name: 'Протерозой', color: '#cdd9e4' },
  { from: 539, to: 252, name: 'Палеозой', color: '#cfe0cf' },
  { from: 252, to: 66, name: 'Мезозой', color: '#e6dfbf' },
  { from: 66, to: 0.003, name: 'Кайнозой', color: '#ead2cf' },
];

function eraOf(ma) { return ERAS.find((e) => ma <= e.from && ma > e.to) || ERAS[ERAS.length - 1]; }
function fmtMa(ma) {
  if (ma >= 1000) return `${(ma / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} млрд`;
  if (ma >= 1) return `${Math.round(ma)} млн`;
  return `${Math.round(ma * 1000)} тыс`;
}

function timeline() {
  const host = document.getElementById('timeline');
  const info = document.getElementById('timeline-info');
  if (!host) return;
  const W = 1000, L = 40, R = 960, axisY = 110, H = 300;
  const n = EVENTS.length;
  const x = (i) => L + (i / (n - 1)) * (R - L);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}` });

  // era-colored segments between consecutive events (ordered, not to scale)
  for (let i = 0; i < n - 1; i++) {
    const e = eraOf((EVENTS[i].ma + EVENTS[i + 1].ma) / 2);
    svg.append(el('rect', { x: x(i), y: axisY - 5, width: x(i + 1) - x(i), height: 10, fill: e.color }));
  }
  let sel = null;
  const select = (dot, ev) => {
    if (sel) sel.classList.remove('sel');
    sel = dot; dot.classList.add('sel');
    info.innerHTML = ev.text;
  };
  EVENTS.forEach((ev, i) => {
    const cx = x(i);
    const up = i % 2 === 0;
    const ly = up ? axisY - 30 : axisY + 40;
    svg.append(el('line', { x1: cx, x2: cx, y1: axisY, y2: up ? ly + 8 : ly - 22, stroke: '#7b7669', 'stroke-opacity': 0.45 }));
    svg.append(el('text', { x: cx, y: ly, 'text-anchor': 'middle', class: 't-strong', style: 'font-size:12px' }, ev.short));
    svg.append(el('text', { x: cx, y: up ? ly - 16 : ly + 15, 'text-anchor': 'middle', style: 'font-size:11px; fill:#8c5a1e' }, fmtMa(ev.ma)));
    const dot = el('circle', { cx, cy: axisY, r: 6.5, fill: '#2f6a3d', stroke: '#f5f1e8', 'stroke-width': 2, class: 'tl-dot', tabindex: 0 });
    dot.addEventListener('mouseenter', () => select(dot, ev));
    dot.addEventListener('click', () => select(dot, ev));
    dot.addEventListener('focus', () => select(dot, ev));
    svg.append(dot);
  });

  // true linear scale below
  const by = 215;
  const lx = (ma) => L + ((4000 - ma) / 4000) * (R - L);
  svg.append(el('text', { x: L, y: by - 22, class: 't-strong', style: 'font-size:12.5px' }, 'В настоящем масштабе: 4 млрд лет → сегодня'));
  ERAS.forEach((e) => {
    svg.append(el('rect', { x: lx(e.from), y: by - 10, width: lx(Math.max(e.to, 0)) - lx(e.from), height: 20, fill: e.color }));
    const w = lx(Math.max(e.to, 0)) - lx(e.from);
    if (w > 90) svg.append(el('text', { x: lx(e.from) + w / 2, y: by + 4, 'text-anchor': 'middle', class: 't-strong', style: 'font-size:11.5px' }, e.name));
  });
  EVENTS.forEach((ev) => svg.append(el('line', { x1: lx(ev.ma), x2: lx(ev.ma), y1: by - 14, y2: by + 14, stroke: '#2f6a3d', 'stroke-width': 1.5 })));
  const land = lx(470);
  svg.append(el('path', { d: `M${land},${by + 22} V${by + 30} H${R} V${by + 22}`, fill: 'none', stroke: '#8c5a1e', 'stroke-width': 1.5 }));
  svg.append(el('text', { x: R, y: by + 48, 'text-anchor': 'end', style: 'font-size:12px; fill:#8c5a1e' }, 'растения на суше: последние около 12% истории'));
  [4000, 3000, 2000].forEach((ma) => svg.append(el('text', { x: lx(ma), y: by + 48, 'text-anchor': 'middle' }, `${ma / 1000} млрд`)));
  host.append(svg);
}

// ---------------------------------------------------------------- tree
const TREE = {
  innov: 'Хлоропласт (первичный эндосимбиоз)',
  children: [
    { leaf: 'Глаукофиты', color: '#3f8fb5' },
    {
      children: [
        { leaf: 'Красные водоросли', color: '#c0505a' },
        {
          innov: 'Хлорофилл b, крахмал',
          children: [
            { leaf: 'Зелёные водоросли (хлорофиты)', color: '#4fa84a' },
            {
              children: [
                { leaf: 'Харофиты (хара, зигнемовые)', color: '#3f9a68' },
                {
                  innov: 'Кутикула, споры, зародыш',
                  children: [
                    {
                      children: [
                        { children: [{ leaf: 'Печёночники', color: '#3aa572' }, { leaf: 'Мхи', color: '#3aa572' }] },
                        { leaf: 'Антоцеротовые', color: '#3aa572' },
                      ],
                    },
                    {
                      innov: 'Сосуды, лигнин, корни',
                      children: [
                        { leaf: 'Плауновидные', color: '#6aa548' },
                        {
                          innov: 'Крупные листья',
                          children: [
                            { leaf: 'Папоротники и хвощи', color: '#2e9e6a' },
                            {
                              innov: 'Семя, пыльца',
                              innovAbove: true,
                              children: [
                                { leaf: 'Голосеменные', color: '#b38a2e' },
                                { leaf: 'Цветковые', color: '#d0607f', innovLeaf: 'Цветок, плод' },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

function tree() {
  const host = document.getElementById('tree');
  if (!host) return;
  const leaves = [];
  const depthOf = (n, d = 0) => { n.depth = d; if (n.children) n.children.forEach((c) => depthOf(c, d + 1)); else leaves.push(n); };
  depthOf(TREE);
  const maxDepth = Math.max(...leaves.map((l) => l.depth));
  const W = 1000, rowH = 34, top = 20, labelW = 250;
  const H = top * 2 + rowH * (leaves.length - 1) + 14;
  const xStep = (W - labelW - 40) / maxDepth;
  leaves.forEach((l, i) => { l.y = top + i * rowH; l.x = 20 + maxDepth * xStep; });
  const place = (n) => {
    if (!n.children) return;
    n.children.forEach(place);
    n.y = (n.children[0].y + n.children[n.children.length - 1].y) / 2;
    n.x = 20 + n.depth * xStep;
  };
  place(TREE);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}` });
  const draw = (n) => {
    if (!n.children) return;
    n.children.forEach((c) => {
      const color = c.leaf ? c.color : '#2f6a3d';
      svg.append(el('path', { d: `M${n.x},${n.y} V${c.y} H${c.x}`, class: 'tree-branch', stroke: color, 'stroke-opacity': c.leaf ? 0.95 : 0.55 }));
      draw(c);
    });
    if (n.innov) {
      svg.append(el('circle', { cx: n.x, cy: n.y, r: 5, fill: '#c98f2e' }));
      svg.append(n.innovAbove
        ? el('text', { x: n.x + 9, y: n.y + 4, class: 'tree-innov' }, n.innov)
        : el('text', { x: n.x + 8, y: n.y + 17, class: 'tree-innov' }, n.innov));
    }
  };
  // root stem
  svg.append(el('path', { d: `M0,${TREE.y} H${TREE.x}`, class: 'tree-branch', stroke: '#2f6a3d', 'stroke-opacity': 0.55 }));
  draw(TREE);
  leaves.forEach((l) => {
    svg.append(el('circle', { cx: l.x, cy: l.y, r: 6, fill: l.color }));
    svg.append(el('text', { x: l.x + 14, y: l.y + 4, class: 't-strong', style: 'font-size:14px' }, l.leaf));
    if (l.innovLeaf) {
      svg.append(el('circle', { cx: l.x - xStep / 2, cy: l.y, r: 5, fill: '#c98f2e' }));
      svg.append(el('text', { x: l.x - xStep / 2 - 6, y: l.y + 18, class: 'tree-innov', 'text-anchor': 'middle' }, l.innovLeaf));
    }
  });
  host.append(svg);
}

// ---------------------------------------------------------------- life cycle
function cycle() {
  const host = document.getElementById('cycle');
  if (!host) return;
  const rows = [
    { name: 'Мхи', g: 85, note: 'зелёный кустик — гаметофит' },
    { name: 'Папоротники', g: 12, note: 'гаметофит — крошечный заросток' },
    { name: 'Голосеменные', g: 3, note: 'гаметофит внутри шишки и пыльцы' },
    { name: 'Цветковые', g: 1, note: 'гаметофит — несколько клеток' },
  ];
  const W = 1000, rowH = 44, labelW = 160, barW = 560;
  const H = rows.length * rowH + 40;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}` });
  rows.forEach((r, i) => {
    const y = 10 + i * rowH;
    svg.append(el('text', { x: 0, y: y + 20, class: 't-strong', style: 'font-size:14px' }, r.name));
    const gw = (barW * r.g) / 100;
    svg.append(el('rect', { x: labelW, y: y + 4, width: gw, height: 24, rx: 5, fill: '#c98f2e' }));
    svg.append(el('rect', { x: labelW + gw, y: y + 4, width: barW - gw, height: 24, rx: 5, fill: '#2e9e6a' }));
    svg.append(el('text', { x: labelW + barW + 14, y: y + 20 }, r.note));
  });
  const ly = rows.length * rowH + 22;
  svg.append(el('rect', { x: labelW, y: ly - 10, width: 12, height: 12, rx: 3, fill: '#c98f2e' }));
  svg.append(el('text', { x: labelW + 18, y: ly }, 'гаметофит (n)'));
  svg.append(el('rect', { x: labelW + 150, y: ly - 10, width: 12, height: 12, rx: 3, fill: '#2e9e6a' }));
  svg.append(el('text', { x: labelW + 168, y: ly }, 'спорофит (2n)'));
  svg.append(el('text', { x: labelW + 320, y: ly }, 'пропорции наглядные, не измеренные'));
  host.append(svg);
}

// ---------------------------------------------------------------- species
function species() {
  const host = document.getElementById('species');
  if (!host) return;
  const rows = [
    { name: 'Цветковые', n: 369434, color: '#d0607f' },
    { name: 'Папоротники и плауны', n: 13269, color: '#2e9e6a' },
    { name: 'Мхи', n: 12754, color: '#3aa572' },
    { name: 'Печёночники и антоцеротовые', n: 7486, color: '#58b88a' },
    { name: 'Голосеменные', n: 1058, color: '#b38a2e' },
  ];
  const W = 1000, rowH = 40, labelW = 260, barMax = 600;
  const lo = Math.log10(100), hi = Math.log10(1e6);
  const w = (n) => ((Math.log10(n) - lo) / (hi - lo)) * barMax;
  const H = rows.length * rowH + 30;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}` });
  [100, 1000, 10000, 100000, 1000000].forEach((v) => {
    const xx = labelW + w(v);
    svg.append(el('line', { x1: xx, x2: xx, y1: 0, y2: rows.length * rowH, stroke: '#7b7669', 'stroke-opacity': 0.25 }));
    svg.append(el('text', { x: xx, y: rows.length * rowH + 18, 'text-anchor': 'middle' }, v.toLocaleString('ru-RU')));
  });
  rows.forEach((r, i) => {
    const y = i * rowH + 6;
    svg.append(el('text', { x: labelW - 12, y: y + 18, 'text-anchor': 'end', class: 't-strong', style: 'font-size:14px' }, r.name));
    svg.append(el('rect', { x: labelW, y, width: w(r.n), height: 26, rx: 5, fill: r.color }));
    svg.append(el('text', { x: labelW + w(r.n) + 10, y: y + 18 }, `около ${r.n.toLocaleString('ru-RU')}`));
  });
  host.append(svg);
}

export function initCharts() {
  timeline();
  tree();
  cycle();
  species();
}
