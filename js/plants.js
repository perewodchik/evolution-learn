// Procedural plant builders. Everything is generated from code; no external models.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, canvasTexture } from './lib.js';

const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

// Give a geometry a flat vertex color (optionally with jitter) so geometries can be merged.
export function paint(geo, color, jitter = 0, seed = 1) {
  const g = geo.index ? geo : geo;
  const n = g.attributes.position.count;
  const c = new THREE.Color(color);
  const arr = new Float32Array(n * 3);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const k = jitter ? (1 - jitter + r() * jitter * 2) : 1;
    arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

// Gradient along local y between two colors (for petals, stems).
export function paintGradient(geo, c0, c1, axis = 'y') {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const lo = bb.min[axis], hi = bb.max[axis];
  const pos = geo.attributes.position;
  const a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color();
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = axis === 'y' ? pos.getY(i) : axis === 'x' ? pos.getX(i) : pos.getZ(i);
    c.copy(a).lerp(b, (v - lo) / Math.max(1e-6, hi - lo));
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function merge(geos) {
  const clean = geos.map((g) => {
    const x = g.index ? g : g;
    if (!x.attributes.uv) {
      x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
    }
    if (!x.attributes.normal) x.computeVertexNormals();
    return x.index ? x : x;
  });
  // mergeGeometries needs all indexed or all non-indexed
  const anyNon = clean.some((g) => !g.index);
  const ready = anyNon ? clean.map((g) => (g.index ? g.toNonIndexed() : g)) : clean;
  const m = mergeGeometries(ready, false);
  ready.forEach((g) => g.dispose());
  return m;
}

// Cylinder between two points
export function tube(p0, p1, r0, r1, color, radial = 6, seed = 1) {
  const len = p0.distanceTo(p1);
  const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, false);
  g.translate(0, len / 2, 0);
  _v.subVectors(p1, p0).normalize();
  _q.setFromUnitVectors(UP, _v);
  _m.compose(p0, _q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  return paint(g, color, 0.08, seed);
}

export function blob(p, sx, sy, sz, color, seg = 8, seed = 1) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(4, seg - 2));
  g.scale(sx, sy, sz);
  g.translate(p.x, p.y, p.z);
  return paint(g, color, 0.06, seed);
}

export const vertexMat = (opts = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, ...opts });
export const leafMat = (opts = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0, side: THREE.DoubleSide, ...opts });

// ---------------------------------------------------------------------------
// Cooksonia / Rhynia: leafless dichotomous axes with sporangia on the tips
export function cooksonia(seed = 1, { height = 1.2, depth = 4, stem = 0x5d7d3a, tip = 0xd08a3a, sporangium = 'kidney' } = {}) {
  const r = rng(seed);
  const geos = [];
  const grow = (p, dir, len, rad, d) => {
    const end = p.clone().addScaledVector(dir, len);
    geos.push(tube(p, end, rad, rad * 0.82, stem, 5, seed + d));
    if (d === 0) {
      if (sporangium === 'kidney') geos.push(blob(end.clone().addScaledVector(dir, rad * 2.5), rad * 3.2, rad * 2.0, rad * 2.2, tip, 8, seed));
      else geos.push(blob(end.clone().addScaledVector(dir, rad * 4), rad * 1.6, rad * 5, rad * 1.6, tip, 8, seed));
      return;
    }
    const spread = 0.35 + r() * 0.25;
    const axis = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize();
    const side = new THREE.Vector3().crossVectors(dir, axis).normalize();
    for (const s of [-1, 1]) {
      const nd = dir.clone().applyAxisAngle(side, s * spread).normalize();
      nd.y = Math.max(nd.y, 0.35);
      nd.normalize();
      grow(end, nd, len * (0.75 + r() * 0.15), rad * 0.8, d - 1);
    }
  };
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2).normalize(), height * 0.35, height * 0.025, depth);
  return merge(geos);
}

