// Shared behaviour for every page of the fungi site: site switch, chapter menu, 3D stage.
import { mountSiteSwitch } from '/shared/sites.js';
import { createStage, hasWebGL } from './stage.js';

document.querySelectorAll('[data-site-switch]').forEach((el) => mountSiteSwitch(el, 'fungi'));

// chapter menu
const btn = document.querySelector('.menu-btn');
const menu = document.getElementById('menu');
function setMenu(open) {
  if (!btn || !menu) return;
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
  btn.textContent = open ? 'Закрыть' : 'Главы';
  document.body.classList.toggle('menu-open', open);
  if (open) {
    const cur = menu.querySelector('.cur') || menu.querySelector('a');
    if (cur) cur.focus({ preventScroll: true });
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'center' });
  }
}
if (btn && menu) {
  btn.addEventListener('click', () => setMenu(menu.hidden));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); btn.focus(); } });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
}

// 3D stage
const box = document.querySelector('[data-model]');
if (box) {
  const canvas = box.querySelector('canvas');
  const img = box.querySelector('.fallback');
  const regrow = box.querySelector('.regrow');
  const fail = () => {
    if (canvas) canvas.remove();
    if (img) img.hidden = false;
    if (regrow) regrow.hidden = true;
    box.querySelectorAll('.hint').forEach((h) => { h.textContent = 'Объёмная модель не открылась на этом устройстве, поэтому здесь её снимок.'; });
  };
  if (!canvas || !hasWebGL()) fail();
  else {
    import('./models.js').then(({ MODELS }) => {
      const make = MODELS[box.dataset.model];
      const st = make && createStage(canvas, { keep: false });
      if (!st) { fail(); return; }
      st.set(make());
      st.start();
      if (regrow) regrow.addEventListener('click', () => st.restart());
    }).catch((e) => { console.error(e); fail(); });
  }
}
