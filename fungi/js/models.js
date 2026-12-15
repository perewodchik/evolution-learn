// Thirteen fungus scenes, one per chapter, plus the home page network. Each grows from nothing in about six seconds.
import * as THREE from 'three';
import { V, rng, std, grow, clamp01, smooth, hyphae, chain, lathe, lumpy, points, segGeo, place } from './kit.js';

const BONE = '#efe7d8', RED = '#d93a1f', WATER = '#0f1d1d', SOIL = '#1f1610';
const Q = new THREE.Quaternion(), S = V(), P = V(), E = new THREE.Euler();

// ---------------------------------------------------------------- shared props
function ground(r, color, seed = 5, amp = 0.06) {
  const g = new THREE.CircleGeometry(r, 64, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  const rr = rng(seed), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, (rr() - 0.5) * amp);
  g.computeVertexNormals();
  return new THREE.Mesh(g, std(color, { roughness: 1 }));
}
function motes(n, color, box, seed = 9, size = 0.05, opacity = 0.5) {
  const p = points(n, color, size, { opacity });
  const r = rng(seed), a = p.geometry.attributes.position;
  const base = [];
  for (let i = 0; i < n; i++) {
    const x = r.range(-box[0], box[0]), y = r.range(-box[1], box[1]), z = r.range(-box[2], box[2]);
    a.setXYZ(i, x, y, z);
    base.push([x, y, z, r() * 6.28]);
  }
  p.userData.drift = (t, up = 0.05) => {
    for (let i = 0; i < n; i++) {
      const b = base[i];
      let y = b[1] + ((t * up + b[3]) % (box[1] * 2));
      if (y > box[1]) y -= box[1] * 2;
      a.setXYZ(i, b[0] + Math.sin(t * 0.3 + b[3]) * 0.15, y, b[2] + Math.cos(t * 0.25 + b[3]) * 0.15);
    }
    a.needsUpdate = true;
  };
  return p;
}
function scaleIn(obj, k) { obj.scale.setScalar(Math.max(1e-4, k)); obj.visible = k > 0.001; }

// a simple gilled mushroom: stipe, cap, gills; open = 0 (button) .. 1 (open)
function agaric(o = {}) {
  const g = new THREE.Group();
  const capMat = std(o.cap || RED, { roughness: 0.55 });
  const stemMat = std(o.stem || '#f2ece0', { roughness: 0.9 });
  const gillMat = std(o.gill || '#f6f0e4', { roughness: 0.9, side: THREE.DoubleSide });
  const stem = lathe([[0.16, 0], [0.13, 0.05], [0.09, 0.5], [0.075, 1], [0.07, 1.0001]], stemMat, 24);
  g.add(stem);
  let cap = null, gills = null, ring = null;
  if (o.ring) { ring = lathe([[0.075, 0], [0.17, -0.12], [0.18, -0.14]], std('#f4eee2', { side: THREE.DoubleSide }), 24); g.add(ring); }
  const nG = o.gills || 56;
  gills = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), gillMat, nG);
  g.add(gills);
  let warts = null;
  if (o.warts) { warts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), std('#f7f1e4', { roughness: 1 }), o.warts); g.add(warts); }
  const wr = rng(o.seed || 4);
  const wartA = Array.from({ length: o.warts || 0 }, () => [wr() * 6.28, 0.1 + wr() * 0.85, 0.6 + wr() * 0.6]);
  const R = o.R || 0.6, H = o.H || 1.3;
  function shape(open, h) {
    // stem length
    const sh = H * (0.25 + 0.75 * h);
    stem.scale.set(1, sh, 1);
    // cap profile: angle sweep closes over the stem when young
    const amax = THREE.MathUtils.lerp(2.45, o.flat ? 1.45 : 1.75, open);
    const rad = R * (0.55 + 0.45 * open), hh = R * THREE.MathUtils.lerp(0.95, o.flat ? 0.38 : 0.55, open);
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * amax;
      pts.push([Math.sin(a) * rad, Math.cos(a) * hh]);
    }
    const inner = [];
    for (let i = 15; i >= 0; i--) { const a = (i / 16) * amax; inner.push([Math.sin(a) * rad * 0.97 * (i / 16) ** 0.4, Math.cos(a) * hh - 0.04]); }
    const prof = pts.concat(inner.filter((p) => p[0] > 0.06));
    if (cap) { g.remove(cap); cap.geometry.dispose(); }
    cap = lathe(prof, capMat, 40);
    cap.position.y = sh;
    g.add(cap);
    if (ring) { ring.position.y = sh * 0.78; ring.scale.setScalar(0.6 + 0.4 * open); }
    // gills hang under the cap between the stem and the rim
    const rimY = Math.cos(amax) * hh, rimR = Math.sin(amax) * rad;
    const gl = Math.max(0.01, rimR - 0.09);
    for (let i = 0; i < nG; i++) {
      const a = (i / nG) * Math.PI * 2, short = i % 2 ? 0.6 : 1;
      const len = gl * short;
      Q.setFromEuler(E.set(0, -a, 0));
      P.set(Math.cos(a) * (rimR - len / 2 - 0.02), sh + Math.min(rimY, 0) * 0.5 - 0.02, Math.sin(a) * (rimR - len / 2 - 0.02));
      S.set(len, Math.max(0.02, hh * 0.35 * open + 0.02), 0.008);
      place(gills, 0, i, P, Q, S);
    }
    gills.instanceMatrix.needsUpdate = true;
    if (warts) {
      for (let i = 0; i < wartA.length; i++) {
        const [ph, u, s] = wartA[i];
        const a = u * amax * 0.92;
        P.set(Math.sin(a) * rad * Math.cos(ph), sh + Math.cos(a) * hh, Math.sin(a) * rad * Math.sin(ph));
        const sz = 0.035 * s * (0.6 + 0.6 * (1 - open * 0.4));
        S.set(sz, sz * 0.55, sz);
        Q.setFromUnitVectors(V(0, 1, 0), V(Math.sin(a) * Math.cos(ph), Math.cos(a), Math.sin(a) * Math.sin(ph)));
        place(warts, 0, i, P, Q, S);
      }
      warts.instanceMatrix.needsUpdate = true;
    }
  }
  let last = -1;
  g.userData.set = (open, h) => {
    const key = Math.round(open * 200) * 1000 + Math.round(h * 200);
    if (key === last) return;
    last = key;
    shape(open, h);
  };
  g.userData.set(0, 0);
  return g;
}

