// Hand-drawn style SVG schemes and small specimen icons, built in code.
const NS = 'http://www.w3.org/2000/svg';
function svg(viewBox, inner, cls = '') {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', viewBox);
  if (cls) s.setAttribute('class', cls);
  s.setAttribute('role', 'img');
  s.innerHTML = inner;
  return s;
}
const C = {
  ink: '#2b2a24', dim: '#7b7669', green: '#5a9e48', deep: '#2f6e38', teal: '#2f8f87', amber: '#c98f2e',
  pink: '#e08aab', violet: '#7a62c8', red: '#b8444f', brown: '#7a5a36', blue: '#3f84b8',
};
const T = (x, y, s, a = 'middle', cls = 'lbl') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}">${s}</text>`;
const arrow = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="arr" marker-end="url(#ah)"/>`;
const DEFS = `<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.dim}"/></marker></defs>`;

// ------------------------------------------------------------ endosymbiosis
function endo() {
  const cyan = (x, y, r = 14) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.5}" ry="${r}" fill="${C.teal}" opacity=".9"/><ellipse cx="${x}" cy="${y}" rx="${r * 1.5 - 4}" ry="${r - 4}" fill="none" stroke="#bff" stroke-width="1" opacity=".5"/>`;
  const host = (x, y) => `<circle cx="${x}" cy="${y}" r="62" fill="#e6ecdc" stroke="${C.ink}" stroke-width="1.6"/><circle cx="${x - 10}" cy="${y + 8}" r="20" fill="${C.violet}" opacity=".85"/>`;
  const chl = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="15" ry="9" fill="${C.green}"/><ellipse rx="18" ry="12" fill="none" stroke="${C.green}" stroke-width="1.2" opacity=".7"/><path d="M-9,0 h18 M-7,-3 h14 M-7,3 h14" stroke="#204a1c" stroke-width="1"/></g>`;
  return svg('0 0 760 230', `${DEFS}
    ${host(90, 110)}${cyan(185, 62)}
    ${arrow(166, 76, 140, 92)}
    ${T(90, 205, '1. Клетка с ядром обволакивает')}${T(90, 222, 'цианобактерию')}
    ${arrow(205, 110, 255, 110)}
    ${host(330, 110)}${cyan(352, 82, 12)}<circle cx="352" cy="82" r="24" fill="none" stroke="${C.ink}" stroke-dasharray="3 3" stroke-width="1"/>
    ${T(330, 205, '2. Бактерию не переваривают:')}${T(330, 222, 'она живёт и делится внутри')}
    ${arrow(445, 110, 495, 110)}
    ${host(570, 110)}${chl(585, 70, 20)}${chl(610, 112, -30)}${chl(540, 140, 60)}${chl(595, 150, 10)}
    ${T(570, 205, '3. Через много поколений это')}${T(570, 222, 'хлоропласт: двойная мембрана, своя ДНК')}
    <g transform="translate(690 40)">${T(0, 0, 'ядро', 'start', 'lbl sm')}<circle cx="-10" cy="-4" r="5" fill="${C.violet}"/>
    ${T(0, 22, 'хлоропласт', 'start', 'lbl sm')}<ellipse cx="-10" cy="18" rx="7" ry="4" fill="${C.green}"/></g>
  `, 'dg');
}

// ------------------------------------------------------------ alternation of generations: who is big
function cycle() {
  const rows = [
    ['Мхи', 0.85, 0.22, 'зелёный мох это гаметофит, коробочка на ножке это спорофит'],
    ['Растения Райни', 0.42, 0.5, 'оба поколения ветвистые и почти равные'],
    ['Папоротники', 0.08, 0.9, 'заросток в несколько миллиметров, папоротник это спорофит'],
    ['Хвойные', 0.03, 1, 'гаметофит внутри семяпочки и пылинки'],
    ['Цветковые', 0.012, 1, 'женский гаметофит из 7 клеток, мужской из 3'],
  ];
  let g = '';
  rows.forEach(([name, ga, sp, note], i) => {
    const y = 34 + i * 54;
    g += T(0, y + 14, name, 'start', 'lbl b');
    g += `<rect x="150" y="${y}" width="${Math.max(3, ga * 250)}" height="14" rx="3" fill="${C.green}"/>`;
    g += `<rect x="150" y="${y + 18}" width="${Math.max(3, sp * 250)}" height="14" rx="3" fill="${C.amber}"/>`;
    g += T(420, y + 14, note, 'start', 'lbl sm');
  });
  return svg('0 0 760 300', `
    ${T(0, 12, 'Кто главный в жизни растения', 'start', 'lbl h')}
    <rect x="420" y="282" width="12" height="10" fill="${C.green}"/>${T(438, 291, 'гаметофит: одинарный набор хромосом, делает половые клетки', 'start', 'lbl sm')}
    <rect x="150" y="282" width="12" height="10" fill="${C.amber}"/>${T(168, 291, 'спорофит: двойной набор, делает споры', 'start', 'lbl sm')}
    ${g}`, 'dg');
}

// ------------------------------------------------------------ telome theory, four steps
function telome() {
  const Y = 200;
  const fork = (x, y, len, a, d, mode) => {
    // mode 0 equal, 1 overtopping
    if (d === 0) return { s: `<ellipse cx="${x}" cy="${y}" rx="3" ry="5" fill="${C.amber}" transform="rotate(${a * 57.3} ${x} ${y})"/>`, tips: [[x, y]] };
    const x2 = x + Math.sin(a) * len, y2 = y - Math.cos(a) * len;
    let s = `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${C.green}" stroke-width="${1 + d * 0.8}" stroke-linecap="round"/>`;
    const tips = [];
    const sp = 0.42;
    const A = mode ? [a + 0.05, a + (d % 2 ? 0.9 : -0.9)] : [a - sp, a + sp];
    const L = mode ? [len * 0.85, len * 0.5] : [len * 0.75, len * 0.75];
    for (let k = 0; k < 2; k++) {
      const r = fork(x2, y2, L[k], A[k], mode && k === 1 ? Math.min(d - 1, 2) : d - 1, mode && k === 1 ? 0 : mode);
      s += r.s; tips.push(...r.tips);
    }
    return { s, tips };
  };
  const p1 = fork(80, Y, 42, 0, 4, 0);
  const p2 = fork(260, Y, 40, 0, 5, 1);
  // planation: flat side branches, drawn as a frond skeleton
  const frond = (cx, web) => {
    let s = `<line x1="${cx}" y1="${Y}" x2="${cx}" y2="${Y - 165}" stroke="${C.green}" stroke-width="3" stroke-linecap="round"/>`;
    for (let i = 0; i < 6; i++) {
      const y = Y - 30 - i * 24, l = 50 - i * 6;
      for (const sgn of [-1, 1]) {
        const ex = cx + sgn * l, ey = y - 16;
        if (web) s += `<path d="M${cx},${y + 6} Q${cx + sgn * l * 0.6},${y + 4} ${ex},${ey} Q${cx + sgn * l * 0.5},${y - 18} ${cx},${y - 10} z" fill="${C.deep}" opacity=".9"/>`;
        s += `<line x1="${cx}" y1="${y}" x2="${ex}" y2="${ey}" stroke="${web ? '#a8e08f' : C.green}" stroke-width="${web ? 1 : 2}"/>`;
        s += `<line x1="${cx + sgn * l * 0.5}" y1="${y - 8}" x2="${cx + sgn * l * 0.55}" y2="${y - 22}" stroke="${web ? '#a8e08f' : C.green}" stroke-width="1"/>`;
      }
    }
    return s;
  };
  return svg('0 0 760 270', `${DEFS}
    ${p1.s}${T(80, 232, '0. Равные развилки', 'middle', 'lbl b')}${T(80, 250, 'как у куксонии')}
    ${p2.s}${T(260, 232, '1. Перевершинивание', 'middle', 'lbl b')}${T(260, 250, 'одна ветка главная')}
    ${frond(450, false)}${T(450, 232, '2. Уплощение', 'middle', 'lbl b')}${T(450, 250, 'ветки в одной плоскости')}
    ${frond(650, true)}${T(650, 232, '3. Перепонки', 'middle', 'lbl b')}${T(650, 250, 'промежутки зарастают: лист')}
    ${arrow(140, 120, 185, 120)}${arrow(325, 120, 370, 120)}${arrow(525, 120, 570, 120)}
  `, 'dg');
}

