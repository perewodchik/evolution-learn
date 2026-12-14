import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { initCharts } from './charts.js';

const SCENES = {
  planet: () => import('./scenes/planet.js'),
  stromatolites: () => import('./scenes/stromatolites.js'),
  cells: () => import('./scenes/cells.js'),
  moss: () => import('./scenes/moss.js'),
  rhynie: () => import('./scenes/rhynie.js'),
  forest: () => import('./scenes/forest.js'),
  gymnosperms: () => import('./scenes/gymnosperms.js'),
  flower: () => import('./scenes/flower.js'),
  today: () => import('./scenes/today.js'),
};
const ORDER = ['planet', 'stromatolites', 'cells', 'moss', 'rhynie', 'forest', 'gymnosperms', 'flower', 'today'];

const canvas = document.getElementById('stage');
const veil = document.getElementById('veil');
const chapters = [...document.querySelectorAll('.chapter')];
const badgeTime = document.querySelector('#era-badge .era-time');
const badgeName = document.querySelector('#era-badge .era-name');

// ---------- side rail ----------
const railList = document.querySelector('#rail ol');
const railLinks = [];
chapters.forEach((ch, i) => {
  if (!ch.id) ch.id = `ch-${i}`;
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = `#${ch.id}`;
  a.innerHTML = `<span class="lbl">${ch.dataset.label || ''}</span><span class="pip"></span>`;
  li.appendChild(a);
  railList.appendChild(li);
  railLinks.push(a);
});

// ---------- charts are independent of WebGL ----------
try { initCharts(); } catch (e) { console.error(e); }

// ---------- reveal panels ----------
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) en.target.classList.add('visible'); });
}, { threshold: 0.12 });
chapters.forEach((c) => revealObs.observe(c));

// ---------- WebGL ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  console.warn('WebGL unavailable', e);
}

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });
window.addEventListener('deviceorientation', (e) => {
  if (e.gamma == null) return;
  pointer.tx = THREE.MathUtils.clamp(e.gamma / 35, -1, 1);
  pointer.ty = THREE.MathUtils.clamp((e.beta - 45) / 35, -1, 1);
}, { passive: true });

function setBadge(ch) {
  badgeTime.textContent = ch.dataset.time || '';
  badgeName.textContent = ch.dataset.era || '';
}

if (!renderer) {
  document.getElementById('nogl').hidden = false;
  canvas.style.display = 'none';
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) setBadge(en.target); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  chapters.forEach((c) => obs.observe(c));
} else {
  const mobile = window.matchMedia('(max-width: 760px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 0.6);
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const cache = new Map();
  let current = null;
  let currentName = null;
  let wanted = 'planet';
  let switching = false;
  const clock = new THREE.Clock();

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    if (current) { current.camera.aspect = w / h; current.camera.updateProjectionMatrix(); }
  }
  window.addEventListener('resize', resize);

  async function load(name) {
    if (cache.has(name)) return cache.get(name);
    const p = SCENES[name]().then((mod) => mod.create());
    cache.set(name, p);
    return p;
  }

  async function activate(name) {
    wanted = name;
    if (switching || name === currentName) return;
    switching = true;
    try {
      const next = await load(name);
      if (current) {
        veil.classList.add('on');
        await new Promise((r) => setTimeout(r, 420));
      }
      current = next;
      currentName = name;
      renderPass.scene = next.scene;
      renderPass.camera = next.camera;
      const b = next.bloom || {};
      bloom.strength = b.strength ?? 0.6;
      bloom.radius = b.radius ?? 0.5;
      bloom.threshold = b.threshold ?? 0.6;
      renderer.toneMappingExposure = next.exposure ?? 1.0;
      if (next.onEnter) next.onEnter(clock.elapsedTime);
      resize();
      // render one frame before lifting the veil so shaders compile behind it
      next.update(clock.elapsedTime, 0.016, pointer);
      composer.render();
      requestAnimationFrame(() => veil.classList.remove('on'));
    } catch (e) {
      console.error('scene failed', name, e);
      veil.classList.remove('on');
    } finally {
      switching = false;
    }
    if (wanted !== currentName) activate(wanted);
    // warm the next scene in the background
    const i = ORDER.indexOf(currentName);
    if (i >= 0 && ORDER[i + 1]) setTimeout(() => load(ORDER[i + 1]).catch(() => {}), 600);
  }

  const sceneObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const ch = en.target;
      setBadge(ch);
      railLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${ch.id}`));
      if (ch.dataset.scene) activate(ch.dataset.scene);
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  chapters.forEach((c) => sceneObs.observe(c));

  let visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });

  resize();
  activate('planet');

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible || !current) return;
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    current.update(clock.elapsedTime, dt, pointer);
    composer.render(dt);
  });
}