// ---------------------------------------------------------------- 1. opisthokont ancestor
function opisto() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  const cell = new THREE.Mesh(lumpy(new THREE.SphereGeometry(1, 48, 32), 0.05, 2), std('#e9dcc6', { roughness: 0.35, transparent: true, opacity: 0.82 }));
  cell.scale.set(1, 1.18, 1);
  const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16), std('#b8492c', { roughness: 0.5, emissive: '#5a1a08', emissiveIntensity: 0.4 }));
  nuc.position.set(0.1, 0.25, 0.05);
  const vac = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), std('#f7efe0', { transparent: true, opacity: 0.6 }), 9);
  const r = rng(7);
  for (let i = 0; i < 9; i++) { P.copy(r.dir()).multiplyScalar(0.55); S.setScalar(r.range(0.06, 0.14)); place(vac, 0, i, P, Q.identity(), S); }
  const fl = chain(48, 0.035, std('#efe2cc', { roughness: 0.5 }));
  body.add(cell, nuc, vac, fl.mesh);
  group.add(body);
  const plankton = motes(260, '#9fc9be', [9, 6, 9], 3, 0.06, 0.45);
  group.add(plankton);
  // a second, fainter cell in the distance: the other branch going its own way
  const ghost = new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 16), std('#cdb9a0', { transparent: true, opacity: 0.25 }));
  ghost.position.set(-5, 1.5, -6);
  group.add(ghost);
  const pts = Array.from({ length: 49 }, () => V());
  return {
    group, bg: WATER,
    frame: { target: [0, -0.6, 0], dist: 9, elev: 0.15, az: 0.9, spin: 0.04, fog: [8, 30] },
    update(t) {
      const k = grow(t, 0, 2.2);
      scaleIn(body, 0.2 + 0.8 * k);
      const L = 4.2 * grow(t, 0.8, 4);
      for (let i = 0; i <= 48; i++) {
        const s = i / 48, amp = 0.35 * s;
        pts[i].set(Math.sin(s * 9 - t * 7) * amp, -1.1 - s * L, Math.cos(s * 6 - t * 5) * amp * 0.5);
      }
      fl.set(pts, (s) => 0.04 * (1 - s * 0.6));
      body.position.set(Math.sin(t * 0.4) * 0.4, Math.sin(t * 0.9) * 0.15 + 0.6, 0);
      body.rotation.set(Math.sin(t * 0.5) * 0.15, t * 0.2, Math.sin(t * 0.7) * 0.1);
      ghost.position.x = -5 - t * 0.1 % 4;
      plankton.userData.drift(t, 0.08);
    },
  };
}

// ---------------------------------------------------------------- 2. chytrids on a pollen grain
function chytrid() {
  const group = new THREE.Group();
  const grain = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(2, 6), 0.1, 11, 4), std('#c99a3b', { roughness: 0.6, transparent: true, opacity: 0.72, depthWrite: false }));
  group.add(grain);
  const r = rng(21);
  const thalli = [];
  const sporeMat = std('#f3e6d4', { roughness: 0.4, emissive: '#3b2414', emissiveIntensity: 0.3 });
  for (let i = 0; i < 7; i++) {
    let n = r.dir(); if (n.y < -0.4) n.y *= -1; n.normalize();
    const base = n.clone().multiplyScalar(2.02);
    const rh = hyphae({
      seed: 30 + i, starts: [{ p: base, d: n.clone().negate() }], segs: 70, step: 0.09, wander: 0.6, branch: 0.18, radius: 0.012,
      keep: (p) => (p.length() < 1.95 && p.length() > 1.1 ? p : null), tips: false, color: '#f6ead8',
    });
    const sp = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), sporeMat);
    sp.position.copy(n).multiplyScalar(2.05);
    const zs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), std('#fff4e2', { emissive: '#ffd9a8', emissiveIntensity: 0.6 }), 10);
    zs.frustumCulled = false;
    group.add(rh.group, sp, zs);
    thalli.push({ n, rh, sp, zs, delay: r() * 1.5, size: r.range(0.16, 0.26), dirs: Array.from({ length: 10 }, () => n.clone().addScaledVector(r.dir(), 0.8).normalize()), ph: r() * 7 });
  }
  const water = motes(200, '#8fc0b5', [8, 6, 8], 4, 0.05, 0.35);
  group.add(water);
  return {
    group, bg: WATER,
    frame: { target: [0, 0.2, 0], dist: 10, elev: 0.35, az: 0.4, spin: 0.05, fog: [9, 30] },
    update(t) {
      for (const th of thalli) {
        const k = grow(t, th.delay, th.delay + 3.5);
        th.rh.update(k);
        const s = th.size * grow(t, th.delay + 1, th.delay + 4.5);
        th.sp.scale.setScalar(Math.max(1e-4, s));
        th.sp.position.copy(th.n).multiplyScalar(2.02 + s * 0.8);
        // every ~7 s the sporangium bursts and zoospores swim off
        const age = t - th.delay - 5;
        const cyc = age > 0 ? ((age + th.ph) % 7) / 7 : -1;
        for (let j = 0; j < 10; j++) {
          if (cyc < 0) { S.setScalar(0); } else {
            const d = th.dirs[j];
            P.copy(th.sp.position).addScaledVector(d, cyc * 3.2);
            P.x += Math.sin(t * 9 + j) * 0.05 * cyc; P.y += Math.cos(t * 8 + j) * 0.05 * cyc;
            S.setScalar(cyc < 0.85 ? 1 : (1 - cyc) / 0.15);
          }
          place(th.zs, 0, j, P, Q.identity(), S);
        }
        th.zs.instanceMatrix.needsUpdate = true;
      }
      grain.rotation.y = t * 0.03;
      water.userData.drift(t, 0.06);
    },
  };
}

