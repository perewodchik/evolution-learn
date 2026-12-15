// Small explanatory animations for the chapters. Each one draws an SVG for a moment t from 0 to 1;
// mount() adds a play button, a scrubber and the list of stages under the picture.
import { LINES } from './data.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = k => k * k * (3 - 2 * k);
const f = n => Math.round(n * 10) / 10;
const INK = 'var(--ink)', MUTED = 'var(--muted)', RULE = 'var(--rule)', BG = 'var(--bg)', BG2 = 'var(--bg2)';
const st = (stroke, w = 2, fill = 'none', extra = '') => `style="stroke:${stroke};stroke-width:${w};fill:${fill};${extra}"`;
const fl = (fill, extra = '') => `style="fill:${fill};stroke:none;${extra}"`;
const op = o => (o < 1 ? ` opacity="${f(o * 100) / 100}"` : '');
const pts = a => a.map(p => `${f(p[0])},${f(p[1])}`).join(' ');

// ---------- 1. from one cell to a sponge chamber
function cell(x, y, ang, s, col, ph) {
  // a collar cell: body, collar of microvilli and a waving flagellum, pointing along ang
  const c = Math.cos(ang), sn = Math.sin(ang);
  const P = (u, v) => [x + (u * c - v * sn) * s, y + (u * sn + v * c) * s];
  const body = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    body.push(P(Math.cos(a) * 9 - 4, Math.sin(a) * 7));
  }
  const fla = [];
  for (let i = 0; i <= 12; i++) {
    const u = 12 + i * 2.6;
    fla.push(P(u, Math.sin(i * 0.8 - ph * 9) * 2.4 * (i / 12)));
  }
  const [a1, a2, b1, b2] = [P(3, -4.5), P(14, -8), P(3, 4.5), P(14, 8)];
  return `<polygon points="${pts(body)}" ${st(col, 1.6, BG)}/>
  <polyline points="${pts([a1, a2])}" ${st(col, 1.3)}/><polyline points="${pts([b1, b2])}" ${st(col, 1.3)}/>
  <polyline points="${pts(fla)}" ${st(col, 1.3)}/>
  <circle cx="${f(P(-5, 0)[0])}" cy="${f(P(-5, 0)[1])}" r="${f(2.2 * s)}" ${fl(col)}/>`;
}

const colony = {
  vb: [600, 320],
  stages: [['Одна клетка с воротничком', 0], ['Колония', 0.38], ['Камера губки', 0.72]],
  label: 'Одиночная клетка, колония таких клеток и камера губки, выстланная ими',
  draw(t, ph) {
    const c1 = LINES.base, c2 = LINES.porif;
    const pA = ease(seg(t, 0.2, 0.5));
    const pB = ease(seg(t, 0.58, 0.9));
    const cx = 300, cy = 165;
    let out = '';
    // the sponge body appears around the ring
    if (pB > 0) {
      const w = 150, h = 145;
      const vase = `M${cx - 70},${cy + h} C${cx - w},${cy + 40} ${cx - w + 10},${cy - 90} ${cx - 62},${cy - h + 10} L${cx + 62},${cy - h + 10} C${cx + w - 10},${cy - 90} ${cx + w},${cy + 40} ${cx + 70},${cy + h} Z`;
      out += `<path d="${vase}" ${st(c2, 3, BG2)}${op(pB)}/>`;
      // pores and water arrows
      for (let i = 0; i < 5; i++) {
        const y = cy + 90 - i * 40;
        out += `<circle cx="${cx - 118 + Math.abs(i - 2) * 9}" cy="${y}" r="4" ${fl(BG)}${op(pB)}/><circle cx="${cx + 118 - Math.abs(i - 2) * 9}" cy="${y}" r="4" ${fl(BG)}${op(pB)}/>`;
      }
      const fy = ((ph * 0.6) % 1);
      for (let i = 0; i < 3; i++) {
        const k = (fy + i / 3) % 1;
        out += `<path d="M${cx - 4},${f(cy - 40 - k * 110)} l4,-9 l4,9" ${st(c2, 2)}${op(pB * (1 - k))}/>`;
      }
    }
    // single cell grows into a ring of cells; then the cells turn inward to line the chamber
    const n = 10;
    const r = lerp(0, 70, pA) + pB * 4;
    if (pA < 1) out += cell(cx, cy, -Math.PI / 2, lerp(3, 1.4, pA), c1, ph);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      const ang = lerp(a, a + Math.PI, pB);
      out += `<g${op(pA)}>${cell(x, y, ang, 1.4, pB > 0.5 ? c2 : c1, ph + i * 0.13)}</g>`;
    }
    return out;
  },
};

