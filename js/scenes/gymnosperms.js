// Chapter 6: Mesozoic gymnosperm forest. A cone opens and drops winged seeds; pollen drifts; ginkgo leaves fall.
import * as THREE from 'three';
import { makeGround, fbm, rng, makeParticles, skyDome, smooth } from '../lib.js';
import { conifer, cycad, ginkgoTree, ginkgoLeafGeometry } from '../plants.js';

export function create() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd9c9a0, 20, 140);
  scene.add(skyDome(0x4f86b8, 0xf2d7a0));
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 600);
  scene.add(new THREE.HemisphereLight(0xfff2d8, 0x3a3020, 1.0));
  const sun = new THREE.DirectionalLight(0xffd08a, 2.8);
  sun.position.set(30, 25, -10);
  scene.add(sun);
  const r = rng(88);

  const h = (x, z) => fbm(x * 0.03, z * 0.03) * (1 + THREE.MathUtils.smoothstep(Math.hypot(x, z), 20, 80) * 10);
  scene.add(makeGround({
    size: 260, seg: 200, heightFn: h,
    colorFn: (x, z, y, c) => c.setHSL(0.12 + fbm(x * 0.1, z * 0.1) * 0.04, 0.35, 0.28 + fbm(x * 0.5, z * 0.5) * 0.06 + y * 0.01),
  }));

  const place = (obj, x, z, s = 1) => { obj.position.set(x, h(x, z) - 0.1, z); obj.scale.setScalar(s); obj.rotation.y = r() * 6; scene.add(obj); };
  const pines = [0, 1].map((i) => conifer(i + 1, 14 + i * 4));
  const arau = [0, 1].map((i) => conifer(i + 5, 20 + i * 4, { araucaria: true, tiers: 7, color: 0x2a5a2a }));
  const cycads = [0, 1].map((i) => cycad(i + 10, 1.2 + i * 0.8));
  const ginkgo = ginkgoTree(3, 10);
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = 12 + r() * 70;
    const big = r() < 0.4;
    place((big ? arau : pines)[i % 2].clone(), Math.cos(a) * d, Math.sin(a) * d - 15, 0.7 + r() * 0.6);
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 4 + r() * 18;
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 4;
    if (Math.hypot(x - 1, z - 11) < 7 || Math.hypot(x + 2.5, z - 3.2) < 2) continue;
    place(cycads[i % 2].clone(), x, z, 0.8 + r() * 0.6);
  }
  const gPos = new THREE.Vector3(-7, 0, -5);
  place(ginkgo, gPos.x, gPos.z, 1);
  place(ginkgo.clone(), 9, -14, 0.9);

  // ---- hero cone: scales on a phyllotactic spiral that open over time ----
  const cone = new THREE.Group();
  const scaleGeo = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  scaleGeo.scale(0.32, 0.12, 0.42);
  scaleGeo.translate(0, 0, 0.36);
  const nScales = 120;
  const scales = new THREE.InstancedMesh(scaleGeo, new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.75 }), nScales);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const sInfo = [];
  for (let i = 0; i < nScales; i++) {
    const f = i / nScales;
    sInfo.push({ y: (f - 0.5) * 2.6, yaw: i * golden, rad: Math.sin(Math.PI * (0.06 + f * 0.9)) * 0.55 + 0.05, size: 0.5 + Math.sin(Math.PI * f) * 0.7 });
    const c = new THREE.Color(0x8a5a2a).offsetHSL(0, 0, (r() - 0.5) * 0.08);
    scales.setColorAt(i, c);
  }
  cone.add(scales);
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a1a }));
  cone.add(axis);
  cone.position.set(-2.5, 3.6, 3.2);
  cone.rotation.z = 0.25;
  scene.add(cone);
  // a twig holding the cone
  const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 6), new THREE.MeshStandardMaterial({ color: 0x4a3220 }));
  twig.position.set(-2.7, 6.2, 3.2);
  twig.rotation.z = 0.5;
  scene.add(twig);

  // winged seeds (samara-like) released from the cone
  const nSeeds = 40;
  const seedGeo = new THREE.PlaneGeometry(0.5, 0.18);
  seedGeo.translate(0.2, 0, 0);
  const seeds = new THREE.InstancedMesh(seedGeo, new THREE.MeshStandardMaterial({ color: 0xd8b070, side: THREE.DoubleSide, transparent: true, opacity: 0.9, roughness: 0.6 }), nSeeds);
  const seedState = Array.from({ length: nSeeds }, () => ({ t: -r() * 12, x: 0, y: 0, z: 0, spin: 6 + r() * 6, drift: new THREE.Vector3((r() - 0.5) * 1.5, 0, 0.5 + r()) }));
  scene.add(seeds);

  // falling ginkgo leaves
  const nLeaves = 80;
  const leafGeo = ginkgoLeafGeometry();
  leafGeo.scale(0.5, 0.5, 0.5);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0xf0bf30, side: THREE.DoubleSide, roughness: 0.5, emissive: 0x3a2a00 }), nLeaves);
  const leafState = Array.from({ length: nLeaves }, () => ({ y: 2 + r() * 10, x: gPos.x + (r() - 0.5) * 7, z: gPos.z + (r() - 0.5) * 7, a: r() * 6, s: 0.6 + r() * 0.6 }));
  scene.add(leaves);

  // pollen clouds
  const pollen = makeParticles({ count: 1400, box: [60, 16, 50], center: [0, 7, -10], color: 0xffe07a, size: 0.09, opacity: 0.6, velocity: (rr) => [0.8 + rr() * 0.6, (rr() - 0.5) * 0.15, (rr() - 0.5) * 0.3] });
  scene.add(pollen);

  let t0 = null;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const look = new THREE.Vector3();
  const coneWorld = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.45, radius: 0.6, threshold: 0.72 },
    onEnter(t) { t0 = t; },
    update(t, dt, pointer) {
      if (t0 === null) t0 = t;
      const tt = t - t0;
      const cyc = (tt % 18) / 18;
      const open = smooth(cyc / 0.35) * (1 - smooth((cyc - 0.9) / 0.1));
      for (let i = 0; i < nScales; i++) {
        const s = sInfo[i];
        const tilt = -0.25 + open * 0.95; // closed: pressed up; open: flared out/down
        e.set(tilt, s.yaw, 0, 'YXZ');
        q.setFromEuler(e);
        pv.set(Math.sin(s.yaw) * s.rad * 0.25, s.y, Math.cos(s.yaw) * s.rad * 0.25);
        sv.setScalar(s.size);
        m4.compose(pv, q, sv);
        scales.setMatrixAt(i, m4);
      }
      scales.instanceMatrix.needsUpdate = true;
      cone.rotation.y = Math.sin(t * 0.3) * 0.15;

      cone.getWorldPosition(coneWorld);
      for (let i = 0; i < nSeeds; i++) {
        const s = seedState[i];
        s.t += dt;
        if (s.t < 0 || open < 0.6) {
          s.x = coneWorld.x; s.y = coneWorld.y; s.z = coneWorld.z;
          m4.makeScale(0.0001, 0.0001, 0.0001);
          if (open < 0.6) s.t = -r() * 8;
        } else {
          s.y -= dt * 0.9;
          s.x += (s.drift.x + Math.sin(t + i) * 0.3) * dt;
          s.z += s.drift.z * dt;
          if (s.y < h(s.x, s.z)) { s.t = -r() * 6; }
          e.set(0.3, s.t * s.spin, 0.2);
          q.setFromEuler(e);
          m4.compose(pv.set(s.x, s.y, s.z), q, sv.setScalar(1));
        }
        seeds.setMatrixAt(i, m4);
      }
      seeds.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < nLeaves; i++) {
        const L = leafState[i];
        L.y -= dt * 0.7 * L.s;
        L.x += Math.sin(t * 0.8 + i) * dt * 0.6 + dt * 0.3;
        L.a += dt * 2;
        if (L.y < h(L.x, L.z) + 0.05) { L.y = 7 + r() * 5; L.x = gPos.x + (r() - 0.5) * 7; L.z = gPos.z + (r() - 0.5) * 7; }
        e.set(Math.sin(L.a) * 1.2, L.a * 0.6, Math.cos(L.a * 0.7));
        q.setFromEuler(e);
        m4.compose(pv.set(L.x, L.y, L.z), q, sv.setScalar(L.s));
        leaves.setMatrixAt(i, m4);
      }
      leaves.instanceMatrix.needsUpdate = true;
      pollen.userData.update(dt, t, 0.2);

      const a = t * 0.02 + pointer.x * 0.4;
      camera.position.set(Math.sin(a) * 3 - 1.5, 3.6 + pointer.y * 1.2, 10.5 + Math.cos(a) * 0.8);
      camera.lookAt(look.set(-2.5, 3.4, 3.2));
      camera.rotateY(-0.3);
    },
  };
}