// ---------------------------------------------------------------------------
// Pinnate frond. Rachis bends with `droop`; pinnae are narrow leaflets.
export function frondGeometry(seed = 1, {
  length = 3, pinnae = 26, pinnaLen = 0.6, pinnaWidth = 0.09, droop = 0.6, color = 0x3f9a4a, tipColor = 0x8fd06a, stiff = false,
} = {}) {
  const r = rng(seed);
  const geos = [];
  const pts = [];
  const segs = 20;
  // integrate a curve that starts vertical and droops forward (+z)
  let p = new THREE.Vector3();
  const step = length / segs;
  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    const ang = (stiff ? 0.6 + s * droop : s * s * droop * 1.8) ;
    pts[i] = p.clone();
    p = p.clone().add(new THREE.Vector3(0, Math.cos(ang) * step, Math.sin(ang) * step));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const rach = new THREE.TubeGeometry(curve, 24, length * 0.012, 4, false);
  geos.push(paint(rach, 0x4a6a2a, 0.05, seed));
  const leaf = new THREE.Color(color), tipC = new THREE.Color(tipColor);
  for (let i = 1; i < pinnae; i++) {
    const s = i / pinnae;
    const pos = curve.getPointAt(Math.min(0.98, s));
    const tan = curve.getTangentAt(Math.min(0.98, s));
    const L = pinnaLen * Math.sin(Math.PI * (0.15 + s * 0.85)) * (0.85 + r() * 0.2);
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(L, pinnaWidth * (1 - s * 0.4), 4, 1);
      // taper the leaflet
      const ps = g.attributes.position;
      for (let k = 0; k < ps.count; k++) {
        const x = ps.getX(k);
        const tt = (x + L / 2) / L;
        ps.setY(k, ps.getY(k) * (1 - tt * 0.85));
        ps.setZ(k, -tt * tt * L * 0.25); // slight arch
      }
      g.translate(L / 2, 0, 0);
      // orient: x axis -> sideways, plane facing up-ish, angled forward along rachis
      const sideDir = new THREE.Vector3(side, 0, 0);
      const fwd = tan.clone();
      const out = sideDir.clone().multiplyScalar(0.85).addScaledVector(fwd, 0.45).normalize();
      const normal = new THREE.Vector3().crossVectors(out, fwd).normalize();
      if (normal.y < 0) normal.negate();
      const yAxis = new THREE.Vector3().crossVectors(normal, out).normalize();
      const basis = new THREE.Matrix4().makeBasis(out, yAxis, normal);
      basis.setPosition(pos);
      g.applyMatrix4(basis);
      const c = leaf.clone().lerp(tipC, s * 0.7);
      geos.push(paint(g, c, 0.1, seed + i));
    }
  }
  return merge(geos);
}

// Rosette of fronds (fern, cycad crown)
export function rosette(seed = 1, { count = 9, frond = {}, tilt = 0.5, base = new THREE.Vector3() } = {}) {
  const r = rng(seed);
  const geos = [];
  for (let i = 0; i < count; i++) {
    const g = frondGeometry(seed * 31 + i, { ...frond, length: (frond.length || 3) * (0.8 + r() * 0.35) });
    const yaw = (i / count) * Math.PI * 2 + r() * 0.3;
    g.rotateX(tilt * (0.6 + r() * 0.6) - 0.2);
    g.rotateY(yaw);
    g.translate(base.x, base.y, base.z);
    geos.push(g);
  }
  return merge(geos);
}

export function fern(seed = 1, size = 1) {
  const g = rosette(seed, { count: 10, tilt: 0.5, frond: { length: 2.2 * size, pinnae: 24, pinnaLen: 0.45 * size, droop: 0.9 } });
  return new THREE.Mesh(g, leafMat());
}

export function treeFern(seed = 1, height = 6) {
  const grp = new THREE.Group();
  const r = rng(seed);
  const geos = [];
  const top = new THREE.Vector3((r() - 0.5) * 0.6, height, (r() - 0.5) * 0.6);
  geos.push(tube(new THREE.Vector3(), top, 0.32, 0.22, 0x4a3a2a, 7, seed));
  const trunk = new THREE.Mesh(merge(geos), vertexMat({ roughness: 1 }));
  grp.add(trunk);
  const crown = rosette(seed + 5, { count: 12, tilt: 0.9, base: top, frond: { length: 3.4, pinnae: 28, pinnaLen: 0.7, droop: 1.1, color: 0x2f8a45, tipColor: 0x9ad86b } });
  grp.add(new THREE.Mesh(crown, leafMat()));
  return grp;
}

