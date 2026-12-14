// The microscopic part of the story: the same 260 cells rearrange themselves
// from a cyanobacterial chain into a host cell with chloroplasts, a Volvox-like
// colony, a Chara-like filament and finally a flat liverwort-like thallus.
import * as THREE from 'three';
import { rng, fresnelMaterial } from '../lib.js';

export const N = 260;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

function layout() {
  const r = rng(5);
  const make = () => ({ p: new Float32Array(N * 3), s: new Float32Array(N * 3), q: new Float32Array(N * 4), c: new Float32Array(N * 3) });
  const set = (L, i, p, s, q, c) => {
    L.p.set(p, i * 3); L.s.set(s, i * 3); L.q.set(q, i * 4); L.c.set(c, i * 3);
  };
  const qId = [0, 0, 0, 1];
  const qAlong = (dx, dy, dz) => {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    return [q.x, q.y, q.z, q.w];
  };
  const C = 4.2; // centre height for floating stages
  const out = [];

  // 0: Nostoc-like chains of cyanobacteria in a gel colony
  {
    const L = make();
    let i = 0;
    const chains = 4;
    for (let ch = 0; ch < chains && i < N; ch++) {
      const ph = ch * 1.7, rad = 1.6 + ch * 0.45;
      let prev = null;
      for (let u = 0; u < 4000 && i < N; u++) {
        const t = u / 4000 * Math.PI * 2 * 1.6;
        const x = Math.cos(t + ph) * rad + Math.sin(t * 3 + ch) * 0.5;
        const y = C + Math.sin(t * 2 + ph) * 1.4 + (ch - 1.5) * 0.5;
        const z = Math.sin(t + ph) * rad * 0.8 + Math.cos(t * 2.5) * 0.5;
        if (prev && Math.hypot(x - prev[0], y - prev[1], z - prev[2]) < 0.27) continue;
        const het = (i % 11) === 5;
        const sc = het ? 0.2 : 0.14;
        set(L, i, [x, y, z], [sc, sc * 1.05, sc], qId, het ? [0.75, 0.68, 0.3] : [0.12, 0.42, 0.42]);
        prev = [x, y, z];
        i++;
      }
    }
    for (; i < N; i++) set(L, i, [0, C, 0], [0, 0, 0], qId, [0.12, 0.42, 0.42]);
    out.push(L);
  }
  // 1: a host cell with chloroplasts (former cyanobacteria)
  {
    const L = make();
    for (let i = 0; i < N; i++) {
      if (i < 16) {
        let x, y, z;
        do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1 || x * x + y * y + z * z < 0.35);
        const R = 2.4;
        set(L, i, [x * R, C + y * R, z * R], [0.42, 0.2, 0.28], qAlong(r() - 0.5, r() - 0.5, r() - 0.5), [0.2, 0.62, 0.18]);
      } else if (i < 17) {
        // one free cyanobacterium about to be engulfed
        set(L, i, [3.9, C + 1.2, 0.6], [0.3, 0.3, 0.3], qId, [0.12, 0.45, 0.42]);
      } else {
        set(L, i, [0, C, 0], [0, 0, 0], qId, [0.2, 0.6, 0.2]);
      }
    }
    out.push(L);
  }
  // 2: Volvox-like colony: cells on a sphere plus daughter colonies inside
  {
    const L = make();
    const outer = 220, R = 3.1;
    for (let i = 0; i < N; i++) {
      if (i < outer) {
        const y = 1 - (i / (outer - 1)) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.39996;
        set(L, i, [Math.cos(th) * rr * R, C + y * R, Math.sin(th) * rr * R], [0.12, 0.12, 0.12], qId, [0.2, 0.68, 0.22]);
      } else {
        const d = (i - outer) % 4;
        const cx = [[1, 0.6, 0.4], [-0.9, -0.5, 0.6], [0.2, -0.9, -1.0], [-0.4, 1.0, -0.8]][d];
        const j = Math.floor((i - outer) / 4);
        const th = j * 2.4, ph = j * 0.9;
        const rr = 0.45;
        set(L, i, [cx[0] + Math.cos(th) * Math.sin(ph) * rr, C + cx[1] + Math.cos(ph) * rr, cx[2] + Math.sin(th) * Math.sin(ph) * rr], [0.13, 0.13, 0.13], qId, [0.15, 0.55, 0.18]);
      }
    }
    out.push(L);
  }
  // 3: Chara-like stonewort: giant internode cells and whorls of branchlets
  {
    const L = make();
    let i = 0;
    const nodes = 6, H = 9.5, inter = H / nodes;
    for (let n = 0; n < nodes; n++) {
      set(L, i++, [0, 0.1 + n * inter + inter * 0.5, 0], [0.11, inter * 0.48, 0.11], qId, [0.28, 0.58, 0.3]);
    }
    for (let n = 1; n <= nodes && i < N; n++) {
      const y0 = 0.1 + n * inter - 0.05;
      const len = 1.5 * (1 - n / (nodes + 3));
      for (let b = 0; b < 8 && i < N; b++) {
        const th = b / 8 * Math.PI * 2 + n * 0.4;
        const dx = Math.cos(th), dz = Math.sin(th), dy = 0.75;
        const dl = Math.hypot(dx, dy, dz);
        for (let c = 0; c < 4 && i < N; c++) {
          const f = (c + 0.5) / 4;
          set(L, i++, [dx / dl * len * f * 1.6, y0 + dy / dl * len * f * 1.6, dz / dl * len * f * 1.6], [0.06, len * 0.22, 0.06], qAlong(dx, dy, dz), [0.3, 0.62, 0.3]);
        }
      }
    }
    // rhizoids
    for (let k = 0; i < N; k++, i++) {
      const th = k * 2.3, d = 0.2 + (k % 8) * 0.12;
      set(L, i, [Math.cos(th) * d, 0.05 - (k % 5) * 0.03, Math.sin(th) * d], [0.03, 0.12, 0.03], qAlong(Math.cos(th), -0.3, Math.sin(th)), [0.85, 0.85, 0.75]);
    }
    out.push(L);
  }
  // 4: liverwort-like thallus: flat ribbons forking on the ground
  {
    const L = make();
    const pts = [];
    const lobe = (x, z, ang, len, depth) => {
      const steps = Math.floor(len / 0.32);
      for (let s = 0; s < steps; s++) {
        const px = x + Math.cos(ang) * s * 0.32, pz = z + Math.sin(ang) * s * 0.32;
        const w = 0.55 * (0.7 + 0.3 * Math.sin(s / steps * Math.PI));
        for (let k = -1; k <= 1; k++) pts.push([px - Math.sin(ang) * k * w * 0.6, pz + Math.cos(ang) * k * w * 0.6, ang, k === 0]);
      }
      const ex = x + Math.cos(ang) * len, ez = z + Math.sin(ang) * len;
      if (depth > 0) { lobe(ex, ez, ang - 0.45, len * 0.75, depth - 1); lobe(ex, ez, ang + 0.45, len * 0.75, depth - 1); }
    };
    for (let a = 0; a < 3; a++) lobe(0, 0, a * 2.1 + 0.3, 1.6, 2);
    for (let i = 0; i < N; i++) {
      const pt = pts[i % pts.length];
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -pt[2]);
      set(L, i, [pt[0], 0.08 + (i >= pts.length ? 0.04 : 0), pt[1]], i < pts.length ? [0.22, 0.05, 0.2] : [0, 0, 0], [q.x, q.y, q.z, q.w], pt[3] ? [0.12, 0.32, 0.14] : [0.16, 0.42, 0.18]);
    }
    out.push(L);
  }
  // 5: gone (cells shrink into the ground cover)
  {
    const L = make();
    const prev = out[4];
    L.p.set(prev.p); L.q.set(prev.q); L.c.set(prev.c);
    for (let i = 0; i < N; i++) L.p[i * 3 + 1] = 0.0;
    out.push(L);
  }
  return out;
}

