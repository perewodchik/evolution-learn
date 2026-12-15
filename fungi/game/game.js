// "Стань грибницей": the 3D view and controls around sim.js.
import * as THREE from 'three';
import { EffectComposer } from '/vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '/vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '/vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '/vendor/addons/postprocessing/OutputPass.js';
import { makeWorld, step, tap, fruitStatus, startFruit, offerMutations, TRAITS, rng } from './sim.js';

const $ = (s) => document.querySelector(s);
const SAVE = 'fungi-game-v1';
const DT = 0.05;
const W = 120, H = 80;

// ------------------------------------------------------------ save
function load() {
  try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.gen >= 1 && Array.isArray(s.traits)) return s; } catch (e) { /* fresh start */ }
  return { gen: 1, traits: [], best: 0 };
}
let save = load();
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* private mode */ } };

// ------------------------------------------------------------ renderer
const canvas = $('#scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('#nogl').hidden = false;
  document.body.classList.add('no-gl');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0907');
scene.fog = new THREE.Fog('#0d0907', 90, 220);
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
scene.add(new THREE.HemisphereLight('#f3e6d2', '#2a1c12', 1.15));
const sun = new THREE.DirectionalLight('#ffe7c4', 1.6);
sun.position.set(-30, 60, 25);
scene.add(sun);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.7);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ------------------------------------------------------------ shared assets
let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

function groundTexture(seed) {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = 1536; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#2b1e15';
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 260; i++) {
    const x = r() * c.width, y = r() * c.height, rad = r.range(30, 140);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.5;
    gr.addColorStop(0, dark ? 'rgba(10,6,4,0.35)' : 'rgba(80,58,40,0.22)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const cols = ['#3b2a1e', '#4a3627', '#1c130d', '#5a4634', '#2f2a22', '#6b5a48'];
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = cols[r() * cols.length | 0];
    g.globalAlpha = r.range(0.3, 0.9);
    const s = r.range(1, 4.5);
    g.beginPath();
    g.ellipse(r() * c.width, r() * c.height, s, s * r.range(0.5, 1), r() * 3, 0, 6.3);
    g.fill();
  }
  g.globalAlpha = 0.25;
  g.strokeStyle = '#6b5440';
  g.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) {
    let x = r() * c.width, y = r() * c.height, a = r() * 6.3;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { a += r.range(-0.5, 0.5); x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const leafShape = new THREE.Shape();
leafShape.moveTo(0, -1);
leafShape.bezierCurveTo(0.75, -0.55, 0.62, 0.5, 0, 1);
leafShape.bezierCurveTo(-0.62, 0.5, -0.75, -0.55, 0, -1);
const leafGeo = new THREE.ShapeGeometry(leafShape, 6).rotateX(-Math.PI / 2);
const LEAF_COLS = ['#8a4a22', '#a45a24', '#6f3b1c', '#b07a2c', '#5d3a1f', '#93602a', '#7b2f1a'];
const segGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const tipGeo = new THREE.SphereGeometry(0.3, 10, 8);

// ------------------------------------------------------------ level view
let world = null, view = null;

function buildView(w) {
  if (view) { view.group.traverse((o) => { if (o.geometry && ![leafGeo, segGeo, tipGeo].includes(o.geometry)) o.geometry.dispose(); if (o.material) { const m = o.material; (Array.isArray(m) ? m : [m]).forEach((x) => { if (x.map && x.map !== dotTex) x.map.dispose(); x.dispose(); }); } }); scene.remove(view.group); }
  const group = new THREE.Group();
  scene.add(group);
  const v = { group, patches: new Map(), tails: [], labels: [] };

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w.W + 2, w.H + 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTexture(w.seed), roughness: 1 }));
  group.add(ground);
  // a soft dark rim beyond the playing field
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(w.W + 160, w.H + 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#120c08' }));
  rim.position.y = -0.05;
  group.add(rim);

  // tree: trunk, surface roots and the root zone ring
  const t = w.tree;
  const tree = new THREE.Group();
  tree.position.set(t.x, 0, t.z);
  const bark = new THREE.MeshStandardMaterial({ color: '#4a3423', roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.4, 7, 22), bark);
  trunk.position.y = 3.5;
  const top = new THREE.Mesh(new THREE.CircleGeometry(1.7, 22).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a5a3c', roughness: 1 }));
  top.position.y = 7.01;
  tree.add(trunk, top);
  const rr = rng(w.seed + 7);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rr() * 0.4;
    const pts = [];
    let x = 0, z = 0, h = a;
    for (let k = 0; k <= 6; k++) { pts.push(new THREE.Vector3(x, 0.15 + (6 - k) * 0.08, z)); h += rr.range(-0.35, 0.35); x += Math.cos(h) * t.rootR / 6.5; z += Math.sin(h) * t.rootR / 6.5; }
    const root = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.32, 6), bark);
    tree.add(root);
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: '#9fd18b', transparent: true, opacity: 0.18, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(t.rootR - 0.25, t.rootR + 0.25, 64).rotateX(-Math.PI / 2), ringMat);
  ring.position.y = 0.06;
  tree.add(ring);
  group.add(tree);
  v.ringMat = ringMat;

  // hyphae as flat glowing strips, tips as orange beads
  const segs = new THREE.InstancedMesh(segGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 14000);
  segs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  segs.setColorAt(0, new THREE.Color());
  segs.count = 0;
  segs.frustumCulled = false;
  group.add(segs);
  const tips = new THREE.InstancedMesh(tipGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.95, 0.5) }), 40);
  tips.count = 0;
  tips.frustumCulled = false;
  group.add(tips);
  v.segs = segs; v.tips = tips;

  // food running along the network
  const NP = 260;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.9, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  group.add(pts);
  v.flow = { pts, list: Array.from({ length: NP }, () => ({ node: -1, kind: 'leaf', x: 0, z: 0 })) };

  // tap marker
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.7), transparent: true, opacity: 0, depthWrite: false }));
  mark.position.y = 0.1;
  group.add(mark);
  v.mark = { mesh: mark, t: 9 };

  v.labels.push(label('Дерево', t.x, 7.5, t.z, 'tree'));
  view = v;
  syncPatches(w);
}