// Animated fiddlehead: returns { mesh, update(u) } where u=0 rolled, u=1 open
export function fiddlehead(seed = 3, { length = 4, pinnae = 30 } = {}) {
  const r = rng(seed);
  const segs = 40;
  const radius = length * 0.012;
  const leafCount = pinnae * 2;
  const rach = new THREE.Mesh(new THREE.BufferGeometry(), vertexMat({ color: 0xffffff }));
  const leafGeo = new THREE.PlaneGeometry(1, 1, 3, 1);
  leafGeo.translate(0.5, 0, 0);
  const lp = leafGeo.attributes.position;
  for (let k = 0; k < lp.count; k++) { const x = lp.getX(k); lp.setY(k, lp.getY(k) * (1 - x * 0.85)); }
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x55b05a, side: THREE.DoubleSide, roughness: 0.6 }), leafCount);
  const col = new THREE.Color();
  for (let i = 0; i < leafCount; i++) { col.setHSL(0.27 + r() * 0.04, 0.55, 0.38 + r() * 0.12); leaves.setColorAt(i, col); }
  const grp = new THREE.Group();
  grp.add(rach, leaves);
  const pts = Array.from({ length: segs + 1 }, () => new THREE.Vector3());
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pp = new THREE.Vector3();
  const step = length / segs;
  const update = (u) => {
    // curl: angle per segment grows toward tip; unrolls from base to tip
    let ang = 0;
    const p = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      pts[i].copy(p);
      const open = THREE.MathUtils.smoothstep(u, f * 0.6, f * 0.6 + 0.4);
      const curl = (1 - open) * THREE.MathUtils.smoothstep(f, 0.3, 1.0) * 1.1;
      ang += curl + 0.012;
      p.y += Math.cos(ang) * step;
      p.z += Math.sin(ang) * step;
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    rach.geometry.dispose();
    rach.geometry = paint(new THREE.TubeGeometry(curve, 48, radius, 5, false), 0x5c8a35);
    let idx = 0;
    for (let i = 0; i < pinnae; i++) {
      const f = (i + 1) / (pinnae + 1);
      const pos = curve.getPointAt(f);
      const tan = curve.getTangentAt(f);
      const open = THREE.MathUtils.smoothstep(u, f * 0.6, f * 0.6 + 0.4);
      const L = length * 0.16 * Math.sin(Math.PI * (0.12 + f * 0.88)) * (0.25 + open * 0.75);
      for (const side of [-1, 1]) {
        const out = new THREE.Vector3(side * (0.15 + open * 0.85), 0, 0).addScaledVector(tan, 0.5).normalize();
        const n = new THREE.Vector3().crossVectors(out, tan).normalize();
        if (n.y < 0) n.negate();
        const y = new THREE.Vector3().crossVectors(n, out).normalize();
        m.makeBasis(out, y, n);
        q.setFromRotationMatrix(m);
        s.set(L, L * 0.18, 1);
        pp.copy(pos);
        m.compose(pp, q, s);
        leaves.setMatrixAt(idx++, m);
      }
    }
    leaves.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { group: grp, update };
}

// ---------------------------------------------------------------------------
// Lepidodendron: tall trunk with leaf-cushion diamond pattern and a dichotomous crown
let _lepiTex = null;
function lepiTexture() {
  if (_lepiTex) return _lepiTex;
  _lepiTex = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#3d4a2c'; g.fillRect(0, 0, w, h);
    const cw = 32, ch = 48;
    for (let y = -1; y < h / ch + 1; y++) {
      for (let x = -1; x < w / cw + 1; x++) {
        const cx = x * cw + (y % 2 ? cw / 2 : 0), cy = y * ch;
        g.beginPath();
        g.moveTo(cx, cy - ch / 2 + 3); g.lineTo(cx + cw / 2 - 3, cy); g.lineTo(cx, cy + ch / 2 - 3); g.lineTo(cx - cw / 2 + 3, cy); g.closePath();
        g.fillStyle = `hsl(${85 + Math.random() * 15}, 28%, ${24 + Math.random() * 8}%)`;
        g.fill();
        g.strokeStyle = '#1f2716'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#26301a'; g.fillRect(cx - 2, cy - 3, 4, 5);
      }
    }
  }, { repeat: [2, 6] });
  return _lepiTex;
}