// ------------------------------------------------------------ seed anatomy
function seed() {
  return svg('0 0 760 280', `${DEFS}
    <g transform="translate(200 140)">
      <path d="M0,-118 C78,-110 98,-30 92,30 C84,96 40,120 0,122 C-40,120 -84,96 -92,30 C-98,-30 -78,-110 -12,-118 L-6,-104 L6,-104 z" fill="#5b4630" stroke="${C.brown}" stroke-width="3"/>
      <path d="M0,-98 C60,-90 76,-26 72,28 C66,82 34,102 0,104 C-34,102 -66,82 -72,28 C-76,-26 -60,-90 0,-98 z" fill="#d9c79a"/>
      <path d="M0,-80 C40,-74 52,-20 48,26 C44,66 22,82 0,84 C-22,82 -44,66 -48,26 C-52,-20 -40,-74 0,-80 z" fill="#efe2bd"/>
      <path d="M-6,-60 C-24,-40 -20,10 -8,40 C0,58 14,54 16,36 C22,0 20,-40 6,-62 z" fill="${C.green}"/>
      <circle cx="0" cy="-112" r="4" fill="${C.ink}"/>
    </g>
    ${arrow(305, 40, 208, -2 + 140 - 115)}
    ${T(312, 44, 'микропиле: вход для пыльцевой трубки', 'start')}
    ${arrow(320, 92, 285, 110)}${T(326, 96, 'семенная кожура из интегументов', 'start')}
    ${arrow(320, 150, 258, 160)}${T(326, 154, 'запас еды: ткань гаметофита у голосеменных,', 'start')}${T(326, 172, 'эндосперм у цветковых', 'start')}
    ${arrow(320, 214, 214, 168)}${T(326, 218, 'зародыш: новый спорофит с корешком и почечкой', 'start')}
    ${T(200, 274, 'Строение семени, схема', 'middle', 'lbl sm')}
  `, 'dg');
}