function label(text, x, y, z, id) {
  const el = document.createElement('span');
  el.className = 'label';
  el.textContent = text;
  $('#labels').appendChild(el);
  return { el, pos: new THREE.Vector3(x, y, z), id };
}
function clearLabels() { $('#labels').innerHTML = ''; }

function makeLeafPile(p) {
  const r = rng(p.seed);
  const g = new THREE.Group();
  const n = Math.round(p.r * 3.4);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: LEAF_COLS[r() * LEAF_COLS.length | 0], roughness: 0.85, side: THREE.DoubleSide }));
    const a = r() * 6.28, d = Math.sqrt(r()) * p.r * 0.85;
    m.position.set(Math.cos(a) * d, 0.04 + i * 0.012, Math.sin(a) * d);
    m.rotation.y = r() * 6.28;
    const s = r.range(0.9, 1.7);
    m.scale.set(s * 0.8, 1, s);
    g.add(m);
  }
  return g;
}

function makeBug(p) {
  const g = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 0.35, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), shell);
  body.scale.set(p.r * 0.75, p.r * 0.45, p.r * 0.5);
  body.position.y = p.r * 0.3;
  const head = new THREE.Mesh(new THREE.SphereGeometry(p.r * 0.28, 12, 8), shell);
  head.position.set(p.r * 0.85, p.r * 0.25, 0);
  g.add(body, head);
  const legMat = new THREE.MeshStandardMaterial({ color: '#1a140f', roughness: 0.6 });
  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, p.r * 0.9, 5);
  for (let i = 0; i < 6; i++) {
    const leg = new THREE.Mesh(legGeo, legMat);
    const side = i < 3 ? 1 : -1, k = (i % 3) - 1;
    leg.position.set(k * p.r * 0.45, p.r * 0.75, side * p.r * 0.3);
    leg.rotation.set(side * 0.6, 0, k * 0.4);
    g.add(leg);
  }
  g.rotation.y = rng(p.seed)() * 6.28;
  return g;
}

function syncPatches(w) {
  for (const p of w.patches) {
    let o = view.patches.get(p);
    if (!o) {
      const mesh = p.kind === 'leaf' ? makeLeafPile(p) : makeBug(p);
      mesh.position.set(p.x, 0, p.z);
      view.group.add(mesh);
      o = { mesh, shown: -1, born: p.born };
      view.patches.set(p, o);
    }
  }
}