// ---------------------------------------------------------------- 3. pin mould on bread
function mucor() {
  const group = new THREE.Group();
  const crumb = std('#dcb57d', { roughness: 1 }), crust = std('#8a4f22', { roughness: 0.9 });
  const bread = new THREE.Mesh(lumpy(new THREE.BoxGeometry(6.4, 0.9, 4.4, 30, 4, 20), 0.05, 2, 3), [crust, crust, crumb, crust, crust, crust]);
  bread.position.y = -0.45;
  group.add(bread);
  const r = rng(13);
  const starts = [V(-1.2, 0.03, -0.4), V(1.3, 0.03, 0.6), V(0.2, 0.03, -1.1)].map((p) => ({ p, d: V(r() - 0.5, 0, r() - 0.5) }));
  const net = hyphae({
    seed: 5, starts, segs: 1400, step: 0.12, wander: 0.5, branch: 0.09, radius: 0.012, maxTips: 300, thin: 0.95,
    keep: (p) => (Math.abs(p.x) < 3.1 && Math.abs(p.z) < 2.1 ? (p.y = 0.02 + Math.abs(Math.sin(p.x * 7 + p.z * 5)) * 0.05, p) : null),
    tipSize: 0.08,
  });
  group.add(net.group);
  const N = 70;
  const stalkMat = std('#f4efe6', { roughness: 0.6 });
  const stalks = new THREE.InstancedMesh(segGeo(5), stalkMat, N);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), std('#ffffff', { roughness: 0.5 }), N);
  stalks.frustumCulled = heads.frustumCulled = false;
  const st = [];
  for (let i = 0; i < N; i++) {
    const s = net.segs[Math.floor(r() * net.segs.length)];
    st.push({ p: s.p.clone(), h: r.range(0.5, 1.6), lean: V(r.range(-0.15, 0.15), 1, r.range(-0.15, 0.15)).normalize(), b: s.b, d: r() });
  }
  const c = new THREE.Color(), white = new THREE.Color('#f7f3ea'), black = new THREE.Color('#1a1512');
  group.add(stalks, heads);
  return {
    group, bg: '#1c1510',
    frame: { target: [0, 0.5, 0], dist: 9, elev: 0.5, az: 0.7, spin: 0.05, fog: [10, 40] },
    update(t) {
      net.update(grow(t, 0, 4.5));
      for (let i = 0; i < N; i++) {
        const s = st[i], a = 2.5 + s.b * 3 + s.d * 1.5;
        const k = grow(t, a, a + 1.8);
        Q.setFromUnitVectors(V(0, 1, 0), s.lean);
        S.set(0.012, Math.max(1e-4, s.h * k), 0.012);
        place(stalks, 0, i, s.p, Q, S);
        P.copy(s.p).addScaledVector(s.lean, s.h * k);
        S.setScalar(k > 0.05 ? 0.06 * k + 0.015 : 0);
        place(heads, 0, i, P, Q, S);
        c.copy(white).lerp(black, grow(t, a + 1.5, a + 4));
        heads.setColorAt(i, c);
      }
      stalks.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      heads.instanceColor.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- 4. arbuscules inside a root
function glomero() {
  const group = new THREE.Group();
  const L = 8, R = 1.3;
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 48, 1, true), std('#c7c08a', { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  pipe.rotation.z = Math.PI / 2;
  group.add(pipe);
  // cortex cells as a wall grid in the back half
  const cells = [];
  const wallGeo = new THREE.BoxGeometry(1, 1, 1);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(wallGeo), new THREE.LineBasicMaterial({ color: '#d9cf98', transparent: true, opacity: 0.35 }));
  const cellW = 0.95, cellH = 0.55;
  for (let ix = 0; ix < 8; ix++) for (let iy = -2; iy <= 1; iy++) {
    const e = edges.clone();
    const x = -L / 2 + 0.5 + ix * cellW + (iy % 2 ? 0.3 : 0), y = iy * cellH + cellH / 2;
    if (Math.abs(x) > L / 2 - 0.4) continue;
    e.scale.set(cellW, cellH, 1.1);
    e.position.set(x, y, 0);
    group.add(e);
    cells.push(V(x, y, 0));
  }
  const r = rng(8);
  const arb = [];
  for (const c of cells) {
    if (r() < 0.45) continue;
    const h = hyphae({
      seed: Math.floor(r() * 1e6), starts: [{ p: V(c.x - 0.4, c.y - 0.2, c.z), d: V(1, 0.6, r() - 0.5) }], segs: 90, step: 0.05, wander: 0.8, branch: 0.35, radius: 0.012, thin: 0.9,
      keep: (p) => (Math.abs(p.x - c.x) < 0.44 && Math.abs(p.y - c.y) < 0.24 && Math.abs(p.z - c.z) < 0.5 ? p : null),
      color: '#fff1da', emissive: '#ffb347', glow: 0.5, tipSize: 0.06, tipCount: 40,
    });
    group.add(h.group);
    arb.push({ h, d: (c.x + L / 2) / L });
  }
  // hyphae running from the soil into the root
  const outer = hyphae({
    seed: 3, starts: [V(-3, -2.6, 0.6), V(2.6, -2.8, -0.2), V(0.4, 2.4, 0.8), V(-1.5, 2.6, -1)].map((p) => ({ p, d: V(0, -Math.sign(p.y), 0) })),
    segs: 500, step: 0.14, wander: 0.4, branch: 0.05, radius: 0.016, color: '#f3e8d6', tipSize: 0.1,
    keep: (p) => (Math.abs(p.x) < 4.2 && Math.abs(p.y) < 3.2 && Math.abs(p.z) < 1.8 ? p : null),
  });
  group.add(outer.group);
  const spores = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), std('#e0ae3f', { roughness: 0.4 }), 7);
  const sp = Array.from({ length: 7 }, () => { const s = outer.segs[Math.floor(r() * outer.segs.length * 0.9)]; return { p: s.p.clone().add(s.d.clone().multiplyScalar(s.len)), b: s.b, s: r.range(0.14, 0.24) }; }).filter((s) => Math.abs(s.p.y) > 1.5);
  group.add(spores);
  const soil = motes(400, '#8a6a4c', [5, 3.5, 2.5], 6, 0.09, 0.6);
  group.add(soil);
  return {
    group, bg: SOIL,
    frame: { target: [0, -0.1, 0], dist: 10.5, elev: 0.2, az: 0.25, spin: 0.03, fog: [9, 30] },
    update(t) {
      outer.update(grow(t, 0, 4));
      for (const a of arb) a.h.update(grow(t, 2.5 + a.d * 1.5, 6 + a.d * 1.5));
      for (let i = 0; i < 7; i++) {
        const s = sp[i];
        if (!s) { S.setScalar(0); place(spores, 0, i, P, Q, S); continue; }
        S.setScalar(s.s * grow(t, 3 + s.b * 2, 5 + s.b * 2) + 1e-4);
        place(spores, 0, i, s.p, Q.identity(), S);
      }
      spores.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- 5. Prototaxites
function prototaxites() {
  const group = new THREE.Group();
  group.add(ground(60, '#6b5641', 3, 0.12));
  const barkMat = std('#b5a185', { roughness: 0.95 });
  const mk = (h, rad, seed) => {
    const pts = [];
    for (let i = 0; i <= 30; i++) { const y = i / 30; pts.push([rad * (1.05 - 0.15 * y) * (i === 30 ? 0.0 : 1) + (i > 26 ? -rad * (y - 0.87) * 4 : 0), y * h]); }
    const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0.01, x), y)), 36);
    lumpy(g, rad * 0.08, seed, 3);
    return new THREE.Mesh(g, barkMat);
  };
  const trunk = mk(8, 0.55, 2);
  group.add(trunk);
  const others = [[-7, -9, 5], [9, -14, 6.5], [-14, -20, 4], [4, -22, 3]].map(([x, z, h], i) => { const m = mk(h, 0.4, 5 + i); m.position.set(x, 0, z); group.add(m); return m; });
  // low early land plants: tufts of forked stems
  const r = rng(12);
  const N = 900;
  const tufts = new THREE.InstancedMesh(segGeo(4), std('#6f8a3a', { roughness: 0.9 }), N);
  for (let i = 0; i < N; i++) {
    const cx = r.range(-25, 25), cz = r.range(-25, 12);
    if (Math.hypot(cx, cz) < 1.2) { S.setScalar(0); place(tufts, 0, i, P, Q, S); continue; }
    P.set(cx, 0, cz);
    Q.setFromUnitVectors(V(0, 1, 0), V(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)).normalize());
    S.set(0.012, r.range(0.06, 0.22), 0.012);
    place(tufts, 0, i, P, Q, S);
  }
  group.add(tufts);
  // a person for scale, standing a little in front
  const man = new THREE.Group();
  const dark = std('#2a211b', { roughness: 1 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.75, 4, 12), dark); torso.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), dark); head.position.y = 1.68;
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.7, 4, 10), dark); legs.position.y = 0.45; legs.scale.x = 1.5;
  man.add(torso, head, legs);
  man.position.set(1.5, 0, 1.2);
  group.add(man);
  const dust = motes(150, '#e8d6b6', [20, 6, 20], 7, 0.08, 0.35);
  dust.position.y = 6;
  group.add(dust);
  return {
    group, bg: '#5a4636',
    frame: { target: [0, 3.6, 0], dist: 17, elev: 0.1, az: 0.5, spin: 0.03, fog: [18, 60] },
    update(t) {
      trunk.scale.y = 0.03 + 0.97 * grow(t, 0.3, 5.5);
      others.forEach((m, i) => { m.scale.y = 0.03 + 0.97 * grow(t, 1 + i * 0.6, 5.5 + i * 0.4); });
      man.visible = t > 4.5;
      dust.userData.drift(t, 0.04);
    },
  };
}