// ---------- 2. a stinging cell fires
const sting = {
  vb: [600, 300],
  stages: [['Касание', 0], ['Крышечка открылась', 0.25], ['Нить выворачивается', 0.36], ['Яд в добыче', 0.85]],
  label: 'Стрекательная капсула: касание, открытая крышечка и выстрел нити в добычу',
  draw(t) {
    const col = LINES.cnid;
    const x0 = 150, y0 = 170;
    const pT = ease(seg(t, 0, 0.22)); // prey comes close
    const pL = ease(seg(t, 0.24, 0.34)); // lid opens
    const pF = ease(seg(t, 0.36, 0.84)); // thread everts
    const preyX = lerp(520, 450, pT);
    let out = '';
    // host cell and capsule
    out += `<ellipse cx="${x0}" cy="${y0}" rx="92" ry="66" ${st(RULE, 2, BG2)}/>`;
    out += `<ellipse cx="${x0 + 6}" cy="${y0}" rx="58" ry="38" ${st(col, 3, BG)}/>`;
    out += `<circle cx="${x0 - 60}" cy="${y0 + 30}" r="9" ${fl(MUTED)}/>`;
    // trigger hair
    out += `<line x1="${x0 + 70}" y1="${y0 - 40}" x2="${x0 + 92 + pT * 4}" y2="${y0 - 70}" ${st(INK, 2)}/>`;
    // lid
    const lx = x0 + 64, ly = y0;
    const la = -pL * 1.9;
    out += `<line x1="${lx}" y1="${ly - 14}" x2="${f(lx + Math.sin(-la) * 28)}" y2="${f(ly - 14 + Math.cos(la) * 28)}" ${st(col, 4)} stroke-linecap="round"/>`;
    // coiled thread inside shrinks as it leaves
    const coil = [];
    const turns = 5 * (1 - pF);
    for (let i = 0; i <= 120 * (1 - pF); i++) {
      const a = (i / 120) * 5 * Math.PI * 2;
      const rr = 8 + (i / 120) * 22;
      coil.push([x0 + Math.cos(a) * rr * 1.3, y0 + Math.sin(a) * rr * 0.75]);
    }
    if (coil.length > 1 && turns > 0.05) out += `<polyline points="${pts(coil)}" ${st(col, 1.6)}/>`;
    // the everted thread
    if (pF > 0) {
      const len = (preyX - lx + 30) * pF;
      const end = lx + len;
      out += `<line x1="${lx}" y1="${ly}" x2="${f(end)}" y2="${ly}" ${st(col, 3)} stroke-linecap="round"/>`;
      for (let k = 18; k < Math.min(len, 70); k += 12) out += `<path d="M${lx + k},${ly} l-7,-8 M${lx + k},${ly} l-7,8" ${st(col, 1.6)}/>`;
      if (pF > 0.95) out += `<circle cx="${f(end)}" cy="${ly}" r="${f(6 + seg(t, 0.86, 1) * 16)}" ${fl(col)}${op(0.35)}/>`;
    }
    // prey: a small copepod
    const px = preyX, py = y0;
    out += `<g transform="translate(${f(px)} ${py})"><ellipse cx="18" cy="0" rx="26" ry="15" ${st(INK, 2, BG)}/>
      <path d="M-6,-4 L-34,-26 M-6,4 L-34,26 M40,0 L62,-6 M40,0 L62,6" ${st(INK, 2)}/><circle cx="2" cy="-3" r="3" ${fl(INK)}/></g>`;
    return out;
  },
};