function makeTail() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#b8b0c9', roughness: 0.55, emissive: '#2a2433' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
  body.scale.set(0.75, 0.32, 0.3);
  body.position.y = 0.35;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mat);
  head.position.set(0.75, 0.38, 0);
  g.add(body, head);
  const antGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.9, 4);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(antGeo, mat);
    a.position.set(1.15, 0.55, s * 0.2);
    a.rotation.set(s * 0.5, 0, -1.1);
    g.add(a);
  }
  g.scale.setScalar(1.25);
  return { g, mat };
}

// ------------------------------------------------------------ camera
const cam = { center: new THREE.Vector3(), dist: 100, portrait: false, focus: null, k: 0 };
function fitCamera() {
  const vw = innerWidth, vh = innerHeight;
  renderer.setSize(vw, vh, false);
  composer.setSize(vw, vh);
  camera.aspect = vw / vh;
  cam.portrait = vw < vh;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const across = cam.portrait ? H : W, along = cam.portrait ? W : H;
  cam.dist = Math.max((along / 2) * 1.42 / tan, (across / 2) * 1.06 / (tan * camera.aspect));
  camera.updateProjectionMatrix();
}
function placeCamera(dt) {
  const c = cam.center;
  const target = cam.focus ? cam.focus : new THREE.Vector3(0, 0, 0);
  cam.k = Math.min(1, cam.k + dt * (cam.focus ? 0.35 : 2));
  c.lerp(target, cam.focus ? cam.k * 0.08 : 1);
  const d = cam.focus ? THREE.MathUtils.lerp(cam.dist, 34, cam.k) : cam.dist;
  // Fog follows the camera distance: the field stays clear, only the far rim fades out.
  scene.fog.near = d * 1.25;
  scene.fog.far = d * 2.6;
  const tilt = cam.focus ? THREE.MathUtils.lerp(0.3, 0.75, cam.k) : 0.3;
  if (cam.portrait) { camera.up.set(1, 0, 0); camera.position.set(c.x - d * tilt, d, c.z); }
  else { camera.up.set(0, 1, 0); camera.position.set(c.x, d, c.z + d * tilt); }
  camera.lookAt(c.x, 0, c.z);
}

// ------------------------------------------------------------ drawing the world each frame
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
let fruitView = null;

