// Building blocks for the fungus models: random numbers, growth curves, growing hyphal networks, chains, glows.
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (t) => t * t * (3 - 2 * t);
export const grow = (t, a, b) => smooth(clamp01((t - a) / (b - a)));

export function rng(seed = 1) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.dir = () => { const u = r() * 2 - 1, p = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return V(s * Math.cos(p), u, s * Math.sin(p)); };
  return r;
}

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });

// soft round sprite for glows and spores
let _dot = null;
export function dotTexture() {
  if (_dot) return _dot;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  _dot = new THREE.CanvasTexture(c);
  return _dot;
}

export function points(n, color, size, opts = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = new THREE.PointsMaterial({
    color, size, map: dotTexture(), transparent: true, depthWrite: false,
    blending: opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    opacity: opts.opacity ?? 1, sizeAttenuation: true,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  return p;
}

const UP = V(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _p = V();

// Unit cylinder standing on its base, for instanced segments.
export function segGeo(radial = 6) {
  const g = new THREE.CylinderGeometry(1, 1, 1, radial, 1, false);
  g.translate(0, 0.5, 0);
  return g;
}

// A branching hyphal network that grows tip-first.
// starts: [{p, d}] ; keep(p) -> returns corrected point or null to stop that tip
export function hyphae(o) {
  const r = rng(o.seed || 1);
  const step = o.step || 0.15, wander = o.wander ?? 0.35, branch = o.branch ?? 0.06, max = o.segs || 600;
  const bias = o.bias || V();
  const segs = [];
  let tips = o.starts.map((s) => ({ p: s.p.clone(), d: s.d.clone().normalize(), depth: 0, parent: -1, step: 0 }));
  let gen = 0;
  while (segs.length < max && tips.length) {
    const next = [];
    for (const tp of tips) {
      if (segs.length >= max) break;
      const d = tp.d.clone().addScaledVector(r.dir(), wander).add(bias).normalize();
      let p1 = tp.p.clone().addScaledVector(d, step * (0.7 + r() * 0.6));
      if (o.keep) { p1 = o.keep(p1, tp.p); if (!p1) continue; }
      const dir = p1.clone().sub(tp.p);
      const len = dir.length();
      if (len < 1e-4) continue;
      dir.divideScalar(len);
      const idx = segs.length;
      segs.push({ p: tp.p.clone(), d: dir, len, birth: gen, depth: tp.depth, parent: tp.parent });
      next.push({ p: p1, d: dir, depth: tp.depth, parent: idx });
      if (r() < branch && tips.length + next.length < (o.maxTips || 400)) {
        const bd = dir.clone().addScaledVector(r.dir(), 1.1).normalize();
        next.push({ p: p1.clone(), d: bd, depth: tp.depth + 1, parent: idx });
      }
    }
    tips = next;
    gen++;
  }
  const gens = Math.max(1, gen);
  const geo = segGeo(o.radial || 5);
  const mat = o.material || std(o.color || '#efe7d8', { roughness: 0.6, emissive: o.emissive || '#000', emissiveIntensity: o.glow ?? 0.25 });
  const mesh = new THREE.InstancedMesh(geo, mat, segs.length);
  mesh.frustumCulled = false;
  const rad = o.radius || 0.02;
  const radAt = (s) => rad * Math.pow(o.thin ?? 0.82, s.depth) * (o.taperBy ? o.taperBy(s) : 1);
  for (const s of segs) { s.b = s.birth / gens; s.r = Math.max(rad * 0.25, radAt(s)); s.q = new THREE.Quaternion().setFromUnitVectors(UP, s.d); }

  const tipN = Math.min(o.tipCount ?? 160, segs.length);
  const tipPts = o.tips === false ? null : points(tipN, o.tipColor || '#fff3d8', o.tipSize || rad * 9, { opacity: 0.9 });
  const span = o.span || 0.85; // share of the run used by births; the rest is for each segment to stretch
  let lastF = -1;
  function update(f) {
    f = clamp01(f);
    if (f === lastF) return;
    lastF = f;
    let k = 0;
    const tp = tipPts && tipPts.geometry.attributes.position;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const g = clamp01((f - s.b * span) / (1 - span + 1 / gens));
      _s.set(g > 0 ? s.r : 0, g > 0 ? s.len * g + 1e-4 : 0, g > 0 ? s.r : 0);
      _m.compose(s.p, s.q, _s);
      mesh.setMatrixAt(i, _m);
      if (tp && g > 0 && g < 1 && k < tipN) {
        _p.copy(s.p).addScaledVector(s.d, s.len * g);
        tp.setXYZ(k++, _p.x, _p.y, _p.z);
      }
    }
    if (tp) {
      for (let j = k; j < tipN; j++) tp.setXYZ(j, 0, -999, 0);
      tp.needsUpdate = true;
      tipPts.visible = k > 0;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  const group = new THREE.Group();
  group.add(mesh);
  if (tipPts) group.add(tipPts);
  return { group, mesh, segs, update, tips: tipPts };
}

// A chain of short segments through a list of points (flagella, stalks, legs).
export function chain(n, radius, mat) {
  const mesh = new THREE.InstancedMesh(segGeo(5), mat, n);
  mesh.frustumCulled = false;
  const d = V();
  return {
    mesh,
    set(pts, rad = radius) {
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[i + 1] || pts[i];
        d.copy(b).sub(a);
        const len = d.length() || 1e-4;
        d.divideScalar(len);
        _q.setFromUnitVectors(UP, d);
        const rr = typeof rad === 'function' ? rad(i / n) : rad;
        _s.set(rr, len, rr);
        _m.compose(a, _q, _s);
        mesh.setMatrixAt(i, _m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// Lathe from [radius, height] pairs.
export function lathe(pairs, mat, segs = 40) {
  const pts = pairs.map(([x, y]) => new THREE.Vector2(Math.max(0.0005, x), y));
  const g = new THREE.LatheGeometry(pts, segs);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// Push vertices of a geometry around with smooth-ish noise.
export function lumpy(geo, amp, seed = 3, freq = 1.7) {
  const r = rng(seed);
  const waves = Array.from({ length: 6 }, () => ({ d: r.dir(), f: freq * (0.6 + r() * 1.2), ph: r() * 6.28, a: 0.5 + r() * 0.5 }));
  const pos = geo.attributes.position;
  const v = V(), n = V();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.copy(v).normalize();
    let s = 0;
    for (const w of waves) s += Math.sin(v.dot(w.d) * w.f + w.ph) * w.a;
    v.addScaledVector(n, (s / 6) * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function place(mesh, m, i, p, q, s) {
  _m.compose(p, q, s);
  mesh.setMatrixAt(i, _m);
}