export function lepidodendron(seed = 1, height = 16) {
  const r = rng(seed);
  const grp = new THREE.Group();
  const trunkG = new THREE.CylinderGeometry(0.35, 0.75, height, 12, 8);
  trunkG.translate(0, height / 2, 0);
  const trunk = new THREE.Mesh(trunkG, new THREE.MeshStandardMaterial({ map: lepiTexture(), roughness: 0.95 }));
  grp.add(trunk);
  // roots (stigmaria)
  const rg = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    rg.push(tube(new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(Math.cos(a) * 2.2, -0.2, Math.sin(a) * 2.2), 0.4, 0.12, 0x3b4529, 6, seed + i));
  }
  // crown
  const leafy = [];
  const branch = (p, dir, len, rad, d) => {
    const end = p.clone().addScaledVector(dir, len);
    rg.push(tube(p, end, rad, rad * 0.8, 0x3b4529, 6, seed + d));
    if (d === 0) {
      // grass-like leaf tuft
      for (let k = 0; k < 14; k++) {
        const lv = new THREE.Vector3(r() - 0.5, r() * 0.8 - 0.1, r() - 0.5).normalize();
        leafy.push(tube(end, end.clone().addScaledVector(lv, 0.9 + r() * 0.6), 0.035, 0.005, 0x4e8f3a, 3, seed + k));
      }
      // cone (strobilus) hanging
      if (r() < 0.4) leafy.push(blob(end.clone().add(new THREE.Vector3(0, -0.5, 0)), 0.12, 0.4, 0.12, 0x7a6a3a, 6));
      return;
    }
    const axis = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize();
    const side = new THREE.Vector3().crossVectors(dir, axis).normalize();
    for (const s of [-1, 1]) {
      const nd = dir.clone().applyAxisAngle(side, s * (0.45 + r() * 0.2)).normalize();
      branch(end, nd, len * 0.78, rad * 0.75, d - 1);
    }
  };
  branch(new THREE.Vector3(0, height, 0), new THREE.Vector3(0, 1, 0), 1.8, 0.35, 4);
  grp.add(new THREE.Mesh(merge(rg), vertexMat({ roughness: 1 })));
  grp.add(new THREE.Mesh(merge(leafy), leafMat()));
  return grp;
}

// Calamites: jointed trunk with whorls of needle leaves at nodes
export function calamites(seed = 1, height = 10) {
  const r = rng(seed);
  const geos = [], leaves = [];
  const nodes = Math.round(height / 0.9);
  let prev = new THREE.Vector3();
  for (let i = 1; i <= nodes; i++) {
    const p = new THREE.Vector3((r() - 0.5) * 0.04 * i, (i / nodes) * height, 0);
    const rad = 0.28 * (1 - (i / nodes) * 0.6);
    geos.push(tube(prev, p, rad, rad * 0.97, 0x6b7a3a, 10, seed + i));
    // node ring
    const ring = new THREE.TorusGeometry(rad * 1.02, rad * 0.12, 4, 12);
    ring.rotateX(Math.PI / 2);
    ring.translate(p.x, p.y, p.z);
    geos.push(paint(ring, 0x3e4a22));
    if (i > nodes * 0.35) {
      // branches with whorls
      const nb = 7;
      for (let b = 0; b < nb; b++) {
        const a = (b / nb) * Math.PI * 2 + i;
        const L = 1.3 * (1 - (i / nodes) * 0.6);
        const dir = new THREE.Vector3(Math.cos(a), 0.35 + (i / nodes) * 0.4, Math.sin(a)).normalize();
        const end = p.clone().addScaledVector(dir, L);
        leaves.push(tube(p, end, 0.035, 0.015, 0x5d7a2a, 4, seed + b));
        // tiny whorl at branch tip
        for (let w = 0; w < 6; w++) {
          const wa = (w / 6) * Math.PI * 2;
          const wd = new THREE.Vector3(Math.cos(wa) * 0.4, 0.2, Math.sin(wa) * 0.4).add(dir).normalize();
          leaves.push(tube(end, end.clone().addScaledVector(wd, 0.35), 0.012, 0.004, 0x7fb84a, 3, seed + w));
        }
      }
    }
    prev = p;
  }
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(merge(geos), vertexMat()));
  grp.add(new THREE.Mesh(merge(leaves), leafMat()));
  return grp;
}