// ---------------------------------------------------------------- 6. lichens on a stone
function lichen() {
  const group = new THREE.Group();
  const rockGeo = lumpy(new THREE.IcosahedronGeometry(2.4, 5), 0.35, 6, 1.6);
  rockGeo.scale(1.25, 0.6, 1);
  const rock = new THREE.Mesh(rockGeo, std('#8d8a83', { roughness: 0.95 }));
  group.add(rock);
  const ray = new THREE.Raycaster();
  const surf = (x, z) => { ray.set(V(x, 10, z), V(0, -1, 0)); const h = ray.intersectObject(rock)[0]; return h ? { p: h.point, n: h.face.normal.clone() } : null; };
  const r = rng(17);
  const lobes = [];
  const lobeMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8), std('#e58a1f', { roughness: 0.7 }), 600);
  const cupMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.7, 0.4, 12), std('#c65f0e', { roughness: 0.6 }), 120);
  let nl = 0, nc = 0;
  const rosettes = [];
  for (let k = 0; k < 7; k++) {
    const c = surf(r.range(-2, 2), r.range(-1.6, 1.6));
    if (!c) continue;
    rosettes.push({ c, R: r.range(0.35, 0.75), d: r() * 2 });
  }
  for (const ro of rosettes) {
    for (let i = 0; i < 70 && nl < 600; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * ro.R;
      const s = surf(ro.c.p.x + Math.cos(a) * d, ro.c.p.z + Math.sin(a) * d);
      if (!s) continue;
      lobes.push({ p: s.p, n: s.n, a, d: d / ro.R, ro, i: nl++ });
    }
    for (let i = 0; i < 12 && nc < 120; i++) {
      const a = r() * 6.28, d = r() * ro.R * 0.45;
      const s = surf(ro.c.p.x + Math.cos(a) * d, ro.c.p.z + Math.sin(a) * d);
      if (s) { lobes.push({ p: s.p, n: s.n, cup: true, d: d / ro.R, ro, i: nc++ }); }
    }
  }
  group.add(lobeMesh, cupMesh);
  // Cladonia cups: grey-green stalked goblets
  const clad = [];
  const cladMat = std('#a9b49a', { roughness: 0.9 });
  for (let i = 0; i < 16; i++) {
    const s = surf(r.range(-2.2, 2.2), r.range(-1.8, 1.8));
    if (!s || s.n.y < 0.6) continue;
    const g = lathe([[0.04, 0], [0.035, 0.3], [0.06, 0.38], [0.14, 0.5], [0.15, 0.52], [0.12, 0.5], [0.05, 0.42]], cladMat, 16);
    g.position.copy(s.p);
    g.userData.d = r() * 2;
    g.userData.h = r.range(0.7, 1.3);
    group.add(g);
    clad.push(g);
  }
  return {
    group, bg: '#1f1d19',
    frame: { target: [0, 0.6, 0], dist: 8.5, elev: 0.55, az: 0.5, spin: 0.05, fog: [10, 40] },
    update(t) {
      for (const l of lobes) {
        const k = grow(t, 0.5 + l.ro.d + l.d * 3, 2 + l.ro.d + l.d * 3);
        Q.setFromUnitVectors(V(0, 1, 0), l.n);
        if (l.cup) {
          S.set(0.05 * k, 0.04 * k, 0.05 * k);
          P.copy(l.p).addScaledVector(l.n, 0.03);
          place(cupMesh, 0, l.i, P, Q, S);
        } else {
          const q2 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -l.a);
          Q.multiply(q2);
          S.set(0.16 * k, 0.03 * k, 0.07 * k);
          P.copy(l.p).addScaledVector(l.n, 0.015);
          place(lobeMesh, 0, l.i, P, Q, S);
        }
      }
      lobeMesh.instanceMatrix.needsUpdate = cupMesh.instanceMatrix.needsUpdate = true;
      for (const g of clad) g.scale.set(1, Math.max(1e-3, g.userData.h * grow(t, 2.5 + g.userData.d, 5 + g.userData.d)), 1);
    },
  };
}

