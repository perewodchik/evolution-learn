// Scroll-driven story: one morphing plant, a running year counter, a scale bar.
import { initCharts } from './charts.js';
import { initDiagrams } from './diagrams.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const AGE = 4.6e9;

// ------------------------------------------------------------ formatting
const nf = new Intl.NumberFormat('ru-RU');
function fmtYear(y) {
  if (y < 0.5) return 'сегодня';
  if (y >= 1e9) return `${(y / 1e9).toLocaleString('ru-RU', { minimumFractionDigits: y >= 2e9 ? 1 : 2, maximumFractionDigits: y >= 2e9 ? 1 : 2 })} млрд`;
  if (y >= 1e6) return `${nf.format(Math.round(y / 1e6))} млн`;
  if (y >= 1e3) return `${nf.format(Math.round(y / 1e3))} тыс`;
  return nf.format(Math.round(y));
}
function fmtSize(m) {
  if (m < 1e-3) return `${nf.format(Math.max(1, Math.round(m * 1e6)))} мкм`;
  if (m < 1e-2) return `${(m * 1e3).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} мм`;
  if (m < 1) return `${nf.format(Math.round(m * 100))} см`;
  return `${(m).toLocaleString('ru-RU', { maximumFractionDigits: m < 10 ? 1 : 0 })} м`;
}

// ------------------------------------------------------------ steps
const steps = $$('.step').map((el) => ({
  el,
  s0: +el.dataset.s0, s1: +el.dataset.s1,
  y0: +el.dataset.y0, y1: +el.dataset.y1,
  morph: el.classList.contains('morph'),
  interlude: el.classList.contains('interlude'),
  ticks: $$('.ticker li', el),
}));
const last = steps[steps.length - 1];

let target = { s: 0, y: 3.5e9 };
const cur = { s: 0, y: 3.5e9 };

function readScroll() {
  const line = innerHeight * 0.55;
  let found = null, f = 0;
  for (const st of steps) {
    const r = st.el.getBoundingClientRect();
    if (r.top <= line && r.bottom > line) { found = st; f = (line - r.top) / r.height; break; }
  }
  if (!found) {
    const r0 = steps[0].el.getBoundingClientRect();
    if (r0.top > line) { found = steps[0]; f = 0; } else { found = last; f = 1; }
  }
  // a morph spacer eases the shape over its middle part so the plant holds still at both ends
  const u = found.morph ? smooth((f - 0.12) / 0.76) : f;
  target.s = lerp(found.s0, found.s1, u);
  target.y = lerp(found.y0, found.y1, found.morph ? u : clamp01((f - 0.05) / 0.9));
  if (found.interlude && found.ticks.length) {
    found.ticks.forEach((li) => {
      const r = li.getBoundingClientRect();
      li.classList.toggle('on', r.top < innerHeight * 0.72 && r.bottom > innerHeight * 0.25);
    });
  }
  // chapter nav
  let active = null;
  for (const c of chapters) { if (c.el.getBoundingClientRect().top < innerHeight * 0.6) active = c; }
  chapters.forEach((c) => c.li.classList.toggle('on', c === active));
}

// ------------------------------------------------------------ chapter nav
const toc = $('#toc ol');
const chapters = $$('[data-label]').map((el) => {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = `#${el.id}`;
  a.textContent = el.dataset.label;
  li.append(a);
  toc.append(li);
  return { el, li };
});

// ------------------------------------------------------------ HUD
const hud = {
  year: $('#hud-year'), ago: $('#hud-ago'), digits: $('#hud-digits'),
  scaleTxt: $('#hud-scale-txt'), fill: $('#deep-fill'), mark: $('#deep-mark'),
};
let lastHud = '';
function drawHud(real) {
  const y = cur.y;
  const key = `${Math.round(y / 1e5)}|${real ? real.toPrecision(2) : ''}`;
  if (key === lastHud) return;
  lastHud = key;
  hud.year.textContent = fmtYear(y);
  hud.ago.textContent = y < 0.5 ? '' : 'лет назад';
  hud.digits.textContent = y < 0.5 ? '0' : nf.format(Math.round(y / 1e5) * 1e5);
  if (real) hud.scaleTxt.textContent = `в кадре ≈ ${fmtSize(real * 1.6)}`;
  const p = clamp01((AGE - y) / AGE);
  hud.fill.style.transform = `scaleY(${p})`;
  hud.mark.style.top = `${p * 100}%`;
}

// ------------------------------------------------------------ 3D
const canvas = $('#stage');
let view = null;
const mobile = matchMedia('(max-width: 900px)');
async function start3D() {
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
    const { View } = await import('./engine/view.js');
    const small = mobile.matches;
    view = new View(canvas, {
      pixelRatio: Math.min(devicePixelRatio || 1, small ? 1.3 : 1.6),
      shadows: !small,
      bloom: !small,
    });
    resize();
  } catch (e) {
    console.warn('3D off:', e);
    document.body.classList.add('nogl');
    $('#nogl').hidden = false;
    view = null;
  }
}
function resize() {
  if (!view) return;
  view.shift = mobile.matches ? 0 : 0.2;
  view.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

const pointer = { x: 0, y: 0 }, pTarget = { x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  pTarget.x = (e.clientX / innerWidth) * 2 - 1;
  pTarget.y = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

// slow machines: drop the glow and resolution after a rough first few seconds
let slowFrames = 0, checked = 0;
function adapt(dt) {
  if (!view || checked > 240) return;
  checked++;
  if (dt > 0.045) slowFrames++;
  if (checked === 240 && slowFrames > 120) {
    view.composer = null;
    view.renderer.setPixelRatio(1);
    view.renderer.shadowMap.enabled = false;
    resize();
  }
}

let tPrev = performance.now(), t = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - tPrev) / 1000);
  tPrev = now;
  if (document.hidden) return;
  t += dt;
  readScroll();
  const k = 1 - Math.exp(-dt * 6);
  cur.s += (target.s - cur.s) * k;
  // years move in log space so billions and millions both feel smooth
  const ly = Math.log(cur.y + 1), lt = Math.log(target.y + 1);
  cur.y = Math.exp(ly + (lt - ly) * k) - 1;
  if (Math.abs(target.y - cur.y) < 1) cur.y = target.y;
  pointer.x += (pTarget.x - pointer.x) * k * 0.5;
  pointer.y += (pTarget.y - pointer.y) * k * 0.5;
  let real = null;
  if (view) {
    view.frame(cur.s, t, dt, pointer);
    real = view.P.real;
    adapt(dt);
  }
  drawHud(real);
}

// ------------------------------------------------------------ boot
initDiagrams();
initCharts();
start3D().then(() => requestAnimationFrame(loop));