function draw(w, dt, now) {
  // hyphae
  const segs = view.segs;
  let n = 0;
  const nodes = w.nodes;
  for (let i = 1; i < nodes.length && n < 14000; i++) {
    const nd = nodes[i];
    if (!nd.alive || nd.p < 0) continue;
    const pa = nodes[nd.p];
    const dx = nd.x - pa.x, dz = nd.z - pa.z;
    const len = Math.hypot(dx, dz);
    const f = Math.min(1, Math.sqrt(Math.max(0, nd.flow)) / 1.6);
    const fresh = Math.max(0, 1 - (w.time - nd.born) / 1.2);
    tmpP.set((nd.x + pa.x) / 2, 0.08 + f * 0.04, (nd.z + pa.z) / 2);
    tmpQ.setFromAxisAngle(up, -Math.atan2(dz, dx));
    tmpS.set(len + 0.12, 1, 0.13 + f * 0.5);
    tmpM.compose(tmpP, tmpQ, tmpS);
    segs.setMatrixAt(n, tmpM);
    const b = 0.5 + f * 1.25 + fresh * 0.9;
    tmpC.setRGB(0.95 * b, 0.84 * b, 0.68 * b);
    segs.setColorAt(n, tmpC);
    n++;
  }
  segs.count = n;
  segs.instanceMatrix.needsUpdate = true;
  if (segs.instanceColor) segs.instanceColor.needsUpdate = true;

  const tips = view.tips;
  let k = 0;
  const pulse = 1 + Math.sin(now * 6) * 0.15;
  for (const t of w.tips) {
    if (k >= 40) break;
    const nd = nodes[t.node];
    tmpP.set(nd.x, 0.2, nd.z);
    tmpS.setScalar(w.resting ? 0.7 : pulse);
    tmpM.compose(tmpP, tmpQ.identity(), tmpS);
    tips.setMatrixAt(k++, tmpM);
  }
  tips.count = k;
  tips.instanceMatrix.needsUpdate = true;

  // food particles move from where food is taken toward the spore
  const fl = view.flow, pos = fl.pts.geometry.attributes.position, col = fl.pts.geometry.attributes.color;
  const src = w.absorbing;
  for (let i = 0; i < fl.list.length; i++) {
    const p = fl.list[i];
    let nd = p.node >= 0 ? nodes[p.node] : null;
    if (!nd || !nd.alive) {
      if (src.length && Math.random() < 0.08) {
        const s = src[Math.random() * src.length | 0];
        p.node = s.id; p.kind = s.kind; nd = nodes[s.id]; p.x = nd.x; p.z = nd.z;
      } else { p.node = -1; pos.setXYZ(i, 0, -50, 0); continue; }
    }
    let move = dt * 11;
    while (move > 0 && p.node >= 0) {
      const tgt = nodes[p.node].p >= 0 ? nodes[nodes[p.node].p] : null;
      if (!tgt || !tgt.alive) { p.node = -1; break; }
      const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
      if (d <= move) { p.x = tgt.x; p.z = tgt.z; move -= d; p.node = nodes[p.node].p; }
      else { p.x += dx / d * move; p.z += dz / d * move; move = 0; }
    }
    pos.setXYZ(i, p.x, 0.35, p.z);
    if (p.kind === 'bug') col.setXYZ(i, 0.45, 1.25, 1.5); else col.setXYZ(i, 1.7, 1.15, 0.4);
  }
  pos.needsUpdate = true; col.needsUpdate = true;

  // leaves shrink as they are eaten, new ones fall from above
  syncPatches(w);
  for (const [p, o] of view.patches) {
    const frac = p.max > 0 ? p.amt / p.max : 0;
    const age = w.time - o.born;
    const fall = o.born > 0.01 ? Math.max(0, 1 - age / 1.2) : 0;
    o.mesh.position.y = fall * fall * 14;
    if (p.kind === 'leaf') {
      const show = Math.ceil(o.mesh.children.length * Math.min(1, frac * 1.15));
      if (show !== o.shown) { o.mesh.children.forEach((c, i) => { c.visible = i < show; }); o.shown = show; }
      if (fall > 0) o.mesh.rotation.y = fall * 3;
    } else {
      const s = p.amt > 0.3 ? 0.35 + 0.65 * frac : 0;
      o.mesh.scale.setScalar(s);
      o.mesh.visible = s > 0;
    }
    if (p.amt <= 0 && o.shown === 0) o.mesh.visible = false;
  }

  // springtails
  while (view.tails.length < w.tails.length) { const t = makeTail(); view.group.add(t.g); view.tails.push(t); }
  w.tails.forEach((t, i) => {
    const v = view.tails[i];
    v.g.position.set(t.x, Math.abs(Math.sin(now * (t.scared > 0 ? 16 : 7) + i)) * (t.scared > 0 ? 0.9 : 0.25), t.z);
    v.g.rotation.y = -t.h;
    v.mat.emissive.set(t.scared > 0 ? '#5a2a1a' : '#2a2433');
  });

  // tree ring lights up once roots and hyphae meet
  view.ringMat.opacity = w.tree.connected ? 0.5 + Math.sin(now * 3) * 0.12 : 0.18;
  view.ringMat.color.set(w.tree.connected ? '#c9f2a8' : '#9fd18b');

  const m = view.mark;
  m.t += dt;
  m.mesh.material.opacity = Math.max(0, 0.9 - m.t * 1.5);
  m.mesh.scale.setScalar(1 + m.t * 3);

  if (w.fruit) drawFruit(w, dt);

  for (const l of view.labels) {
    tmpP.copy(l.pos).project(camera);
    l.el.style.left = ((tmpP.x + 1) / 2 * innerWidth) + 'px';
    l.el.style.top = ((1 - tmpP.y) / 2 * innerHeight) + 'px';
    if (l.id === 'tree') { l.el.classList.toggle('on', w.tree.connected); l.el.textContent = w.tree.connected ? 'Дерево: микориза' : 'Дерево'; }
  }
}