// ---------------------------------------------------------------- 7. scarlet cups shooting spores
function cups() {
  const group = new THREE.Group();
  group.add(ground(14, '#3c2c1f', 2, 0.05));
  const stick = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.32, 0.38, 7, 20, 10), 0.04, 4, 4), std('#5b3f2a', { roughness: 1 }));
  stick.rotation.z = Math.PI / 2; stick.rotation.y = 0.3; stick.position.y = 0.25;
  group.add(stick);
  const r = rng(31);
  const moss = new THREE.InstancedMesh(segGeo(4), std('#5f7a2e', { roughness: 1 }), 800);
  for (let i = 0; i < 800; i++) {
    P.set(r.range(-5, 5), 0, r.range(-4, 4));
    Q.setFromUnitVectors(V(0, 1, 0), V(r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)).normalize());
    S.set(0.012, r.range(0.05, 0.16), 0.012);
    place(moss, 0, i, P, Q, S);
  }
  group.add(moss);
  const outer = std('#ead2c6', { roughness: 0.9 }), inner = std('#c51d22', { roughness: 0.35, side: THREE.DoubleSide });
  const list = [[0.4, 0.3, 0.55, 0.62], [-1.2, 0.2, 0.25, 0.48], [1.5, -0.3, 0.6, 0.4], [-0.3, -0.9, 0.0, 0.33], [2.3, 0.6, 0.1, 0.28]];
  const cupsArr = list.map(([x, z, ty, s], i) => {
    const g = new THREE.Group();
    const o = lathe([[0.05, 0], [0.1, 0.08], [0.14, 0.2], [0.42, 0.45], [0.72, 0.8], [0.86, 1.1], [0.9, 1.18]], outer, 40);
    const n = lathe([[0.001, 0.32], [0.3, 0.42], [0.62, 0.78], [0.8, 1.06], [0.88, 1.17]], inner, 40);
    g.add(o, n);
    g.position.set(x, ty === 0 ? 0 : 0.3 + ty * 0.2, z);
    g.rotation.set(r.range(-0.25, 0.25), 0, r.range(-0.25, 0.25));
    g.userData = { s, d: i * 0.5 };
    group.add(g);
    return g;
  });
  const NP = 500;
  const puff = points(NP, '#ffe3c8', 0.06, { opacity: 0.9 });
  group.add(puff);
  const pp = Array.from({ length: NP }, () => ({ c: Math.floor(r() * cupsArr.length), v: V(r.range(-0.25, 0.25), r.range(1.2, 2.2), r.range(-0.25, 0.25)), ph: r() }));
  return {
    group, bg: '#1d1612',
    frame: { target: [0.4, 0.7, 0], dist: 6.4, elev: 0.3, az: 0.5, spin: 0.04, fog: [8, 30] },
    update(t) {
      for (const g of cupsArr) g.scale.setScalar(Math.max(1e-4, g.userData.s * grow(t, g.userData.d, g.userData.d + 3)));
      const a = puff.geometry.attributes.position;
      for (let i = 0; i < NP; i++) {
        const p = pp[i], c = cupsArr[p.c];
        const per = 4.5, age = t - 4 - c.userData.d - p.ph * 0.4;
        if (age < 0) { a.setXYZ(i, 0, -99, 0); continue; }
        const u = (age % per);
        if (u > 2.6) { a.setXYZ(i, 0, -99, 0); continue; }
        P.copy(c.position).y += c.userData.s * 0.7;
        a.setXYZ(i, P.x + p.v.x * u, P.y + p.v.y * u - 0.35 * u * u, P.z + p.v.z * u);
      }
      a.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- 8. bracket fungi rotting a log
function rot() {
  const group = new THREE.Group();
  group.add(ground(16, '#3a2a1e', 6, 0.05));
  const R = 0.95, L = 7.5;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g2 = c.getContext('2d');
  g2.fillStyle = '#b38a5c'; g2.fillRect(0, 0, 256, 256);
  for (let i = 1; i < 18; i++) { g2.strokeStyle = `rgba(90,55,30,${0.25 + (i % 3) * 0.1})`; g2.lineWidth = 2; g2.beginPath(); g2.arc(128, 128, i * 7, 0, 6.3); g2.stroke(); }
  g2.fillStyle = 'rgba(245,236,220,0.85)';
  for (const [x, y, rr] of [[80, 90, 30], [170, 150, 38], [120, 190, 20], [175, 70, 16]]) { g2.beginPath(); g2.ellipse(x, y, rr, rr * 0.7, 0.6, 0, 6.3); g2.fill(); }
  const endTex = new THREE.CanvasTexture(c); endTex.colorSpace = THREE.SRGBColorSpace;
  const logGeo = lumpy(new THREE.CylinderGeometry(R, R * 1.05, L, 40, 16, false), 0.05, 9, 4);
  const log = new THREE.Mesh(logGeo, [std('#4a3324', { roughness: 1 }), std('#ffffff', { map: endTex, roughness: 0.9 }), std('#ffffff', { map: endTex, roughness: 0.9 })]);
  log.rotation.z = Math.PI / 2;
  log.position.y = R;
  group.add(log);
  // white mycelium fans spreading over the bark
  const net = hyphae({
    seed: 4, starts: [V(-1.5, R + 0.4, R * 0.8), V(1.8, R + 0.6, R * 0.6)].map((p) => ({ p, d: V(1, 0, 0) })), segs: 900, step: 0.1, wander: 0.55, branch: 0.08, radius: 0.01, thin: 0.95, maxTips: 250,
    keep: (p) => { const y = p.y - R, z = p.z; const rr = Math.hypot(y, z); if (rr < 1e-3 || Math.abs(p.x) > L / 2 - 0.1 || z < -0.2) return null; p.y = R + (y / rr) * (R + 0.02); p.z = (z / rr) * (R + 0.02); return p; },
    tipSize: 0.07,
  });
  group.add(net.group);
  // brackets: half discs with growth zones
  const zc = document.createElement('canvas'); zc.width = zc.height = 256;
  const z2 = zc.getContext('2d');
  const zone = ['#5b4636', '#8e7a68', '#c9bba8', '#3d3a46', '#a1886c', '#e6dccb', '#6d5a4a', '#efe7d8'];
  for (let i = 12; i > 0; i--) { z2.fillStyle = zone[i % zone.length]; z2.beginPath(); z2.arc(128, 128, i * 10.6, 0, 6.3); z2.fill(); }
  const zt = new THREE.CanvasTexture(zc); zt.colorSpace = THREE.SRGBColorSpace;
  const top = std('#ffffff', { map: zt, roughness: 0.85 }), under = std('#efe6d6', { roughness: 1 });
  const r = rng(5);
  const shelves = [];
  for (const [x, ang, n] of [[-1.6, 0.35, 5], [0.9, 0.15, 6], [2.6, 0.7, 4]]) {
    for (let i = 0; i < n; i++) {
      const geo = new THREE.CylinderGeometry(1, 1, 0.1, 32, 1, false, 0, Math.PI);
      const m = new THREE.Mesh(geo, [under, top, under]);
      const a = ang + i * 0.22;
      m.position.set(x + r.range(-0.25, 0.25), R + Math.sin(a) * R, Math.cos(a) * R);
      m.rotation.set(0.12 * (r() - 0.5), -Math.PI / 2 + r.range(-0.2, 0.2), 0);
      m.userData = { s: r.range(0.35, 0.6), d: 2 + i * 0.5 + r() };
      group.add(m);
      shelves.push(m);
    }
  }
  const spores = motes(160, '#f1e3cf', [5, 2.5, 3], 5, 0.05, 0.4);
  spores.position.y = 1.5;
  group.add(spores);
  return {
    group, bg: '#1b1510',
    frame: { target: [0.3, 1.1, 0], dist: 9, elev: 0.3, az: 0.35, spin: 0.04, fog: [10, 35] },
    update(t) {
      net.update(grow(t, 0, 4.5));
      for (const m of shelves) { const k = grow(t, m.userData.d, m.userData.d + 2.5); m.scale.set(m.userData.s * k + 1e-4, 1, m.userData.s * 0.75 * k + 1e-4); m.visible = k > 0.01; }
      spores.userData.drift(t, -0.05);
    },
  };
}

// ---------------------------------------------------------------- 9. fly agarics rising from the litter
function amanita() {
  const group = new THREE.Group();
  group.add(ground(14, '#3b2b1e', 1, 0.04));
  const r = rng(9);
  const litter = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7), std('#8a5a2b', { roughness: 1, side: THREE.DoubleSide }), 500);
  const lc = new THREE.Color();
  for (let i = 0; i < 500; i++) {
    P.set(r.range(-6, 6), 0.02 + r() * 0.02, r.range(-5, 5));
    Q.setFromEuler(E.set(-Math.PI / 2 + r.range(-0.3, 0.3), r() * 6, r.range(-0.3, 0.3)));
    S.set(r.range(0.08, 0.16), r.range(0.04, 0.08), 1);
    place(litter, 0, i, P, Q, S);
    litter.setColorAt(i, lc.set(['#8a5a2b', '#b07a32', '#6b4424', '#c49a45'][i % 4]));
  }
  group.add(litter);
  const big = agaric({ warts: 70, ring: true, seed: 3, R: 0.75, H: 1.5 });
  const small = agaric({ warts: 40, ring: true, seed: 8, R: 0.5, H: 1.0 });
  const button = agaric({ warts: 30, seed: 11, R: 0.4, H: 0.6 });
  small.position.set(-1.1, 0, 0.6); small.rotation.z = 0.08;
  button.position.set(0.9, 0, 0.8);
  group.add(big, small, button);
  const net = hyphae({ seed: 2, starts: [{ p: V(0, 0.01, 0), d: V(1, 0, 0) }, { p: V(0, 0.01, 0), d: V(-1, 0, 0.3) }], segs: 500, step: 0.13, wander: 0.5, branch: 0.08, radius: 0.008, thin: 0.95,
    keep: (p) => (p.length() < 4 ? (p.y = 0.03, p) : null), tipSize: 0.06 });
  group.add(net.group);
  return {
    group, bg: '#1d1511',
    frame: { target: [0, 0.95, 0], dist: 6.5, elev: 0.2, az: 0.6, spin: 0.05, fog: [8, 30] },
    update(t) {
      net.update(grow(t, 0, 3));
      big.userData.set(grow(t, 2.5, 7), grow(t, 1.2, 5.5));
      small.userData.set(grow(t, 3.2, 7.5), grow(t, 2, 6));
      button.userData.set(grow(t, 6, 9) * 0.25, grow(t, 3.5, 7) * 0.6);
    },
  };
}