// ---------- 3. sac gut versus through gut
const gut = {
  vb: [640, 300],
  stages: [['Еда входит', 0], ['Переваривается', 0.4], ['Остатки выходят', 0.62]],
  label: 'Кишка-мешок с одним отверстием и кишка-трубка со ртом и анальным отверстием',
  draw(t, ph) {
    const food = LINES.ecdy, waste = '#8a6d4b', wall = LINES.xeno;
    let out = '';
    // left: sac
    out += `<path d="M70,60 C40,60 40,250 150,250 C260,250 260,60 230,60" ${st(wall, 14, 'none', 'stroke-linecap:round;opacity:.35')}/>`;
    out += `<path d="M118,60 C100,60 96,210 150,210 C204,210 200,60 182,60" ${st(wall, 3)}/>`;
    out += `<text x="150" y="285" ${fl(MUTED, 'font-size:17px;text-anchor:middle')}>рот и выход вместе</text>`;
    const down = seg(t, 0, 0.38), up = seg(t, 0.62, 1), dig = seg(t, 0.38, 0.62);
    for (let i = 0; i < 4; i++) {
      const y = up > 0 ? lerp(195, 20, ease(clamp(up * 1.3 - i * 0.1))) : lerp(20, 195 - i * 10, ease(clamp(down * 1.3 - i * 0.1)));
      const x = 140 + (i % 2) * 18;
      const c = up > 0 || dig > 0.5 ? waste : food;
      const r = up > 0 || dig > 0 ? lerp(7, 4, Math.max(dig, up > 0 ? 1 : 0)) : 7;
      out += `<circle cx="${x}" cy="${f(y)}" r="${f(r)}" ${fl(c)}/>`;
    }
    // right: tube
    const y = 150;
    out += `<path d="M330,${y} C380,${y - 70} 560,${y - 70} 610,${y} C560,${y + 70} 380,${y + 70} 330,${y} Z" ${st(wall, 14, 'none', 'opacity:.35')}/>`;
    out += `<path d="M340,${y - 14} C420,${y - 30} 520,${y - 30} 600,${y - 12} M340,${y + 14} C420,${y + 30} 520,${y + 30} 600,${y + 12}" ${st(wall, 3)}/>`;
    out += `<text x="340" y="${y + 70}" ${fl(MUTED, 'font-size:17px')}>рот</text><text x="600" y="${y + 70}" ${fl(MUTED, 'font-size:17px;text-anchor:end')}>выход</text>`;
    for (let i = 0; i < 7; i++) {
      const k = (t + ph * 0.15 + i / 7) % 1;
      const x = lerp(318, 622, k);
      const c = k < 0.45 ? food : waste;
      const r = lerp(7, 4, seg(k, 0.3, 0.7));
      out += `<circle cx="${f(x)}" cy="${f(y + Math.sin(k * 9 + i) * 4)}" r="${f(r)}" ${fl(c)}${op(k < 0.05 ? k / 0.05 : k > 0.95 ? (1 - k) / 0.05 : 1)}/>`;
    }
    return out;
  },
};

// ---------- 4. from a light-sensitive patch to an eye with a lens
const eye = {
  vb: [600, 300],
  stages: [['Пятно', 0], ['Чашечка', 0.25], ['Ямка-камера', 0.52], ['Хрусталик', 0.78]],
  label: 'Светочувствительное пятно, чашечка, ямка с узким отверстием и глаз с хрусталиком',
  draw(t) {
    const col = LINES.ecdy, pig = INK;
    const k1 = ease(seg(t, 0.05, 0.3)), k2 = ease(seg(t, 0.32, 0.58)), k3 = ease(seg(t, 0.62, 0.85));
    const a = lerp(lerp(0.12, 1.2, k1), 2.45, k2); // half-angle of the cup
    const L = 300;
    const R = L / (2 * a);
    const C = 430 - R, cy = 150;
    const arc = (rr, from, to) => {
      const p = [];
      for (let i = 0; i <= 60; i++) { const q = lerp(from, to, i / 60); p.push([C + rr * Math.cos(q), cy + rr * Math.sin(q)]); }
      return p;
    };
    let out = '';
    out += `<polyline points="${pts(arc(R + 10, -a, a))}" ${st(pig, 12)} stroke-linecap="round"/>`;
    out += `<polyline points="${pts(arc(R, -a, a))}" ${st(col, 8)} stroke-linecap="round"/>`;
    // light rays from the left
    const open = a > Math.PI / 2 ? R * Math.sin(Math.PI - a) : 999;
    const edgeX = C + R * Math.cos(a);
    for (let i = -3; i <= 3; i++) {
      const y0 = cy + i * 26;
      if (Math.abs(y0 - cy) > Math.min(open, 140) + 1) {
        out += `<line x1="20" y1="${y0}" x2="${f(Math.min(edgeX, 400) - 20)}" y2="${y0}" ${st('#d6a200', 2, 'none', 'opacity:.35')}/>`;
        continue;
      }
      if (k3 > 0) {
        const fx = C + R - 4, fy = cy - (y0 - cy) * 0.05;
        const lx = C - R * 0.45;
        out += `<polyline points="20,${y0} ${f(lx)},${y0} ${f(lerp(C + R * 0.8, fx, k3))},${f(lerp(y0, fy, k3))}" ${st('#d6a200', 2.4)}/>`;
      } else {
        const hx = C + Math.sqrt(Math.max(0, R * R - (y0 - cy) ** 2));
        out += `<line x1="20" y1="${y0}" x2="${f(hx - 4)}" y2="${y0}" ${st('#d6a200', 2.4)}/>`;
      }
    }
    if (k3 > 0) out += `<ellipse cx="${f(C - R * 0.15)}" cy="${cy}" rx="${f(R * 0.32)}" ry="${f(R * 0.42)}" ${st(LINES.cteno, 2.4, 'rgba(15,159,179,.18)')}${op(k3)}/>`;
    // the image on the receptors: blurred patch becoming a sharp dot
    out += `<text x="20" y="290" ${fl(MUTED, 'font-size:17px')}>${['видит только свет и тень', 'чувствует, откуда свет', 'различает размытые силуэты', 'видит чёткую картинку'][t < 0.25 ? 0 : t < 0.52 ? 1 : t < 0.78 ? 2 : 3]}</text>`;
    return out;
  },
};

