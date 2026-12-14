// One procedural plant with a fixed skeleton.
// Every stage of the story uses the same set of branches, leaves and organs,
// only the numbers change. Because nothing is created or destroyed, any two
// stages can be blended smoothly and the plant visibly turns into the next one.
import * as THREE from 'three';
import { rng } from '../lib.js';

export const LEVELS = 6;            // branching levels (ternary tree: main + two side branches)
export const SEGS = 4;              // segments per branch
export const SHOOTS = 5;            // separate shoots / fronds from the base
const NB = (Math.pow(3, LEVELS) - 1) / 2; // branches per shoot

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- geometries
function bladeGeometry() {
  // lanceolate blade, length along +Y, width along X, gently cupped and bent
  const nv = 10, nu = 4;
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const half = Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.02)), 0.75) * (1 - 0.35 * v) * 0.5;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1;
      const x = u * half;
      const z = 0.18 * v * v + Math.abs(u) * half * 0.35; // bend back + cupping
      pos.push(x, v, z);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function stemGeometry() {
  const g = new THREE.CylinderGeometry(0.82, 1, 1, 7, 1, false);
  g.translate(0, 0.5, 0);
  return g;
}

function podGeometry() {
  const g = new THREE.SphereGeometry(1, 12, 9);
  g.translate(0, 0.75, 0);
  return g;
}

function coneGeometry() {
  // strobilus: lathe profile with scale ridges
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const v = i / 24;
    const r = Math.sin(Math.PI * Math.pow(v, 0.8)) * 0.5 * (1 + 0.18 * Math.sin(v * 40));
    pts.push(new THREE.Vector2(Math.max(0.001, r), v * 2.2));
  }
  const g = new THREE.LatheGeometry(pts, 10);
  return g;
}

