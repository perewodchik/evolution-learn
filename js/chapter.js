// A chapter page: the 3D model plays the change from the previous chapter's form to this one.
import { initNav } from './nav.js';
import { initDiagrams } from './diagrams.js';
import { initSliders } from './slider.js';
import { fmtYear, fmtSize } from './format.js';

initNav();
initDiagrams();
initSliders();

const $ = (q) => document.querySelector(q);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const AGE = 4.6e9;
const DUR = 5.5;   // seconds for one change
const DELAY = 0.6; // pause before it starts

const box = $('#stagebox');
const canvas = $('#stage');
const S0 = +box.dataset.s0, S1 = +box.dataset.s1;
const Y0 = +box.dataset.y0, Y1 = +box.dataset.y1;
const hasMorph = S0 !== S1;
const scrub = $('#scrub'), replay = $('#replay');
const mobile = matchMedia('(max-width: 900px), (pointer: coarse)').matches;

// ------------------------------------------------------------ morph timeline
let u = hasMorph ? 0 : 1; // raw progress 0..1
let playing = false, playT = 0, started = false;
function play() { u = 0; playT = -DELAY; playing = true; started = true; }
if (scrub) {
  scrub.addEventListener('input', () => { playing = false; started = true; u = scrub.value / 1000; });
}
if (replay) replay.addEventListener('click', play);

// ------------------------------------------------------------ interlude tickers move the year counter
let tickY = null;
const ticks = [...document.querySelectorAll('.ticker li')];
if (ticks.length) {
  const active = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      e.target.classList.toggle('on', e.isIntersecting);
      if (e.isIntersecting) active.add(e.target); else active.delete(e.target);
    }
    const last = ticks.filter((li) => active.has(li)).pop();
    tickY = last && last.dataset.y ? +last.dataset.y : null;
  }, { rootMargin: '-30% 0px -40% 0px' });
  ticks.forEach((li) => io.observe(li));
}

// ------------------------------------------------------------ HUD
const hud = { year: $('#hud-year'), ago: $('#hud-ago'), scale: $('#hud-scale-txt'), fill: $('#deep-fill'), mark: $('#deep-mark'), deep: $('.deep') };
let deepW = hud.deep.clientWidth;
let lastYear = '', lastScale = '', lastP = -1;
function drawHud(y, real) {
  const ty = fmtYear(y);
  if (ty !== lastYear) { hud.year.textContent = ty; hud.ago.textContent = y < 0.5 ? '' : 'лет назад'; lastYear = ty; }
  if (real) {
    const ts = `в кадре около ${fmtSize(real * 1.6)}`;
    if (ts !== lastScale) { hud.scale.textContent = ts; lastScale = ts; }
  }
  const p = clamp01((AGE - y) / AGE);
  if (Math.abs(p - lastP) > 1e-4) {
    hud.fill.style.transform = `scaleX(${p})`;
    hud.mark.style.transform = `translateX(${p * deepW}px)`;
    lastP = p;
  }
}

// ------------------------------------------------------------ 3D
let view = null;
async function start3D() {
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
    const { View } = await import('./engine/view.js');
    view = new View(canvas, {
      pixelRatio: Math.min(devicePixelRatio || 1, mobile ? 1.75 : 1.5),
      shadows: !mobile,
      bloom: !mobile,
    });
    view.shiftY = mobile ? 0.06 : 0.05;
    sizeView(true);
  } catch (e) {
    console.warn('3D off:', e);
    document.body.classList.add('nogl');
    box.querySelector('.nogl').hidden = false;
    view = null;
    // nothing to animate: show where the chapter ends and drop the playback controls
    u = 1; started = true;
    const ctl = box.querySelector('.stage-ctl');
    if (ctl) ctl.hidden = true;
  }
}
let vw = 0, vh = 0;
function sizeView(force) {
  const r = box.getBoundingClientRect();
  const w = Math.round(r.width), h = Math.round(r.height);
  deepW = hud.deep.clientWidth;
  lastP = -1;
  if (!view || (!force && w === vw && h === vh) || !w || !h) return;
  vw = w; vh = h;
  view.resize(w, h);
  // keep the plant clear of the caption strip at the bottom and the counter in the corner
  const foot = box.querySelector('.stage-foot'), hb = box.querySelector('.hud');
  const fh = foot ? foot.getBoundingClientRect().height : 0;
  const hr = hb ? hb.getBoundingClientRect() : null;
  view.safe = {
    top: 0.03, side: 0.03,
    bottom: Math.min(0.4, (fh + 8) / h),
    hudW: hr ? (hr.width + 12) / w : 0, hudH: hr ? (hr.bottom - r.top + 6) / h : 0,
  };
}
new ResizeObserver(() => sizeView(false)).observe(box);