// ---------- 5. stepwise growth with molts
const molt = {
  vb: [600, 320],
  stages: [['Панцирь не растёт', 0], ['Линька', 0.2], ['Новый панцирь твердеет', 0.24]],
  stageAt: t => { const k = (t * 5) % 1; return k < 0.08 ? 1 : k < 0.22 ? 2 : 0; },
  label: 'График роста: у членистоногого размер растёт ступеньками после каждой линьки, у позвоночного плавно',
  draw(t) {
    const col = LINES.ecdy;
    const X = k => 70 + k * 330, Y = s => 270 - s * 220;
    let out = `<line x1="70" y1="270" x2="410" y2="270" ${st(RULE, 2)}/><line x1="70" y1="270" x2="70" y2="40" ${st(RULE, 2)}/>
      <text x="410" y="298" ${fl(MUTED, 'font-size:17px;text-anchor:end')}>время</text>
      <text x="78" y="34" ${fl(MUTED, 'font-size:17px')}>размер</text>`;
    const size = k => { const m = Math.floor(k * 5 + 1e-9); const within = k * 5 - m; return 0.12 + m * 0.17 + 0.17 * ease(clamp(within / 0.08)); };
    const smooth = []; const step = [];
    for (let i = 0; i <= 200 * t; i++) { const k = i / 200; smooth.push([X(k), Y(0.12 + k * 0.85)]); step.push([X(k), Y(size(k))]); }
    if (smooth.length > 1) {
      out += `<polyline points="${pts(smooth)}" ${st(LINES.chord, 2.4, 'none', 'stroke-dasharray:6 6')}/>`;
      out += `<polyline points="${pts(step)}" ${st(col, 4)} stroke-linejoin="round"/>`;
    }
    for (let m = 1; m <= 4; m++) if (t >= m / 5) out += `<circle cx="${f(X(m / 5))}" cy="${f(Y(0.12 + m * 0.17))}" r="5" ${fl(col)}/>`;
    // the animal: a shell that grows only right after a molt
    const k = t, s = size(k), m = Math.floor(k * 5 + 1e-9), w = k * 5 - m;
    const R = 20 + s * 55, cx = 505, cy = 165;
    out += `<ellipse cx="${cx}" cy="${cy}" rx="${f(R)}" ry="${f(R * 0.72)}" ${st(col, 3, w < 0.22 && m > 0 ? 'rgba(234,116,20,.12)' : BG2)}/>`;
    for (let i = -2; i <= 2; i++) out += `<line x1="${f(cx + i * R * 0.32)}" y1="${f(cy - R * 0.6)}" x2="${f(cx + i * R * 0.32)}" y2="${f(cy + R * 0.6)}" ${st(col, 1.4, 'none', 'opacity:.5')}/>`;
    if (m > 0 && w < 0.22) {
      const r0 = 20 + (0.12 + (m - 1) * 0.17) * 55;
      out += `<ellipse cx="${cx - (1 - w / 0.22) * 6}" cy="${cy + 10 + w * 60}" rx="${f(r0)}" ry="${f(r0 * 0.72)}" ${st(MUTED, 2, 'none', 'stroke-dasharray:4 4')}${op(1 - w / 0.22)}/>`;
    }
    out += `<text x="430" y="40" ${fl(col, 'font-size:17px;font-weight:600')}>членистоногое</text><text x="430" y="64" ${fl(LINES.chord, 'font-size:17px')}>позвоночное</text>`;
    return out;
  },
};