function flowerGeometry() {
  // petals (white, tinted per instance) around a yellow centre
  const pos = [], col = [];
  const addTri = (a, b, c, color) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...color); };
  const petalRing = (count, len, wid, lift, ring) => {
    for (let p = 0; p < count; p++) {
      const ang = (p / count) * Math.PI * 2 + ring;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pts = [];
      const nseg = 8;
      for (let j = 0; j <= nseg; j++) {
        const v = j / nseg;
        const w = Math.sin(Math.PI * Math.pow(v, 0.8)) * wid;
        const rr = v * len, y = lift * v + 0.12 * v * v;
        pts.push([rr, y, -w], [rr, y + 0.02, w]);
      }
      const rot = ([x, y, z]) => [x * ca - z * sa, y, x * sa + z * ca];
      for (let j = 0; j < nseg; j++) {
        const a = rot(pts[j * 2]), b = rot(pts[j * 2 + 1]), c = rot(pts[j * 2 + 2]), d = rot(pts[j * 2 + 3]);
        addTri(a, c, b, [1, 1, 1]); addTri(b, c, d, [1, 1, 1]);
      }
    }
  };
  petalRing(6, 0.7, 0.24, 0.45, 0);
  petalRing(5, 0.55, 0.2, 0.7, 0.5);
  const c = new THREE.SphereGeometry(0.16, 10, 8).toNonIndexed();
  c.translate(0, 0.14, 0);
  const cp = c.attributes.position.array;
  for (let i = 0; i < cp.length; i += 3) { pos.push(cp[i], cp[i + 1], cp[i + 2]); col.push(1.0, 0.85, 0.3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- the plant
export class MorphPlant {
  constructor({ seed = 11 } = {}) {
    this.group = new THREE.Group();
    const r = rng(seed);
    this.rnd = new Float32Array(SHOOTS * NB * 8);
    for (let i = 0; i < this.rnd.length; i++) this.rnd[i] = r();

    const nSeg = SHOOTS * NB * SEGS;
    const nLeaf = nSeg * 2;
    const nOrg = SHOOTS * NB;

    const stemMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.0 });
    const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide });
    const podMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
    const coneMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.45, side: THREE.DoubleSide, vertexColors: true, emissive: 0x000000 });

    const mk = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    this.stems = mk(stemGeometry(), stemMat, nSeg);
    this.leaves = mk(bladeGeometry(), leafMat, nLeaf);
    this.pods = mk(podGeometry(), podMat, nOrg);
    this.cones = mk(coneGeometry(), coneMat, nOrg);
    this.flowers = mk(flowerGeometry(), flowerMat, nOrg);
    this.flowers.castShadow = false;

    // scratch
    this._m = new THREE.Matrix4();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._up = new THREE.Vector3(0, 1, 0);
    this._qa = new THREE.Quaternion();
    this._qb = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    this._w = new THREE.Vector3();
    this._windAxis = new THREE.Vector3(1, 0, 0.4).normalize();
    this._Y = new THREE.Vector3(0, 1, 0);
    this._Z = new THREE.Vector3(0, 0, 1);
    this.stack = [];
    for (let i = 0; i < LEVELS + 2; i++) this.stack.push({ p: new THREE.Vector3(), q: new THREE.Quaternion() });
  }

  // P: blended parameter object (see stages.js), t: seconds
  update(P, t) {
    this.P = P; this.t = t;
    for (let k = 0; k < SHOOTS; k++) {
      const vis = clamp01(P.shoots - k);
      const ang = k * 2.39996 + 0.4;
      const ringR = P.ring * (k === 0 ? 0.15 : 0.6 + 0.4 * this.rnd[k * 8]);
      const base = this.stack[0];
      base.p.set(Math.cos(ang) * ringR, P.baseY, Math.sin(ang) * ringR);
      // tilt shoot outward
      const tilt = P.tilt * (k === 0 && P.ring < 0.3 ? 0.2 : 1) * (0.8 + 0.4 * this.rnd[k * 8 + 1]);
      this._v.set(Math.sin(ang), 0, -Math.cos(ang));
      base.q.setFromAxisAngle(this._v, -tilt);
      this._qa.setFromAxisAngle(this._Y, ang + this.rnd[k * 8 + 2] * P.jitter * 3);
      base.q.multiply(this._qa);
      const lenScale = vis * (1 + (this.rnd[k * 8 + 3] - 0.5) * P.jitter * (k === 0 ? 0 : 1));
      if (vis > 0) this.grow(base.p, P.r0);
      this.branch(k, 0, 0, base.p, base.q, P.len0 * lenScale, P.r0 * Math.sqrt(vis));
    }
    const ms = [this.stems, this.leaves, this.pods, this.cones, this.flowers];
    ms.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  }

  grow(p, m) { if (this.hull) this.hull.add(p.x, p.y, p.z, m); }

  branch(k, i, level, p0, q0, Lraw, r0) {
    const P = this.P;
    const vis = clamp01(P.depth - level);
    const L = Lraw * vis;
    const r = L < 1e-4 ? 0 : r0 * Math.min(1, vis * 1.6);
    const segLen = L / SEGS;
    const fr = this.stack[level + 1];
    const pos = fr.p.copy(p0);
    const q = fr.q.copy(q0);
    const rr = (k * NB + i) * 8;
    const m = this._m, s = this._s, c = this._c;
    const segBase = (k * NB + i) * SEGS;
    const t = this.t;

    for (let sIdx = 0; sIdx < SEGS; sIdx++) {
      // wind sway grows toward the tips
      const wa = P.wind * 0.018 * (level + 1 + sIdx * 0.3) * Math.sin(t * 1.1 + i * 0.7 + k * 1.3 + sIdx * 0.4 + level);
      this._qa.setFromAxisAngle(this._windAxis, wa);
      q.premultiply(this._qa);
      // tropism: bend toward up (or down when negative), stronger on thin branches
      const dir = this._v.copy(this._Y).applyQuaternion(q);
      const tr = P.tropism * (level === 0 ? P.trunkTropism : 1);
      if (tr !== 0) {
        const tgt = this._w.set(0, tr > 0 ? 1 : -1, 0);
        const nd = tgt.lerp(dir, 1 - Math.min(0.9, Math.abs(tr))).normalize();
        this._qa.setFromUnitVectors(dir, nd);
        q.premultiply(this._qa);
        dir.copy(nd);
      }
      const rad = r * (1 - (1 - P.rDecay) * (sIdx / SEGS));
      s.set(rad, segLen * 1.04, rad);
      m.compose(pos, q, s);
      const si = segBase + sIdx;
      this.stems.setMatrixAt(si, m);
      const lv = clamp01(level / Math.max(1, P.depth - 1));
      c.setRGB(lerp(P.stemColor[0], P.tipColor[0], lv), lerp(P.stemColor[1], P.tipColor[1], lv), lerp(P.stemColor[2], P.tipColor[2], lv));
      this.stems.setColorAt(si, c);

      // two leaf slots per segment
      const lw = clamp01(level - P.leafMin + 1) * clamp01(P.leafMax - level + 1);
      for (let j = 0; j < 2; j++) {
        const li = si * 2 + j;
        const rv = this.rnd[rr + 4 + j];
        const dens = clamp01((P.leafDensity - rv) * 6);
        const size = P.leafSize * lw * dens * clamp01(L / (P.leafSize * 0.6 + 1e-4)) * (vis > 0 ? Math.min(1, vis * 2) : 0) * (0.8 + 0.4 * this.rnd[rr + 6]);
        if (size < 1e-4) { s.set(0, 0, 0); m.compose(pos, q, s); this.leaves.setMatrixAt(li, m); continue; }
        const along = j === 0 ? 0.35 : 0.85;
        const lp = this._w.copy(dir).multiplyScalar(segLen * along).add(pos);
        const spiral = (si * 2 + j) * 2.39996;
        const roll = lerp(spiral, j * Math.PI + P.leafRoll, P.leafPlane);
        this._qa.setFromAxisAngle(this._Y, roll);
        this._qb.setFromAxisAngle(this._Z, P.leafAngle * (0.85 + 0.3 * rv));
        const lq = this._qa.premultiply(q).multiply(this._qb);
        s.set(size * P.leafW, size, size);
        m.compose(lp, lq, s);
        this.leaves.setMatrixAt(li, m);
        const v2 = (this.rnd[rr + 7] - 0.5) * P.leafVar;
        c.setRGB(P.leafColor[0] * (1 + v2), P.leafColor[1] * (1 + v2 * 0.6), P.leafColor[2] * (1 + v2));
        this.leaves.setColorAt(li, c);
      }
      pos.addScaledVector(dir, segLen);
      if (L > 1e-4) this.grow(pos, rad + P.leafSize * lw * (vis > 0 ? Math.min(1, vis * 2) : 0));
    }

    // organ at the branch end: only while this branch is a tip
    const oi = k * NB + i;
    const term = level < LEVELS - 1 ? 1 - clamp01(P.depth - level - 1) : 1;
    const od = clamp01((P.organDensity - this.rnd[rr + 5]) * 5);
    const ow = term * od * (L > 1e-4 ? 1 : 0) * (level >= P.organMinLevel ? 1 : 0);
    const podS = P.organSize * ow * (P.wSpor + P.wSeed * P.seedScale);
    s.set(podS * P.sporW, podS * P.sporH, podS * P.sporW);
    m.compose(pos, q, s);
    this.pods.setMatrixAt(oi, m);
    const sw = P.wSpor + P.wSeed > 1e-4 ? P.wSeed / (P.wSpor + P.wSeed) : 0;
    c.setRGB(lerp(P.sporColor[0], P.seedColor[0], sw), lerp(P.sporColor[1], P.seedColor[1], sw), lerp(P.sporColor[2], P.seedColor[2], sw));
    this.pods.setColorAt(oi, c);

    const cs = P.organSize * ow * P.wCone * P.coneScale;
    this._qa.copy(q);
    if (P.coneHang > 0) { this._qb.setFromAxisAngle(this._Z, Math.PI * P.coneHang); this._qa.multiply(this._qb); }
    s.set(cs * 0.55, cs * 0.55, cs * 0.55);
    m.compose(pos, this._qa, s);
    this.cones.setMatrixAt(oi, m);
    c.setRGB(...P.coneColor);
    this.cones.setColorAt(oi, c);

    const fs = P.organSize * ow * P.wFlower * P.flowerScale;
    // flowers face upward regardless of twig direction
    this._qa.setFromUnitVectors(this._Y, this._w.copy(this._Y).applyQuaternion(q).lerp(this._Y, 0.6).normalize());
    s.set(fs, fs, fs);
    m.compose(pos, this._qa, s);
    this.flowers.setMatrixAt(oi, m);
    c.setRGB(...P.flowerColor);
    this.flowers.setColorAt(oi, c);
    if (ow > 0) this.grow(pos, Math.max(podS * P.sporH, cs * 0.6, fs * 0.6));

    if (level >= LEVELS - 1) return;
    const o = P.o;
    const aMain = (P.alpha / 2) * (1 - o);
    const aSide = lerp(P.alpha / 2, P.sideAngle, o);
    const Lm = Lraw * lerp(P.decay, P.mainDecay, o);
    const Ls = Lraw * lerp(P.decay, P.sideRatio, o) * (1 + (this.rnd[rr + 3] - 0.5) * P.jitter);
    const rm = r0 * lerp(P.rDecay, P.mainRadius, o);
    const rs = r0 * lerp(P.rDecay, P.sideRadius, o);
    const roll = P.roll + (this.rnd[rr + 2] - 0.5) * P.jitter;
    const qr = this._qa.setFromAxisAngle(this._Y, roll);
    const qbase = new THREE.Quaternion().copy(q).multiply(qr);
    const end = pos.clone();
    const qm = qbase.clone().multiply(this._qb.setFromAxisAngle(this._Z, aMain));
    const qs = qbase.clone().multiply(this._qb.setFromAxisAngle(this._Z, -aSide));
    // third child: a second side branch on the opposite side (whorls, bushy crowns)
    const q3 = qbase.clone().multiply(this._qb.setFromAxisAngle(this._Y, Math.PI)).multiply(this._qa.setFromAxisAngle(this._Z, -aSide));
    this.branch(k, 3 * i + 1, level + 1, end, qm, Lm, rm);
    this.branch(k, 3 * i + 2, level + 1, end, qs, Ls, rs);
    this.branch(k, 3 * i + 3, level + 1, end, q3, Ls * P.third, rs * Math.sqrt(P.third));
  }
}