// ------------------------------------------------------------ flower + double fertilization
function flower() {
  let petals = '';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI - Math.PI;
    const x = 160 + Math.cos(a) * 70, y = 160 + Math.sin(a) * 40 - 20;
    petals += `<ellipse cx="${x}" cy="${y}" rx="34" ry="16" fill="${C.pink}" opacity=".85" transform="rotate(${a * 57.3 + 90} ${x} ${y})"/>`;
  }
  const stamen = (x, a) => `<line x1="${x}" y1="170" x2="${x + a}" y2="92" stroke="${C.ink}" stroke-width="1.5"/><ellipse cx="${x + a}" cy="88" rx="6" ry="9" fill="${C.amber}"/>`;
  return svg('0 0 760 300', `${DEFS}
    <path d="M60,200 Q160,250 260,200 L240,190 Q160,226 80,190z" fill="${C.deep}"/>
    ${petals}
    ${stamen(118, -14)}${stamen(130, -4)}${stamen(190, 4)}${stamen(202, 14)}
    <path d="M146,196 C130,170 140,150 156,150 L156,92 C156,84 164,84 164,92 L164,150 C180,150 190,170 174,196 z" fill="${C.green}"/>
    <ellipse cx="160" cy="88" rx="12" ry="6" fill="#bfe8a0"/>
    <path d="M160,94 C158,120 168,146 162,170" stroke="${C.amber}" stroke-width="1.5" fill="none" stroke-dasharray="3 2"/>
    <ellipse cx="160" cy="178" rx="9" ry="12" fill="#efe2bd" stroke="${C.ink}" stroke-width="1"/>
    ${T(160, 286, 'Цветок в разрезе, схема', 'middle', 'lbl sm')}
    ${arrow(330, 60, 180, 84)}${T(336, 64, 'рыльце ловит пыльцу', 'start')}
    ${arrow(330, 110, 166, 130)}${T(336, 114, 'пыльцевая трубка растёт к семяпочке', 'start')}
    ${arrow(330, 160, 212, 94)}${T(336, 164, 'тычинки делают пыльцу', 'start')}
    ${arrow(330, 210, 172, 180)}${T(336, 214, 'семяпочка в закрытой завязи', 'start')}
    <g transform="translate(560 50)">
      ${T(70, 0, 'Двойное оплодотворение', 'middle', 'lbl b')}
      <circle cx="20" cy="40" r="7" fill="${C.amber}"/><circle cx="20" cy="70" r="7" fill="${C.amber}"/>${T(20, 98, '2 спермия')}
      ${arrow(32, 40, 104, 120)}${arrow(32, 70, 104, 186)}
      <circle cx="120" cy="124" r="14" fill="${C.green}"/>${T(120, 156, 'яйцеклетка → зародыш')}
      <circle cx="120" cy="196" r="18" fill="#efe2bd" stroke="${C.ink}" stroke-width="1"/>${T(120, 232, 'центральная клетка →')}${T(120, 248, 'эндосперм, запас еды')}
    </g>
  `, 'dg');
}

