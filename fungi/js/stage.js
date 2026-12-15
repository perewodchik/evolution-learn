// One 3D stage: renderer, camera that orbits a model, drag to turn, pause when off screen.
import * as THREE from 'three';

export function createStage(canvas, opts = {}) {
  const dpr = Math.min(devicePixelRatio || 1, opts.maxDpr || 2);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep });
  } catch (e) { return null; }
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const bg = new THREE.Color(opts.bg || '#1f1610');
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, 30, 90);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 400);

  const hemi = new THREE.HemisphereLight('#f3e6d2', '#2a1c12', 1.1);
  const key = new THREE.DirectionalLight('#ffe7c4', 2.3);
  key.position.set(-6, 10, 7);
  const rim = new THREE.DirectionalLight('#9fb7ff', 0.9);
  rim.position.set(7, 3, -8);
  scene.add(hemi, key, rim);

  const rig = { target: new THREE.Vector3(0, 1, 0), dist: 10, elev: 0.25, az: 0.6, spin: 0.06, fov: 36 };
  let model = null, t0 = 0, clock = 0, running = false, visible = true, raf = 0, last = 0;
  let drag = null, userAz = 0, userEl = 0, idleT = 0;

  function frame() {
    if (!model) return;
    const f = model.frame || {};
    rig.target.set(...(f.target || [0, 1, 0]));
    rig.dist = f.dist || 10;
    rig.elev = f.elev ?? 0.25;
    rig.az = f.az ?? 0.6;
    rig.spin = f.spin ?? 0.06;
    camera.fov = f.fov || 36;
    if (f.fog) { scene.fog.near = f.fog[0]; scene.fog.far = f.fog[1]; }
  }

  function place() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const aspect = w / h;
    camera.aspect = aspect;
    // narrow screens: step back so the model's width still fits
    const k = aspect < 1 ? Math.min(1.9, 1 / aspect ** 0.8) : (aspect > 1.7 ? 1.12 : 1);
    const az = rig.az + userAz + clock * rig.spin;
    const el = Math.max(-0.35, Math.min(1.2, rig.elev + userEl));
    const d = rig.dist * k;
    camera.position.set(
      rig.target.x + Math.sin(az) * Math.cos(el) * d,
      rig.target.y + Math.sin(el) * d,
      rig.target.z + Math.cos(az) * Math.cos(el) * d,
    );
    camera.lookAt(rig.target);
    camera.updateProjectionMatrix();
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tick(now) {
    raf = 0;
    if (!running || !visible) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += dt;
    if (!drag) idleT += dt;
    // ease the user's turn back after a while
    if (!drag && idleT > 4) { userEl *= 0.98; }
    const t = (now - t0) / 1000;
    if (model) model.update(reduce ? 999 : t, dt, clock);
    place();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  }
  function start() { running = true; if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && running && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    if (visible && running && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  });

  // drag to turn
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, az: userAz, el: userEl, id: e.pointerId };
    idleT = 0;
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    userAz = drag.az - (e.clientX - drag.x) * 0.008;
    userEl = drag.el + (e.clientY - drag.y) * 0.004;
  });
  const up = () => { drag = null; };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  return {
    THREE, scene, camera, renderer,
    set(m) {
      if (model && model.group) scene.remove(model.group);
      model = m;
      if (m.bg) { bg.set(m.bg); scene.background = bg; scene.fog.color = bg; }
      scene.add(m.group);
      frame();
      t0 = performance.now();
      place();
    },
    restart() { t0 = performance.now(); if (model && model.reset) model.reset(); },
    start, stop,
    renderAt(t) { if (model) model.update(t, 0.016, t); clock = t; place(); renderer.render(scene, camera); },
  };
}

export function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) { return false; }
}