// default parameters; every stage overrides a few of them
export const DEFAULTS = {
  shoots: 0, ring: 0, tilt: 0, jitter: 0.15, baseY: 0,
  len0: 3, decay: 0.75, o: 0, mainDecay: 0.85, sideRatio: 0.6, alpha: 0.6, sideAngle: 1.1, sideRadius: 0.55, mainRadius: 0.86,
  roll: 1.5708, third: 0, depth: 3, r0: 0.08, rDecay: 0.72, tropism: 0, trunkTropism: 1, wind: 1,
  leafSize: 0, leafW: 0.3, leafMin: 0, leafMax: 7, leafDensity: 1, leafAngle: 0.8, leafPlane: 0, leafRoll: 1.5708, leafVar: 0.2,
  organSize: 0, organDensity: 1, organMinLevel: 0, sporW: 0.6, sporH: 0.9, wSpor: 0, wSeed: 0, seedScale: 1.4, wCone: 0, coneScale: 1, coneHang: 0, wFlower: 0, flowerScale: 1,
  stemColor: [0.25, 0.45, 0.18], tipColor: [0.35, 0.6, 0.22], leafColor: [0.22, 0.55, 0.18],
  sporColor: [0.85, 0.5, 0.15], seedColor: [0.7, 0.52, 0.25], coneColor: [0.45, 0.3, 0.16], flowerColor: [1, 0.75, 0.85],
};