// ---------- 6. jaws from the first gill arch
const jaw = {
  vb: [600, 300],
  stages: [['Жаберные дуги', 0], ['Передняя дуга растёт', 0.3], ['Челюсти', 0.7]],
  label: 'Голова рыбы сбоку: передняя жаберная дуга увеличивается и превращается в челюсти',
  draw(t, ph) {
    const c1 = LINES.chord, c2 = LINES.tetra;
    const p = ease(seg(t, 0.25, 0.75));
    let out = '';
    // head outline facing left
    out += `<path d="M560,70 C430,40 230,40 120,90 C70,112 50,140 52,160 C54,190 80,212 130,226 C240,256 430,250 560,230" ${st(MUTED, 2.4, BG2)}/>`;
    out += `<circle cx="170" cy="118" r="18" ${st(INK, 2.4, BG)}/><circle cx="166" cy="118" r="7" ${fl(INK)}/>`;
    out += `<rect x="170" y="76" width="260" height="26" rx="13" ${st(MUTED, 2, BG)}/>`;
    // gill arches: ">" shapes (joint pointing back), fish faces left
    const arch = (x, h, col, w, o = 1) => `<polyline${op(o)} points="${f(x - h * 0.35)},${f(160 - h)} ${f(x)},160 ${f(x - h * 0.35)},${f(160 + h)}" ${st(col, w)} stroke-linecap="round" stroke-linejoin="round"/>`;
    for (let i = 2; i < 6; i++) out += arch(270 + i * 50, 44, MUTED, 5);
    // second arch becomes the brace to the skull
    const bx = lerp(320, 270, p);
    out += p < 1 ? arch(bx, lerp(44, 40, p), c2, 6, 1 - p) : '';
    out += `<line x1="${f(lerp(bx - 15, 250, p))}" y1="${f(lerp(116, 96, p))}" x2="${f(lerp(bx, 252, p))}" y2="${f(lerp(160, 150, p))}" ${st(c2, 7)} stroke-linecap="round"${op(p)}/>`;
    // first arch grows forward into jaws; at the end the jaws open and close
    const bite = p >= 1 ? (Math.sin(ph * 4) * 0.5 + 0.5) * 16 * seg(t, 0.8, 0.9) : 0;
    const x = lerp(270, 250, p), h = lerp(44, 58, p), reach = lerp(0.35, 3.3, p);
    out += `<polyline points="${f(x - h * reach)},${f(160 - h * lerp(1, 0.55, p) - bite)} ${f(x)},${f(lerp(160, 152, p))} ${f(x - h * reach)},${f(160 + h * lerp(1, 0.6, p) + bite)}" ${st(c1, lerp(5, 9, p))} stroke-linecap="round" stroke-linejoin="round"/>`;
    if (p > 0.8) out += `<g${op(seg(p, 0.8, 1))}>${[0, 1, 2, 3, 4].map(i => `<path d="M${70 + i * 30},${f(127 - bite + i * 2)} l6,10 l6,-10 M${70 + i * 30},${f(191 + bite - i * 2)} l6,-10 l6,10" ${st(INK, 1.6)}/>`).join('')}</g>`;
    return out;
  },
};