export class MorphCells {
  constructor() {
    this.group = new THREE.Group();
    this.L = layout();
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.0, emissive: 0x0b2a18, emissiveIntensity: 0.6 });
    this.mesh = new THREE.InstancedMesh(geo, mat, N);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.group.add(this.mesh);
    const r = rng(9);
    this.delay = new Float32Array(N).map(() => r() * 0.4);

    // host cell membrane and nucleus
    this.host = new THREE.Group();
    this.host.position.set(0, 4.2, 0);
    this.hostSkin = new THREE.Mesh(new THREE.SphereGeometry(3.1, 48, 32), fresnelMaterial({ color: 0x9fe8c8, power: 2.2, intensity: 0.75, base: 0.03 }));
    this.hostFill = new THREE.Mesh(new THREE.SphereGeometry(3.05, 40, 28), new THREE.MeshStandardMaterial({ color: 0x3c7f6c, transparent: true, opacity: 0.12, roughness: 0.2, depthWrite: false }));
    this.nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 24), new THREE.MeshStandardMaterial({ color: 0x8a6fb5, roughness: 0.4, emissive: 0x2a1a44, transparent: true, opacity: 0.9 }));
    this.host.add(this.hostSkin, this.hostFill, this.nucleus);
    this.group.add(this.host);
    // gel matrix of Volvox / Nostoc
    this.gel = new THREE.Mesh(new THREE.SphereGeometry(3.25, 48, 32), fresnelMaterial({ color: 0xb8f0a0, power: 3, intensity: 0.55, base: 0.02 }));
    this.gel.position.set(0, 4.2, 0);
    this.group.add(this.gel);

    this._m = new THREE.Matrix4();
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this._qa = new THREE.Quaternion(); this._qb = new THREE.Quaternion();
  }

  // f: continuous cell stage 0..5 ; P: blended params (wHost, wGel)
  update(f, P, t) {
    const L = this.L;
    const a = Math.max(0, Math.min(L.length - 2, Math.floor(f)));
    const u = f - a;
    const A = L[a], B = L[a + 1];
    const spin = t * 0.12;
    const cs = Math.cos(spin), sn = Math.sin(spin);
    for (let i = 0; i < N; i++) {
      const k = smooth((u - this.delay[i]) / 0.6);
      const i3 = i * 3, i4 = i * 4;
      let x = A.p[i3] + (B.p[i3] - A.p[i3]) * k;
      const y = A.p[i3 + 1] + (B.p[i3 + 1] - A.p[i3 + 1]) * k;
      let z = A.p[i3 + 2] + (B.p[i3 + 2] - A.p[i3 + 2]) * k;
      // gentle rotation of floating colonies, none once on the ground
      const rotW = Math.max(0, 1 - Math.max(0, f - 3.2));
      const xr = x * cs - z * sn, zr = x * sn + z * cs;
      x = x + (xr - x) * rotW; z = z + (zr - z) * rotW;
      const wob = 1 + Math.sin(t * 2 + i) * 0.04 * rotW;
      this._p.set(x, y + Math.sin(t * 0.8 + i * 0.3) * 0.05 * rotW, z);
      this._s.set(
        (A.s[i3] + (B.s[i3] - A.s[i3]) * k) * wob,
        (A.s[i3 + 1] + (B.s[i3 + 1] - A.s[i3 + 1]) * k) * wob,
        (A.s[i3 + 2] + (B.s[i3 + 2] - A.s[i3 + 2]) * k) * wob,
      );
      this._qa.set(A.q[i4], A.q[i4 + 1], A.q[i4 + 2], A.q[i4 + 3]);
      this._qb.set(B.q[i4], B.q[i4 + 1], B.q[i4 + 2], B.q[i4 + 3]);
      this._qa.slerp(this._qb, k);
      if (rotW > 0) { this._qb.setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin * rotW); this._qa.premultiply(this._qb); }
      this._m.compose(this._p, this._qa, this._s);
      this.mesh.setMatrixAt(i, this._m);
      if (this.hull && f < 4.98) { const m = Math.max(this._s.x, this._s.y, this._s.z); if (m > 1e-3) this.hull.add(this._p.x, this._p.y, this._p.z, m); }
      this._c.setRGB(A.c[i3] + (B.c[i3] - A.c[i3]) * k, A.c[i3 + 1] + (B.c[i3 + 1] - A.c[i3 + 1]) * k, A.c[i3 + 2] + (B.c[i3 + 2] - A.c[i3 + 2]) * k);
      this.mesh.setColorAt(i, this._c);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    const h = P.wHost;
    this.host.visible = h > 0.01;
    this.host.scale.setScalar(0.6 + 0.4 * h);
    this.hostSkin.material.uniforms.uIntensity.value = 0.75 * h;
    this.hostFill.material.opacity = 0.12 * h;
    this.nucleus.material.opacity = 0.9 * h;
    this.nucleus.scale.setScalar(Math.max(0.001, h));
    this.host.rotation.y = spin;
    this.gel.visible = P.wGel > 0.01;
    this.gel.material.uniforms.uIntensity.value = 0.55 * P.wGel;
    this.gel.scale.setScalar(P.gelScale);
    this.mesh.visible = f < 4.98;
    if (this.hull) {
      if (this.host.visible) this.hull.add(0, 4.2, 0, 3.1 * (0.6 + 0.4 * h));
      if (this.gel.visible) this.hull.add(0, 4.2, 0, 3.25 * P.gelScale);
    }
  }
}