// ------------------------------------------------------------ small specimen icons
const ICONS = {
  strom: () => `<path d="M10,90 Q20,40 50,38 Q80,40 90,90 z" fill="#7d6a52"/>${[46, 54, 62, 70, 78].map((y) => `<path d="M${14 + (y - 40) * 0.2},${y} Q50,${y - 30} ${86 - (y - 40) * 0.2},${y}" stroke="#c9b38c" fill="none" stroke-width="1.5"/>`).join('')}<path d="M0,90 H100" stroke="${C.blue}" stroke-width="3"/>`,
  spiral: () => `<path d="M${Array.from({ length: 60 }, (_, i) => `${10 + i * 1.35},${50 + Math.sin(i * 0.55) * 18}`).join(' L')}" stroke="${C.teal}" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  red: () => `${[0, 1, 2].map((k) => `<path d="M${30 + k * 20},92 C${25 + k * 22},60 ${40 + k * 18},40 ${32 + k * 22},10" stroke="${C.red}" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="7 2"/>`).join('')}`,
  glauco: () => `<circle cx="50" cy="50" r="38" fill="#e6ecdc" stroke="${C.ink}"/>${[[35, 38], [62, 40], [42, 64], [66, 64]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="${C.blue}"/><circle cx="${x}" cy="${y}" r="12.5" fill="none" stroke="${C.amber}" stroke-width="1.5"/>`).join('')}`,
  branch: () => `<path d="M50,95 V55 M50,70 L28,45 M50,58 L72,30 M28,45 L18,22 M28,45 L36,24 M72,30 L80,10" stroke="${C.green}" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="9 2"/>`,
  ulva: () => `<path d="M50,95 C20,80 8,40 30,14 C45,30 52,8 70,16 C92,40 84,80 50,95 z" fill="${C.green}" opacity=".85"/><path d="M50,95 C48,60 52,40 46,20" stroke="#bfe8a0" fill="none"/>`,
  disc: () => `<circle cx="50" cy="50" r="36" fill="${C.deep}"/>${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.283; return `<line x1="50" y1="50" x2="${50 + Math.cos(a) * 36}" y2="${50 + Math.sin(a) * 36}" stroke="#a8e08f" stroke-width="1"/>`; }).join('')}<circle cx="50" cy="50" r="22" fill="none" stroke="#a8e08f"/>`,
  tetrad: () => `${[[40, 40], [62, 40], [40, 62], [62, 62]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${C.amber}" stroke="#7a5a2a" stroke-width="2"/>`).join('')}<circle cx="51" cy="51" r="30" fill="none" stroke="${C.ink}" stroke-dasharray="3 3"/>`,
  sphag: () => `<path d="M50,95 V20" stroke="${C.green}" stroke-width="3"/>${[30, 45, 60, 75].map((y) => `<path d="M50,${y} q-20,6 -26,18 M50,${y} q20,6 26,18" stroke="${C.green}" stroke-width="3" fill="none"/>`).join('')}<circle cx="50" cy="18" r="10" fill="#b9d36a"/>`,
  horn: () => `<path d="M10,88 Q50,66 90,88 z" fill="${C.deep}"/>${[30, 44, 58, 70].map((x, i) => `<path d="M${x},84 Q${x + 2},${50 - i * 4} ${x - 4 + i * 3},${20 + i * 4}" stroke="${C.green}" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('')}`,
  lyco: () => `<path d="M50,95 V10" stroke="${C.green}" stroke-width="4"/>${Array.from({ length: 12 }, (_, i) => `<path d="M50,${88 - i * 6.5} l${i % 2 ? 12 : -12},-8" stroke="${C.green}" stroke-width="2"/>`).join('')}`,
  rhynia: () => `<path d="M50,95 V60 L36,40 L30,16 M36,40 L44,18 M50,60 L66,38 L60,14 M66,38 L76,18" stroke="${C.green}" stroke-width="4" fill="none" stroke-linecap="round"/>${[[30, 12], [44, 14], [60, 10], [76, 14]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="7" fill="${C.amber}"/>`).join('')}`,
  osmunda: () => `<path d="M50,95 C48,60 56,40 50,8" stroke="${C.green}" stroke-width="3" fill="none"/>${Array.from({ length: 7 }, (_, i) => `<ellipse cx="${50 + (i % 2 ? 16 : -16)}" cy="${84 - i * 11}" rx="14" ry="5" fill="${C.green}" transform="rotate(${i % 2 ? -20 : 20} ${50 + (i % 2 ? 16 : -16)} ${84 - i * 11})"/>`).join('')}`,
  tree: () => `<path d="M46,95 L48,30 L52,30 L54,95 z" fill="${C.brown}"/>${Array.from({ length: 9 }, (_, i) => { const a = -1.2 + i * 0.3; return `<path d="M50,30 Q${50 + Math.sin(a) * 20},${30 - Math.cos(a) * 20} ${50 + Math.sin(a) * 34},${30 - Math.cos(a) * 18 + 10}" stroke="${C.green}" stroke-width="2.5" fill="none"/>`; }).join('')}`,
  seed: () => `${[[34, 30], [66, 30], [50, 58]].map(([x, y]) => `<path d="M${x},${y + 30} V${y + 18}" stroke="${C.green}" stroke-width="3"/><ellipse cx="${x}" cy="${y + 8}" rx="8" ry="11" fill="#d9c79a"/>${[-1, 0, 1].map((k) => `<path d="M${x},${y + 18} q${k * 12},-10 ${k * 9},-24" stroke="${C.green}" stroke-width="2" fill="none"/>`).join('')}`).join('')}<path d="M34,60 Q50,92 50,96 M66,60 Q50,92 50,96 M50,88 V96" stroke="${C.green}" stroke-width="3" fill="none"/>`,
  ginkgo: () => `<path d="M50,95 V58" stroke="${C.green}" stroke-width="3"/><path d="M50,60 L18,26 Q34,10 48,22 L50,30 L52,22 Q66,10 82,26 z" fill="#d6c24a"/><path d="M50,60 L30,26 M50,60 L42,20 M50,60 L58,20 M50,60 L70,26" stroke="#8a7a20" stroke-width="1"/>`,
  wollemi: () => `<path d="M48,96 L49,8 L51,8 L52,96 z" fill="${C.brown}"/>${Array.from({ length: 8 }, (_, i) => `<path d="M50,${20 + i * 9} q${i % 2 ? 22 : -22},2 ${i % 2 ? 28 : -28},14" stroke="${C.deep}" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}`,
  water: () => `<path d="M0,70 Q25,62 50,70 T100,70 V100 H0z" fill="${C.blue}" opacity=".45"/><path d="M50,96 C46,70 54,50 48,22" stroke="${C.green}" stroke-width="2.5" fill="none"/>${[30, 45, 60].map((y, i) => `<path d="M49,${y} q${i % 2 ? 14 : -14},-4 ${i % 2 ? 18 : -18},-14" stroke="${C.green}" stroke-width="2" fill="none"/><circle cx="${49 + (i % 2 ? 18 : -18)}" cy="${y - 14}" r="3" fill="${C.amber}"/>`).join('')}`,
};

export function initDiagrams() {
  const map = { 'dg-endo': endo, 'dg-cycle': cycle, 'dg-telome': telome, 'dg-seed': seed, 'dg-flower': flower };
  for (const [id, fn] of Object.entries(map)) {
    const host = document.getElementById(id);
    if (host) host.append(fn());
  }
  document.querySelectorAll('.spec-icon').forEach((el) => {
    const f = ICONS[el.dataset.icon];
    if (f) el.append(svg('0 0 100 100', f()));
  });
}