// Horsetail (modern, small)
export function horsetail(seed = 1, height = 1.2) {
  const g = calamites(seed, height * 3);
  g.scale.setScalar(1 / 3);
  return g;
}

// ---------------------------------------------------------------------------
// Conifer (stylised tiers of needle clusters)
export function conifer(seed = 1, height = 12, { color = 0x1f5a3a, tiers = 9, araucaria = false } = {}) {
  const r = rng(seed);
  const trunk = [], needles = [];
  trunk.push(tube(new THREE.Vector3(), new THREE.Vector3(0, height, 0), height * 0.035, height * 0.008, 0x5a3b26, 8, seed));
  const start = araucaria ? 0.45 : 0.2;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = height * (start + f * (0.98 - start));
    const spread = height * (araucaria ? 0.22 : 0.3) * (1 - f * 0.85) + 0.4;
    const nb = araucaria ? 5 : 7;
    for (let b = 0; b < nb; b++) {
      const a = (b / nb) * Math.PI * 2 + t * 0.7 + r() * 0.3;
      const p0 = new THREE.Vector3(0, y, 0);
      const dir = new THREE.Vector3(Math.cos(a), araucaria ? 0.15 : -0.25, Math.sin(a)).normalize();
      const p1 = p0.clone().addScaledVector(dir, spread);
      trunk.push(tube(p0, p1, 0.08, 0.03, 0x4a3220, 4, seed + b));
      // needle clump along the branch
      const n = araucaria ? 4 : 3;
      for (let k = 1; k <= n; k++) {
        const pk = p0.clone().lerp(p1, k / n);
        const s = (0.55 + r() * 0.3) * (1.1 - f * 0.5) * (araucaria ? 0.7 : 1);
        const g = new THREE.IcosahedronGeometry(s, 0);
        g.scale(1.3, 0.55, 1.3);
        g.translate(pk.x, pk.y - 0.05, pk.z);
        const c = new THREE.Color(color).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06);
        needles.push(paint(g, c, 0.15, seed + k));
      }
    }
  }
  const top = new THREE.ConeGeometry(0.5, 1.4, 6);
  top.translate(0, height + 0.3, 0);
  needles.push(paint(top, color, 0.1));
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(merge(trunk), vertexMat({ roughness: 1 })));
  grp.add(new THREE.Mesh(merge(needles), vertexMat({ flatShading: true, roughness: 0.85 })));
  return grp;
}

// Cycad: thick armoured trunk + stiff crown + central cone
export function cycad(seed = 1, height = 1.6) {
  const grp = new THREE.Group();
  const tg = new THREE.CylinderGeometry(0.45, 0.6, height, 10, 6);
  tg.translate(0, height / 2, 0);
  const tex = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#4b3b26'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = `hsl(32, 30%, ${22 + Math.random() * 10}%)`;
      g.beginPath(); g.ellipse(x * 16 + (y % 2) * 8, y * 16, 7, 6, 0, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [3, 3] });
  grp.add(new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })));
  const crown = rosette(seed, { count: 14, tilt: 0.9, base: new THREE.Vector3(0, height, 0), frond: { length: 2.0, pinnae: 30, pinnaLen: 0.38, pinnaWidth: 0.05, droop: 0.5, stiff: true, color: 0x2b6b2f, tipColor: 0x5ea04a } });
  grp.add(new THREE.Mesh(crown, leafMat({ roughness: 0.4 })));
  const cone = new THREE.Mesh(paint(new THREE.SphereGeometry(0.35, 10, 8).scale(1, 1.6, 1), 0xb08a3a), vertexMat({ flatShading: true }));
  cone.position.y = height + 0.4;
  grp.add(cone);
  return grp;
}