function makeMushroom(f) {
  const g = new THREE.Group();
  g.position.set(f.x, 0, f.z);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#efe4cf', roughness: 0.7 });
  const prof = [];
  for (let i = 0; i <= 10; i++) { const y = i / 10; prof.push(new THREE.Vector2(0.55 - 0.18 * y + 0.12 * Math.pow(1 - y, 4), y)); }
  const stem = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), stemMat);
  const capMat = new THREE.MeshStandardMaterial({ color: '#ff6a45', roughness: 0.45, emissive: '#5a1406' });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  const gills = new THREE.Mesh(new THREE.CircleGeometry(0.98, 36).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9d6b6', roughness: 0.9 }));
  const spotMat = new THREE.MeshStandardMaterial({ color: '#f6efe2', roughness: 0.8 });
  const capGroup = new THREE.Group();
  capGroup.add(cap, gills);
  const r = rng(7);
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, el = r.range(0.25, 1.3);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), spotMat);
    s.position.set(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    s.scale.set(1, 0.45, 1);
    capGroup.add(s);
  }
  g.add(stem, capGroup);
  const NS = 900;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
  const spores = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.35, map: dot(), color: new THREE.Color(1.5, 1.3, 1.0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  spores.frustumCulled = false;
  view.group.add(g, spores);
  const sp = Array.from({ length: NS }, () => ({ t: -Math.random() * 4, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  return { g, stem, capGroup, spores, sp, h: f.height };
}

function drawFruit(w, dt) {
  const f = w.fruit;
  if (!fruitView) fruitView = makeMushroom(f);
  const v = fruitView, t = f.t;
  const e = (a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  const grow = e(0, 3.5), open = e(1.5, 4);
  const hgt = 0.1 + v.h * grow;
  v.stem.scale.set(0.6 + 0.6 * grow, hgt, 0.6 + 0.6 * grow);
  const capR = (0.6 + 1.9 * open) * (0.6 + 0.4 * grow);
  v.capGroup.position.y = hgt;
  v.capGroup.scale.set(capR, capR * (1.1 - 0.55 * open), capR);
  const pos = v.spores.geometry.attributes.position;
  v.spores.material.opacity = t > 4 ? Math.min(1, (t - 4) * 1.5) : 0;
  if (t > 4) {
    v.sp.forEach((s, i) => {
      s.t += dt;
      if (s.t > 0 && s.t - dt <= 0 || s.t > 5) {
        const a = Math.random() * 6.28, rr = Math.random() * capR * 0.9;
        s.x = f.x + Math.cos(a) * rr; s.y = hgt - 0.1; s.z = f.z + Math.sin(a) * rr;
        s.vx = 1.5 + Math.random() * 3; s.vy = -0.3 + Math.random() * 0.4; s.vz = (Math.random() - 0.5) * 1.5;
        if (s.t > 5) s.t = 0;
      }
      if (s.t < 0) { pos.setXYZ(i, 0, -50, 0); return; }
      s.vy += dt * 0.9;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      pos.setXYZ(i, s.x, s.y, s.z);
    });
    pos.needsUpdate = true;
  }
}

// ------------------------------------------------------------ HUD
const ui = {
  sugar: $('#sSugar'), n: $('#sN'), net: $('#sNet'), time: $('#sTime'),
  fruit: $('#fruitBtn'), need: [...document.querySelectorAll('.need i')],
  rest: $('#restBtn'), trade: $('#trade'), rate: $('#rate'), tradeInfo: $('#tradeInfo'),
};
const RATES = [0, 0.5, 1, 2, 3];
let rateIdx = 2;
const fmt = (x) => Math.floor(x).toString();
function hud(w) {
  ui.sugar.textContent = fmt(w.sugar);
  ui.n.textContent = fmt(w.n);
  ui.net.textContent = fmt(w.alive);
  const s = Math.max(0, Math.ceil(w.season));
  ui.time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  ui.time.parentElement.classList.toggle('warn', s < 60);
  ui.sugar.parentElement.classList.toggle('low', w.sugar < 3);
  const st = fruitStatus(w);
  ui.fruit.disabled = !st.ok;
  const parts = { net: ['сеть', st.net, st.need.net], sugar: ['сахар', st.sugar, st.need.sugar], n: ['азот', st.n, st.need.n] };
  for (const el of ui.need) {
    const [name, have, need] = parts[el.dataset.k];
    el.textContent = `${name} ${fmt(Math.min(have, need))}/${need}`;
    el.classList.toggle('ok', have >= need);
  }
  ui.trade.hidden = !w.tree.connected || w.state !== 'play';
  ui.rate.textContent = String(RATES[rateIdx]).replace('.', ',');
  if (w.tree.connected) {
    const bad = w.sanctioned;
    ui.tradeInfo.textContent = bad ? 'дерево скупится' : `+${w.treeFlow.toFixed(1).replace('.', ',')} сахара/с`;
    ui.tradeInfo.classList.toggle('bad', bad);
  }
}

// ------------------------------------------------------------ toasts: what happens and where it is in the chapters
const NOTES = {
  start: ['Спора проросла. Нить растёт только кончиком, а за ним остаётся трубка, по которой течёт пища.', 'hypha.html', 'Глава 3'],
  food: ['Гриб ест снаружи: кончики выделяют ферменты, а нить всасывает готовый раствор.', 'rot.html', 'Глава 8'],
  bug: ['Мёртвый жук дал азот. Без азота нет белков, а его в лесу мало.', null],
  tree: ['Микориза! Ты отдаёшь дереву азот, оно платит сахаром. Этому союзу больше 400 млн лет. Настрой обмен внизу.', 'mycorrhiza.html', 'Глава 4'],
  sanction: ['Дерево урезало сахар: ему ничего не достаётся. Растения правда меньше кормят жадных партнёров.', null],
  bite: ['Коллемболы объедают кончики нитей. Нажми на коллемболу, чтобы отпугнуть её горьким веществом.', null],
  prune: ['Пустые нити рассасываются и возвращают сахар. А пути, по которым течёт пища, толстеют.', 'network.html', 'Глава 12'],
  starve: ['Сахар кончился, и сеть начала переваривать себя с концов. Найди еду или нажми «Копить сахар».', null],
  ready: ['Хватает на гриб! Можно растить шляпку сейчас или накопить ещё ради большего числа спор.', null],
  fruit: ['Шляпка вырастает очень быстро: сеть закачивает в неё воду и сахар, а клетки только растягиваются.', 'agaric.html', 'Глава 9'],
};
const queue = [];
let toastT = 0, shownReady = false;
function note(id) { if (NOTES[id]) queue.push(id); }
function toastTick(dt) {
  const el = $('#toast');
  toastT -= dt;
  if (toastT > 0) return;
  if (!queue.length) { el.hidden = true; return; }
  const [text, href, ch] = NOTES[queue.shift()];
  el.textContent = text + ' ';
  if (href) { const a = document.createElement('a'); a.href = '../' + href; a.textContent = ch + ' →'; el.appendChild(a); }
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  toastT = 6.5;
}

// ------------------------------------------------------------ flow of the game
let paused = true;
function newLevel() {
  clearLabels();
  fruitView = null;
  cam.focus = null; cam.k = 0;
  world = makeWorld({ seed: (Date.now() & 0xffff) + save.gen * 101, W, H, traits: save.traits, gen: save.gen });
  world.tradeRate = RATES[rateIdx];
  buildView(world);
  $('#gen').textContent = `поколение ${save.gen}`;
  ui.rest.setAttribute('aria-pressed', 'false');
  ui.rest.textContent = 'Копить сахар';
  queue.length = 0; toastT = 0; shownReady = false;
}

function showIntro() {
  paused = true;
  $('#resetBtn').hidden = save.gen <= 1 && !save.traits.length;
  $('#startBtn').textContent = world && world.time > 0 ? 'Продолжить' : 'Прорасти';
  $('#intro').hidden = false;
}

$('#startBtn').addEventListener('click', () => {
  $('#intro').hidden = true;
  paused = false;
  if (world.time === 0 && save.gen === 1) note('start');
});
$('#helpBtn').addEventListener('click', showIntro);
$('#resetBtn').addEventListener('click', () => {
  if (!confirm('Сбросить все мутации и начать с первого поколения?')) return;
  save = { gen: 1, traits: [], best: save.best || 0 };
  store();
  newLevel();
  showIntro();
});
$('#againBtn').addEventListener('click', () => { $('#lose').hidden = true; newLevel(); paused = false; });
ui.rest.addEventListener('click', () => {
  world.resting = !world.resting;
  ui.rest.setAttribute('aria-pressed', String(world.resting));
  ui.rest.textContent = world.resting ? 'Расти дальше' : 'Копить сахар';
});
$('#rateDown').addEventListener('click', () => { rateIdx = Math.max(0, rateIdx - 1); world.tradeRate = RATES[rateIdx]; hud(world); });
$('#rateUp').addEventListener('click', () => { rateIdx = Math.min(RATES.length - 1, rateIdx + 1); world.tradeRate = RATES[rateIdx]; hud(world); });
ui.fruit.addEventListener('click', () => {
  if (!startFruit(world)) return;
  cam.focus = new THREE.Vector3(world.fruit.x, 0, world.fruit.z);
  cam.k = 0;
  note('fruit');
});

const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
function sporeText(n) { return n >= 1e6 ? `${nf.format(n / 1e6)} млн` : nf.format(Math.round(n / 1000)) + ' тыс.'; }
const ICON = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="12" fill="#3a2a1f" stroke="#ff6a45" stroke-width="1.5"/><circle cx="13" cy="14" r="2.2" fill="#efe7d8"/><circle cx="20" cy="19" r="1.6" fill="#efe7d8"/><circle cx="19" cy="12" r="1.1" fill="#efe7d8"/></svg>';

function onWin(w) {
  paused = true;
  save.best = Math.max(save.best || 0, w.spores);
  $('#winGen').textContent = `Поколение ${save.gen} готово`;
  $('#winTitle').textContent = `Улетело ${sporeText(w.spores)} спор`;
  $('#winText').textContent = 'Почти все споры погибнут, но нескольким повезёт упасть на хорошее место. Из одной вырастет следующая грибница.';
  const box = $('#picks');
  box.innerHTML = '';
  for (const id of offerMutations(rng(w.seed + 99))) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pick';
    b.innerHTML = ICON;
    const nm = document.createElement('b'); nm.textContent = TRAITS[id].name;
    const ds = document.createElement('span'); ds.textContent = TRAITS[id].desc;
    b.append(nm, ds);
    b.addEventListener('click', () => {
      save.gen++;
      save.traits.push(id);
      store();
      $('#win').hidden = true;
      newLevel();
      paused = false;
    });
    box.appendChild(b);
  }
  const g = save.traits.map((id) => TRAITS[id].name);
  $('#genome').textContent = g.length ? `Уже в геноме: ${g.join(', ')}.` : 'Это первая мутация твоей линии. Следующие поколения будут сложнее.';
  $('#win').hidden = false;
}

function onLose(w) {
  paused = true;
  $('#loseTitle').textContent = w.lostWhy === 'time' ? 'Пришли заморозки' : 'Грибнице не хватило сахара';
  $('#loseText').textContent = w.lostWhy === 'time'
    ? 'Сеть не успела вырастить гриб до холодов. Попробуй раньше дотянуться до дерева и копить сахар, когда сеть уже большая.'
    : 'Сеть съела сама себя. Расти не слишком широко, держись ближе к листьям и выменивай у дерева сахар на азот.';
  $('#lose').hidden = false;
}

// ------------------------------------------------------------ input
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || paused || !world) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 14) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(plane, hit)) return;
  const r = tap(world, hit.x, hit.z);
  if (r.kind === 'none') return;
  view.mark.mesh.position.set(hit.x, 0.1, hit.z);
  view.mark.mesh.material.color.setRGB(...(r.kind === 'scare' ? [1.8, 0.6, 0.4] : r.kind === 'poor' ? [0.6, 0.5, 0.45] : [1.6, 1.1, 0.7]));
  view.mark.t = 0;
});
addEventListener('resize', fitCamera);
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused && world.state === 'play') showIntro(); });

// ------------------------------------------------------------ loop
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused && world) {
    acc += dt;
    let steps = 0;
    while (acc >= DT && steps++ < 5) {
      step(world, DT);
      for (const ev of world.events) {
        if (ev === 'won') onWin(world);
        else if (ev === 'lost') onLose(world);
        else note(ev);
      }
      acc -= DT;
      if (paused) break;
    }
    if (!shownReady && fruitStatus(world).ok) { shownReady = true; note('ready'); }
  }
  placeCamera(dt);
  if (world) { draw(world, paused ? 0 : dt, now / 1000); hud(world); }
  toastTick(paused ? 0 : dt);
  composer.render();
}

fitCamera();
newLevel();
showIntro();
requestAnimationFrame(frame);