// ---------------------------------------------------------------- 10. fungi after the catastrophe
function spike() {
  const group = new THREE.Group();
  group.add(ground(40, '#3e3833', 4, 0.15));
  const r = rng(14);
  const deadMat = std('#4a3f37', { roughness: 1 });
  const logs = [];
  for (let i = 0; i < 9; i++) {
    const stump = r() < 0.5;
    const h = stump ? r.range(1, 3.2) : r.range(3, 6);
    const m = new THREE.Mesh(lumpy(new THREE.CylinderGeometry(0.22, 0.32, h, 12, 6), 0.05, i, 4), deadMat);
    const x = r.range(-9, 9), z = r.range(-9, 4);
    if (stump) { m.position.set(x, h / 2, z); m.rotation.z = r.range(-0.15, 0.15); } else { m.rotation.z = Math.PI / 2; m.rotation.y = r() * 3; m.position.set(x, 0.3, z); }
    group.add(m);
    logs.push(m);
  }
  const N = 900;
  const stems = new THREE.InstancedMesh(segGeo(5), std('#e4dccd', { roughness: 0.9 }), N);
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8, 0, 6.3, 0, Math.PI / 2), std('#c8b08c', { roughness: 0.7 }), N);
  const ms = [];
  const cc = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const x = r.range(-11, 11), z = r.range(-10, 6);
    ms.push({ p: V(x, 0, z), h: r.range(0.08, 0.35), cr: r.range(0.05, 0.16), d: 0.5 + Math.hypot(x, z) * 0.35 * r.range(0.6, 1.2) });
    caps.setColorAt(i, cc.set(['#c8b08c', '#e6d6b8', '#a88a64', '#d8c4a0'][i % 4]));
  }
  group.add(stems, caps);
  const spores = motes(500, '#efe0c4', [14, 5, 12], 2, 0.07, 0.35);
  spores.position.y = 4;
  group.add(spores);
  return {
    group, bg: '#2a221e',
    frame: { target: [0, 1.2, 0], dist: 15, elev: 0.28, az: 0.4, spin: 0.03, fog: [14, 45] },
    update(t) {
      for (let i = 0; i < N; i++) {
        const m = ms[i], k = grow(t, m.d * 0.7, m.d * 0.7 + 1.5);
        S.set(0.02, m.h * k + 1e-4, 0.02);
        place(stems, 0, i, m.p, Q.identity(), S);
        P.copy(m.p); P.y += m.h * k;
        S.set(m.cr * k + 1e-4, m.cr * 0.6 * k + 1e-4, m.cr * k + 1e-4);
        place(caps, 0, i, P, Q, S);
      }
      stems.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
      spores.userData.drift(t, 0.1);
    },
  };
}