// only draw while the stage is on screen
let onScreen = true;
new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; }).observe(box);

// mouse parallax over the stage; touch only scrolls
const pTarget = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
box.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const r = box.getBoundingClientRect();
  pTarget.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pTarget.y = ((e.clientY - r.top) / r.height) * 2 - 1;
});
box.addEventListener('pointerleave', () => { pTarget.x = 0; pTarget.y = 0; });

// step quality down if frames are slow; checked over a window, a few times at most
const quality = { frames: [], steps: 0 };
function adapt(dt) {
  if (!view || quality.steps >= 3) return;
  quality.frames.push(dt);
  if (quality.frames.length < 90) return;
  const sorted = quality.frames.slice().sort((a, b) => a - b);
  quality.frames.length = 0;
  const median = sorted[45];
  if (median < 0.026) { quality.steps = 3; return; } // ~40 fps or better: keep
  quality.steps++;
  if (view.composer) { view.composer = null; view.bloomPass = null; }
  view.renderer.shadowMap.enabled = false;
  const pr = Math.max(1, view.renderer.getPixelRatio() * 0.75);
  view.renderer.setPixelRatio(pr);
  sizeView(true);
}

// ------------------------------------------------------------ loop
const cur = { s: hasMorph ? S0 : S1, y: hasMorph ? Y0 : Y1 };
let tPrev = performance.now(), t = 0, warm = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - tPrev) / 1000);
  tPrev = now;
  if (document.hidden) return;
  t += dt;

  if (hasMorph && !started && onScreen) play();
  if (playing) {
    playT += dt;
    u = clamp01(playT / DUR);
    if (u >= 1) playing = false;
  }
  if (scrub && (playing || !started)) scrub.value = Math.round(u * 1000);

  const e = ease(u);
  const sT = S0 + (S1 - S0) * e;
  const ly0 = Math.log(Y0 + 1), ly1 = Math.log(Y1 + 1);
  const yMorph = Math.exp(ly0 + (ly1 - ly0) * e) - 1;
  const yT = tickY != null ? tickY : yMorph;

  // the timeline is already eased; a light follow only removes steps from dragging the slider
  const k = 1 - Math.exp(-dt * (playing ? 30 : 12));
  cur.s += (sT - cur.s) * k;
  const lc = Math.log(cur.y + 1), lt = Math.log(yT + 1);
  cur.y = Math.exp(lc + (lt - lc) * (1 - Math.exp(-dt * 7))) - 1;
  if (Math.abs(yT - cur.y) < 1) cur.y = yT;
  pointer.x += (pTarget.x - pointer.x) * (1 - Math.exp(-dt * 3));
  pointer.y += (pTarget.y - pointer.y) * (1 - Math.exp(-dt * 3));

  let real = null;
  if (view && onScreen) {
    view.frame(cur.s, t, dt, pointer);
    real = view.P.real * view.zoom;
    if (++warm > 30) adapt(dt);
  } else if (view && view.P) real = view.P.real * view.zoom;
  drawHud(cur.y, real);
}

start3D().then(() => {
  // first frame drawn before the morph starts, so the page never shows an empty box
  requestAnimationFrame((n) => { tPrev = n; loop(n); });
});