// Ginkgo fan leaf geometry (unit size)
export function ginkgoLeafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.04, 0.35);
  s.absarc(0, 0.35, 0.5, Math.PI * 0.18, Math.PI * 0.82, false);
  s.lineTo(-0.04, 0.35);
  s.lineTo(0, 0);
  const g = new THREE.ShapeGeometry(s, 8);
  g.translate(0, -0.1, 0);
  return g;
}

export function ginkgoTree(seed = 1, height = 9, leafColor = 0xe8b830) {
  const r = rng(seed);
  const wood = [], leaves = [];
  const leaf = ginkgoLeafGeometry();
  const grow = (p, dir, len, rad, d) => {
    const end = p.clone().addScaledVector(dir, len);
    wood.push(tube(p, end, rad, rad * 0.75, 0x4a3a2c, 6, seed + d));
    if (d <= 1) {
      for (let k = 0; k < 10; k++) {
        const g = leaf.clone();
        g.scale(0.55, 0.55, 0.55);
        g.rotateZ(r() * Math.PI * 2);
        g.rotateX(r() * Math.PI);
        g.rotateY(r() * Math.PI * 2);
        const q = p.clone().lerp(end, r()).add(new THREE.Vector3((r() - 0.5) * 0.8, (r() - 0.3) * 0.6, (r() - 0.5) * 0.8));
        g.translate(q.x, q.y, q.z);
        const c = new THREE.Color(leafColor).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.1);
        leaves.push(paint(g, c));
      }
    }
    if (d === 0) return;
    const n = d > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r();
      const nd = new THREE.Vector3(Math.cos(a) * 0.7, 0.8 + r() * 0.3, Math.sin(a) * 0.7).add(dir.clone().multiplyScalar(0.6)).normalize();
      grow(end, nd, len * 0.72, rad * 0.65, d - 1);
    }
  };
  grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), height * 0.38, height * 0.035, 4);
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(merge(wood), vertexMat({ roughness: 1 })));
  grp.add(new THREE.Mesh(merge(leaves), leafMat({ roughness: 0.5 })));
  return grp;
}

// ---------------------------------------------------------------------------
// Petal geometry: elongated, cupped, length along +y
export function petalGeometry(len = 1, width = 0.45, cup = 0.25, tipCurl = 0.15) {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + 0.5; // y 0..1
    const w = Math.sin(Math.PI * Math.min(1, y * 0.95 + 0.05)) ** 0.7 * width * (0.35 + y * 0.9);
    const X = x * w;
    const Z = -(x * x) * cup * 4 * w + Math.sin(y * Math.PI * 0.5) * y * tipCurl;
    p.setXYZ(i, X, y * len, Z);
  }
  g.computeVertexNormals();
  return g;
}

// Grass blade (thin, tapered, curved)
export function bladeGeometry(h = 1, w = 0.05) {
  const g = new THREE.PlaneGeometry(w, h, 1, 5);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h;
    p.setX(i, p.getX(i) * (1 - y * 0.9));
    p.setZ(i, y * y * h * 0.25);
  }
  g.computeVertexNormals();
  return g;
}

// Moss clump as merged tiny leafy stems
export function mossClump(seed = 1, radius = 0.6, count = 120, color = 0x4f9a3a) {
  const r = rng(seed);
  const geos = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    const h = 0.12 + r() * 0.1 * (1 - d / radius) + 0.05;
    const g = new THREE.ConeGeometry(0.03, h, 4);
    g.translate(Math.cos(a) * d, h / 2 + (1 - d / radius) * 0.08, Math.sin(a) * d);
    const c = new THREE.Color(color).offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.12);
    geos.push(paint(g, c));
  }
  return merge(geos);
}