// ---------------------------------------------------------------- 11. leafcutter ants and their fungus garden
function ants() {
  const group = new THREE.Group();
  const floor = ground(10, '#3a2618', 7, 0.08);
  group.add(floor);
  const r = rng(19);
  const N = 1600;
  const sponge = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std('#efe6d4', { roughness: 0.85 }), N);
  const sp = [];
  const cc = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let p;
    do { p = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)); } while (p.length() > 1);
    p.multiply(V(1.8, 1.05, 1.5));
    if (Math.sin(p.x * 4) * Math.sin(p.y * 5) * Math.sin(p.z * 4) > 0.35) { i--; continue; }
    p.y += 1.0;
    sp.push({ p, s: r.range(0.06, 0.13), d: (p.y + 0.2) * 1.2 + r() });
    sponge.setColorAt(i, cc.set(r() < 0.06 ? '#f2d38a' : r() < 0.5 ? '#efe6d4' : '#e4d8c0'));
  }
  group.add(sponge);
  const leafMat = std('#5e8a33', { roughness: 0.7, side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 3), leafMat, 80);
  for (let i = 0; i < 80; i++) {
    const a = r() * 6.28, b = r() * 1.3;
    P.set(Math.cos(a) * Math.sin(b) * 1.75, 1.0 + Math.cos(b) * 1.05, Math.sin(a) * Math.sin(b) * 1.45);
    Q.setFromEuler(E.set(r() * 3, r() * 3, r() * 3));
    S.setScalar(r.range(0.08, 0.15));
    place(leaves, 0, i, P, Q, S);
  }
  group.add(leaves);
  // ants
  const antMat = std('#7a3518', { roughness: 0.45 });
  const legMat = std('#5a2810', { roughness: 0.6 });
  const antList = [];
  for (let i = 0; i < 12; i++) {
    const a = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), antMat); head.position.x = 0.15; head.scale.set(1, 0.9, 1.15);
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), antMat); thorax.scale.set(1.6, 0.8, 0.8); thorax.position.x = 0.03;
    const gaster = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), antMat); gaster.position.x = -0.12; gaster.scale.set(1.3, 0.9, 1);
    a.add(head, thorax, gaster);
    const legs = chain(6, 0.008, legMat);
    a.add(legs.mesh);
    a.userData.legs = legs;
    if (i % 2 === 0) {
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.16, 3), leafMat);
      leaf.position.set(0.2, 0.16, 0); leaf.rotation.set(0.2, 0, 1.2);
      a.add(leaf);
    }
    a.position.y = 0.2; a.scale.setScalar(2.1);
    a.userData.ph = r() * 6.28; a.userData.rad = r.range(2.2, 3.2); a.userData.sp = r.range(0.18, 0.3) * (i % 3 ? 1 : -1);
    group.add(a);
    antList.push(a);
  }
  const lp = Array.from({ length: 7 }, () => V());
  return {
    group, bg: '#1d140e',
    frame: { target: [0, 0.9, 0], dist: 7.5, elev: 0.32, az: 0.3, spin: 0.04, fog: [8, 25] },
    update(t) {
      for (let i = 0; i < sp.length; i++) {
        const s = sp[i], k = grow(t, s.d * 0.9, s.d * 0.9 + 1.2);
        S.setScalar(s.s * k + 1e-4);
        place(sponge, 0, i, s.p, Q.identity(), S);
      }
      sponge.instanceMatrix.needsUpdate = true;
      for (const a of antList) {
        const u = a.userData, ang = u.ph + t * u.sp;
        a.position.x = Math.cos(ang) * u.rad; a.position.z = Math.sin(ang) * u.rad * 0.8;
        a.rotation.y = -ang - (u.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
        a.visible = t > 2;
        const legs = u.legs;
        // three pairs of legs, alternating gait
        const ptsAll = [];
        for (let j = 0; j < 3; j++) for (const side of [-1, 1]) {
          const ph = Math.sin(t * 14 + j * 2 + (side > 0 ? 3.1 : 0)) * 0.05;
          ptsAll.push([V(0.03 + (j - 1) * 0.04, 0, side * 0.02), V(0.03 + (j - 1) * 0.12 + ph, -0.1, side * 0.13)]);
        }
        // draw legs as single segments
        for (let j = 0; j < 6; j++) { lp[j] = ptsAll[j][0]; }
        legs.mesh.count = 6;
        for (let j = 0; j < 6; j++) {
          const [a0, a1] = ptsAll[j];
          const d = a1.clone().sub(a0), len = d.length();
          Q.setFromUnitVectors(V(0, 1, 0), d.normalize());
          S.set(0.008, len, 0.008);
          place(legs.mesh, 0, j, a0, Q, S);
        }
        legs.mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

// ---------------------------------------------------------------- 12. the network under a forest
function network(opts = {}) {
  const hero = !!opts.hero;
  const group = new THREE.Group();
  const W = hero ? 16 : 12, D = 5;
  const air = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), new THREE.MeshBasicMaterial({ color: '#3b2b20' }));
  air.position.set(0, 15, -D);
  group.add(air);
  const topsoil = new THREE.Mesh(lumpy(new THREE.BoxGeometry(W + 6, 0.25, D * 2, 40, 1, 10), 0.03, 3, 2), std('#5a3e27', { roughness: 1 }));
  topsoil.position.y = -0.12;
  group.add(topsoil);
  const r = rng(hero ? 41 : 23);
  const trees = hero ? [] : [[-3.6, -0.6, 3.6], [3.4, 0.4, 4.2]];
  const rootStarts = [];
  for (const [x, z, h] of trees) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, h, 14), std('#4b3526', { roughness: 1 }));
    tr.position.set(x, h / 2, z);
    const crown = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(1.6, 3), 0.4, Math.floor(x * 10), 2), std('#4f6a34', { roughness: 0.9, flatShading: true }));
    crown.position.set(x, h + 0.6, z); crown.scale.set(1, 1.2, 1);
    group.add(tr, crown);
    for (let k = 0; k < 4; k++) rootStarts.push({ p: V(x, -0.2, z), d: V(r.range(-1, 1), -1, r.range(-0.6, 0.6)) });
  }
  let roots = null;
  if (rootStarts.length) {
    roots = hyphae({ seed: 6, starts: rootStarts, segs: 320, step: 0.22, wander: 0.35, branch: 0.12, radius: 0.07, thin: 0.75, bias: V(0, -0.08, 0), color: '#6b4a32', tips: false, glow: 0,
      keep: (p) => (p.y < -0.25 && p.y > -4.2 && Math.abs(p.x) < W / 2 && Math.abs(p.z) < D / 2 ? p : null) });
    group.add(roots.group);
  }
  // mycelium
  const myStarts = hero
    ? [V(-5, -1, 0), V(0, -1.5, 0.5), V(5, -1.2, -0.3), V(-2, -2.5, -1), V(3, -2.6, 1)].map((p) => ({ p, d: r.dir() }))
    : rootStarts.map((s) => ({ p: V(s.p.x + r.range(-1, 1), -1.2, s.p.z), d: r.dir() })).concat([{ p: V(0, -1.5, 0), d: V(1, 0, 0) }, { p: V(0, -1.5, 0), d: V(-1, 0, 0) }]);
  const my = hyphae({ seed: hero ? 77 : 9, starts: myStarts, segs: hero ? 2600 : 1800, step: 0.14, wander: 0.45, branch: 0.07, radius: 0.012, thin: 0.95, maxTips: 500,
    keep: (p) => (p.y < -0.28 && p.y > -4.3 && Math.abs(p.x) < W / 2 && Math.abs(p.z) < D / 2 ? p : null), tipSize: 0.1, tipCount: 220, emissive: '#ffe2b0', glow: 0.35 });
  group.add(my.group);
  // mushrooms on the surface where the network comes up
  const shrooms = [];
  const nS = hero ? 7 : 5;
  for (let i = 0; i < nS; i++) {
    const m = agaric({ cap: hero ? (i % 3 ? '#8a5a33' : RED) : ['#7b4a28', '#9b6a3a', '#6e4223'][i % 3], warts: hero && i % 3 === 0 ? 30 : 0, seed: i, R: hero ? r.range(0.45, 0.8) : r.range(0.28, 0.5), H: hero ? r.range(0.8, 1.4) : r.range(0.5, 0.9), flat: true, gills: 36 });
    m.position.set(r.range(-W / 2 + 1, W / 2 - 1), 0, r.range(-1.5, 1.8));
    m.userData.d = 4 + i * 0.6 + r();
    group.add(m);
    shrooms.push(m);
  }
  // pulses running along the network toward the roots
  const NP = hero ? 70 : 50;
  const pulses = points(NP, '#ffcf7a', 0.16, { opacity: 1 });
  group.add(pulses);
  const paths = [];
  for (let i = 0; i < NP; i++) {
    let s = Math.floor(r() * my.segs.length);
    const path = [];
    for (let k = 0; k < 60 && s >= 0; k++) { path.push(s); s = my.segs[s].parent; }
    paths.push({ path, ph: r(), sp: r.range(6, 12) });
  }
  const soil = motes(hero ? 500 : 350, '#8b6b4f', [W / 2, 2.1, D / 2], 11, 0.06, 0.4);
  soil.position.y = -2.2;
  group.add(soil);
  return {
    group, bg: '#1a120d',
    frame: hero
      ? { target: [0, -1.2, 0], dist: 15, elev: 0.18, az: 0.18, spin: 0.02, fog: [12, 40] }
      : { target: [0, 0.6, 0], dist: 17, elev: 0.1, az: 0.25, spin: 0.025, fog: [14, 44] },
    update(t) {
      if (roots) roots.update(grow(t, 0, 3.5));
      my.update(grow(t, hero ? 0 : 1.5, hero ? 6 : 7));
      for (const m of shrooms) m.userData.set(grow(t, m.userData.d + 1, m.userData.d + 4), grow(t, m.userData.d, m.userData.d + 3));
      const a = pulses.geometry.attributes.position;
      const on = t > (hero ? 5 : 7);
      for (let i = 0; i < NP; i++) {
        const pth = paths[i];
        if (!on || pth.path.length < 3) { a.setXYZ(i, 0, -99, 0); continue; }
        const u = ((t * pth.sp / pth.path.length + pth.ph) % 1) * (pth.path.length - 1);
        const s = my.segs[pth.path[Math.floor(u)]], f = u % 1;
        a.setXYZ(i, s.p.x + s.d.x * s.len * (1 - f), s.p.y + s.d.y * s.len * (1 - f), s.p.z + s.d.z * s.len * (1 - f));
      }
      a.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- 13. budding yeast in a ferment
function yeast() {
  const group = new THREE.Group();
  const r = rng(29);
  const cellMat = std('#f0e2bf', { roughness: 0.45, emissive: '#3a2a12', emissiveIntensity: 0.3 });
  const N = 34;
  const cells = [];
  const geo = lumpy(new THREE.SphereGeometry(1, 28, 20), 0.04, 3, 3);
  for (let i = 0; i < N; i++) {
    let p;
    do { p = r.dir().multiplyScalar(Math.cbrt(r()) * 2.6); } while (cells.some((c) => c.p.distanceTo(p) < 0.75));
    const m = new THREE.Mesh(geo, cellMat);
    m.position.copy(p);
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    const s = r.range(0.32, 0.42);
    m.scale.set(s, s * 1.18, s);
    const bud = new THREE.Mesh(geo, cellMat);
    bud.position.set(0, 1.05, 0);
    m.add(bud);
    group.add(m);
    cells.push({ m, bud, p, s, d: r() * 4, per: r.range(5, 9) });
  }
  const NB = 160;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff6e0', roughness: 0.1, transparent: true, opacity: 0.35 }), NB);
  bubbles.frustumCulled = false;
  const bb = Array.from({ length: NB }, () => ({ x: r.range(-5, 5), z: r.range(-4, 4), s: r.range(0.03, 0.09), v: r.range(0.4, 1.1), ph: r() * 10 }));
  group.add(bubbles);
  return {
    group, bg: '#2e1c0b',
    frame: { target: [0, 0, 0], dist: 8.5, elev: 0.2, az: 0.4, spin: 0.05, fog: [7, 24] },
    update(t) {
      for (const c of cells) {
        const k = grow(t, c.d * 0.5, c.d * 0.5 + 1.5);
        c.m.scale.set(c.s * k + 1e-4, c.s * 1.18 * k + 1e-4, c.s * k + 1e-4);
        const age = t - c.d - 1.5;
        const b = age > 0 ? clamp01((age % c.per) / (c.per * 0.85)) : 0;
        c.bud.scale.setScalar(Math.max(1e-4, smooth(b) * 0.75));
        c.bud.position.y = 0.6 + 0.5 * smooth(b);
      }
      for (let i = 0; i < NB; i++) {
        const b = bb[i];
        const y = ((t * b.v + b.ph) % 9) - 4.5;
        P.set(b.x + Math.sin(t + b.ph) * 0.1, y, b.z);
        S.setScalar(t > 2 ? b.s : 0);
        place(bubbles, 0, i, P, Q.identity(), S);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    },
  };
}

export const MODELS = { opisto, chytrid, mucor, glomero, prototaxites, lichen, cups, rot, amanita, spike, ants, network, yeast, hero: () => network({ hero: true }) };