// ---------- 7. fin to limb
const LIMBS = [
  { hum: [70, 16], ru: [52, 11, 0.32], name: 'eus' },
  { hum: [78, 18], ru: [62, 12, 0.36], name: 'tik' },
  { hum: [92, 20], ru: [78, 11, 0.24], name: 'aca' },
];
function bone(x1, y1, x2, y2, w, col) {
  return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" ${st(col, w)} stroke-linecap="round"/>`;
}
const limb = {
  vb: [600, 300],
  stages: [['Плавник эустеноптерона', 0, 'eus'], ['Плавник тиктаалика', 0.42, 'tik'], ['Лапа акантостеги', 0.8, 'aca']],
  legend: [['Плечевая кость', LINES.chord], ['Лучевая и локтевая', LINES.tetra], ['Кисть и пальцы', LINES.ecdy]],
  label: 'Кости плавника и лапы: плечевая кость, две кости предплечья и дальняя часть, которая меняется сильнее всего',
  draw(t) {
    const kA = ease(seg(t, 0.15, 0.45)), kB = ease(seg(t, 0.55, 0.85));
    const mix = (i) => {
      const A = LIMBS[0], B = LIMBS[1], C = LIMBS[2];
      const g = (sel) => sel(A).map((v, j) => lerp(lerp(v, sel(B)[j], kA), sel(C)[j], kB));
      return g(i);
    };
    const [hl, hw] = mix(x => x.hum), [rl, rw, rs] = mix(x => x.ru);
    const x0 = 110, y0 = 150;
    let out = `<path d="M40,60 C80,90 90,210 40,240" ${st(MUTED, 3, 'none', 'stroke-dasharray:3 6')}/><text x="30" y="284" ${fl(MUTED, 'font-size:17px')}>плечо</text>`;
    const hx = x0 + hl;
    out += bone(x0, y0, hx, y0, hw, LINES.chord);
    const ux = hx + Math.cos(-rs) * rl, uy = y0 + Math.sin(-rs) * rl;
    const rx = hx + Math.cos(rs * 0.5) * rl, ry = y0 + Math.sin(rs * 0.5) * rl;
    out += bone(hx + 4, y0 - 3, ux, uy, rw, LINES.tetra) + bone(hx + 4, y0 + 3, rx, ry, rw, LINES.tetra);
    const D = LINES.ecdy;
    // distal parts cross-fade between the three animals
    const wE = 1 - kA, wT = kA * (1 - kB), wC = kB;
    if (wE > 0.02) {
      let g = '';
      let px = ux, py = uy;
      for (let i = 0; i < 3; i++) { const nx = px + 26, ny = py - 6; g += bone(px + 4, py, nx, ny, 8 - i, D); px = nx; py = ny; }
      for (let i = 0; i < 12; i++) {
        const a = -0.9 + i * 0.16;
        g += `<line x1="${f(rx + 10)}" y1="${f(ry - 30 + i * 6)}" x2="${f(rx + 10 + Math.cos(a) * 170)}" y2="${f(ry - 30 + i * 6 + Math.sin(a) * 170)}" ${st(MUTED, 1.4)}/>`;
      }
      out += `<g${op(wE)}>${g}</g>`;
    }
    if (wT > 0.02) {
      let g = '';
      for (let i = 0; i < 5; i++) {
        const a = -0.55 + i * 0.27; const sx = ux + 6 + i * 2, sy = uy + i * 8;
        g += bone(sx, sy, sx + Math.cos(a) * 30, sy + Math.sin(a) * 30, 7, D);
        g += `<line x1="${f(sx + Math.cos(a) * 38)}" y1="${f(sy + Math.sin(a) * 38)}" x2="${f(sx + Math.cos(a) * 110)}" y2="${f(sy + Math.sin(a) * 110)}" ${st(MUTED, 1.4)}/>`;
      }
      out += `<g${op(wT)}>${g}</g>`;
    }
    if (wC > 0.02) {
      let g = '';
      const cx = (ux + rx) / 2 + 12, cy = (uy + ry) / 2;
      g += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="14" ry="${f(Math.abs(ry - uy) / 2 + 10)}" ${st(D, 4, BG)}/>`;
      for (let i = 0; i < 8; i++) {
        const a = -0.62 + i * 0.175; let px = cx + 12, py = cy + (i - 3.5) * 7;
        for (let j = 0; j < 3; j++) { const L = 26 - j * 4; const nx = px + Math.cos(a) * L, ny = py + Math.sin(a) * L; g += bone(px + 3, py, nx, ny, 5 - j, D); px = nx; py = ny; }
      }
      out += `<g${op(wC)}>${g}</g>`;
    }
    return out;
  },
};

// ---------- 8. the amniotic egg
const egg = {
  vb: [480, 320],
  stages: [['Зародыш', 0, 0, INK], ['Амнион: пузырь с водой', 0.14, 1, '#2f8fd8'], ['Желточный мешок: запас еды', 0.3, 2, '#d6a200'], ['Аллантоис: мешок для отходов', 0.46, 3, '#5d9a3c'], ['Хорион: оболочка для дыхания', 0.62, 4, '#b8577a'], ['Белок и скорлупа', 0.78, 5, MUTED]],
  label: 'Яйцо амниот в разрезе: зародыш, амнион, желточный мешок, аллантоис, хорион, белок и скорлупа',
  draw(t) {
    const S = this.stages;
    const o = i => ease(seg(t, S[i][1], S[i][1] + 0.12));
    const cx = 240, cy = 165;
    let out = '';
    out += `<ellipse cx="${cx}" cy="${cy}" rx="200" ry="148" ${st(MUTED, 7, 'rgba(200,190,150,.18)')}${op(Math.max(0.08, o(5)))}/>`;
    out += `<ellipse cx="${cx}" cy="${cy}" rx="178" ry="128" ${st(S[4][3], 3, 'none')}${op(o(4))}/>`;
    out += `<path d="M${cx + 30},${cy - 40} C${cx + 150},${cy - 120} ${cx + 175},${cy + 30} ${cx + 70},${cy + 30}" ${st(S[3][3], 3, 'rgba(93,154,60,.18)')}${op(o(3))}/>`;
    out += `<circle cx="${cx - 10}" cy="${cy + 70}" r="${f(lerp(20, 46, o(2)))}" ${st(S[2][3], 3, 'rgba(214,162,0,.35)')}${op(o(2))}/>`;
    out += `<ellipse cx="${cx - 20}" cy="${cy - 18}" rx="76" ry="60" ${st(S[1][3], 3, 'rgba(47,143,216,.15)')}${op(o(1))}/>`;
    // curled embryo
    out += `<path d="M${cx - 50},${cy - 20} C${cx - 50},${cy - 60} ${cx + 10},${cy - 64} ${cx + 18},${cy - 22} C${cx + 24},${cy + 8} ${cx - 8},${cy + 22} ${cx - 20},${cy + 4} C${cx - 28},${cy - 8} ${cx - 14},${cy - 20} ${cx - 4},${cy - 12}" ${st(INK, 10, 'none', 'stroke-linecap:round')}/>`;
    out += `<circle cx="${cx - 40}" cy="${cy - 30}" r="15" ${fl(INK)}/><circle cx="${cx - 44}" cy="${cy - 33}" r="4" ${fl(BG)}/>`;
    out += `<line x1="${cx - 8}" y1="${cy + 6}" x2="${cx - 10}" y2="${cy + 40}" ${st(INK, 3)}${op(o(2))}/>`;
    return out;
  },
};

// ---------- 9. five stages of the feather
function vane(left, right, len, curve, op1) {
  // a vane: rachis from base (0,0) up to (curve, -len); widths left/right at mid
  const P = k => [curve * k * k, -len * k];
  const L = [], Rr = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20; const w = Math.sin(Math.PI * Math.min(1, k * 1.08)) ** 0.8;
    const [x, y] = P(k);
    L.push([x - left * w, y - 6 * w]); Rr.push([x + right * w, y - 6 * w]);
  }
  return [L, Rr, P];
}
const feather = {
  vb: [600, 320],
  stages: [['Полая нить', 0], ['Пучок нитей', 0.2], ['Стержень и бородки', 0.42], ['Сцепленное опахало', 0.64], ['Несимметричное перо для полёта', 0.84]],
  label: 'Пять стадий пера: нить, пучок, стержень с бородками, сцепленное опахало и несимметричное маховое перо',
  draw(t) {
    const col = LINES.saur;
    const k = t * 4;
    const w = i => clamp(1 - Math.abs(k - i) * 1.25);
    const bx = 300, by = 300;
    let out = `<line x1="200" y1="${by}" x2="400" y2="${by}" ${st(RULE, 2)}/>`;
    const g = (i, s) => (w(i) > 0.02 ? `<g transform="translate(${bx} ${by})"${op(w(i))}>${s}</g>` : '');
    out += g(0, `<path d="M0,0 C6,-80 -6,-160 8,-230" ${st(col, 5)} stroke-linecap="round"/>`);
    let tuft = '';
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.13; tuft += `<path d="M0,0 C${f(Math.sin(a) * 60)},-80 ${f(Math.sin(a) * 150)},-150 ${f(Math.sin(a) * 200 + 6)},-${f(220 - Math.abs(i - 4) * 10)}" ${st(col, 2.4)}/>`; }
    out += g(1, tuft);
    const barbs = (left, right, len, curve, open) => {
      const [, , P] = vane(left, right, len, curve);
      let s = `<path d="M0,0 Q${curve * 0.25},${-len * 0.5} ${curve},${-len}" ${st(col, 5)} stroke-linecap="round"/>`;
      for (let i = 2; i < 19; i++) {
        const kk = i / 20; const [x, y] = P(kk); const ww = Math.sin(Math.PI * Math.min(1, kk * 1.08)) ** 0.8;
        const wav = open ? Math.sin(i * 2.1) * 10 : 0;
        s += `<path d="M${f(x)},${f(y)} q${f(-left * ww * 0.5)},${f(-6 + wav)} ${f(-left * ww)},${f(-14 * ww)}" ${st(col, 1.6)}/>`;
        s += `<path d="M${f(x)},${f(y)} q${f(right * ww * 0.5)},${f(-6 - wav)} ${f(right * ww)},${f(-14 * ww)}" ${st(col, 1.6)}/>`;
      }
      return s;
    };
    out += g(2, barbs(70, 70, 240, 0, true));
    const filled = (left, right, curve) => {
      const [L, Rr] = vane(left, right, 250, curve);
      return `<polygon points="${pts([[0, 0], ...L, ...Rr.reverse()])}" ${st(col, 2, 'rgba(58,63,166,.16)')}/>` + barbs(left, right, 250, curve, false);
    };
    out += g(3, filled(62, 62, 0));
    out += g(4, filled(30, 78, -40));
    return out;
  },
};

// ---------- 10. diversity through time with the five extinctions
const DIV = [[540, 30], [525, 120], [510, 190], [490, 220], [470, 380], [450, 470], [444, 330], [430, 380], [400, 400], [380, 420], [372, 340], [358, 330], [330, 360], [300, 370], [262, 380], [252, 170], [240, 220], [215, 300], [201, 250], [180, 320], [145, 390], [100, 520], [70, 600], [66, 470], [50, 580], [25, 720], [0, 800]];
const diversity = {
  vb: [640, 320],
  stages: [['Палеозой', 0], ['Мезозой', 0.54], ['Кайнозой', 0.88]],
  label: 'График числа семейств морских животных за 540 миллионов лет с пятью резкими провалами',
  draw(t) {
    const X = ma => 40 + (540 - ma) / 540 * 570, Y = v => 270 - v / 820 * 230;
    const now = 540 - t * 540;
    let out = `<line x1="40" y1="270" x2="612" y2="270" ${st(RULE, 2)}/>`;
    for (const ma of [500, 400, 300, 200, 100, 0]) out += `<text x="${f(X(ma))}" y="296" ${fl(MUTED, 'font-size:17px;text-anchor:middle')}>${ma}</text>`;
    out += `<text x="612" y="316" ${fl(MUTED, 'font-size:15px;text-anchor:end')}>млн лет назад</text>`;
    for (const e of [445, 372, 252, 201, 66]) {
      if (now > e) continue;
      out += `<line x1="${f(X(e))}" y1="30" x2="${f(X(e))}" y2="270" ${st('var(--ext)', 1.4, 'none', 'stroke-dasharray:3 4')}/><text x="${f(X(e))}" y="22" ${fl('var(--ext)', 'font-size:16px;text-anchor:middle')}>${e}</text>`;
    }
    const p = [];
    for (let i = 0; i < DIV.length; i++) {
      const [a, v] = DIV[i];
      if (a >= now) p.push([X(a), Y(v)]);
      else { const [a0, v0] = DIV[i - 1]; const k = (a0 - now) / (a0 - a); p.push([X(now), Y(lerp(v0, v, k))]); break; }
    }
    if (p.length > 1) {
      out += `<polygon points="${pts([[p[0][0], 270], ...p, [p[p.length - 1][0], 270]])}" ${fl('rgba(29,95,209,.14)')}/>`;
      out += `<polyline points="${pts(p)}" ${st(LINES.chord, 3)} stroke-linejoin="round"/>`;
    }
    return out;
  },
};

export const ANIMS = { colony, sting, gut, eye, molt, jaw, limb, egg, feather, diversity };

const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// Mount an animation into a figure element; returns nothing. Plays once when it scrolls into view.
export function mount(fig, name) {
  const A = ANIMS[name];
  if (!A) return;
  const [W, H] = A.vb;
  fig.classList.add('anim');
  fig.innerHTML = `<div class="stage"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${A.label}"></svg></div>
    <div class="ctl"><button type="button" class="play" aria-label="Запустить"><svg viewBox="0 0 20 20" aria-hidden="true"><path class="i-play" d="M6 4 L16 10 L6 16 Z"/><g class="i-pause"><rect x="5" y="4" width="3.5" height="12"/><rect x="11.5" y="4" width="3.5" height="12"/></g></svg></button>
    <input type="range" min="0" max="1000" value="0" aria-label="Положение анимации"></div>
    <ol class="steps">${A.stages.map(s => `<li>${s[3] ? `<i style="background:${s[3]}"></i>` : ''}${s[0]}</li>`).join('')}</ol>
    ${A.legend ? `<ul class="alegend">${A.legend.map(([n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join('')}</ul>` : ''}
    ${fig.dataset.cap ? `<figcaption>${fig.dataset.cap.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]))}</figcaption>` : ''}`;
  const svg = fig.querySelector('svg'), btn = fig.querySelector('.play'), range = fig.querySelector('input');
  const steps = [...fig.querySelectorAll('.steps li')];
  const DUR = name === 'diversity' ? 9000 : name === 'feather' || name === 'egg' ? 8000 : 6500;
  let t = 0, playing = false, last = 0, ph = 0, played = false, endAt = 0;
  function render() {
    svg.innerHTML = A.draw(t, ph);
    range.value = Math.round(t * 1000);
    let cur = A.stageAt ? A.stageAt(t) : 0;
    if (!A.stageAt) A.stages.forEach((s, i) => { if (t >= s[1]) cur = i; });
    steps.forEach((li, i) => li.classList.toggle('on', i === cur));
  }
  function frame(now) {
    if (!playing) return;
    const dt = Math.min(64, now - last); last = now;
    ph += dt / 1000;
    t = Math.min(1, t + dt / DUR);
    render();
    if (t >= 1) {
      if (!endAt) endAt = now;
      if (now - endAt > 1800) { stop(); return; }
    }
    requestAnimationFrame(frame);
  }
  function play() {
    if (t >= 1) t = 0;
    endAt = 0;
    playing = true; played = true; last = performance.now();
    btn.classList.add('on'); btn.setAttribute('aria-label', 'Пауза');
    requestAnimationFrame(frame);
  }
  function stop() {
    playing = false; btn.classList.remove('on'); btn.setAttribute('aria-label', 'Запустить');
  }
  btn.addEventListener('click', () => (playing ? stop() : play()));
  range.addEventListener('input', () => { stop(); played = true; t = range.value / 1000; render(); });
  if (reduce.matches) { t = 1; render(); return; }
  render();
  new IntersectionObserver((es, ob) => {
    if (es.some(e => e.isIntersecting) && !played) { ob.disconnect(); play(); }
  }, { threshold: 0.6 }).observe(fig);
}
