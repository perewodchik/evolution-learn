// Chapter 5: Carboniferous coal swamp. Lepidodendron, Calamites, tree ferns, a fiddlehead unrolling and a giant dragonfly.
import * as THREE from 'three';
import { makeGround, fbm, rng, makeParticles, skyDome, smooth } from '../lib.js';
import { lepidodendron, calamites, treeFern, fern, fiddlehead } from '../plants.js';

export function create() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x6f8a5e, 0.028);
  scene.add(skyDome(0x8fb08a, 0xc8d6a0));
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 500);
  scene.add(new THREE.HemisphereLight(0xe8ffd0, 0x2a3018, 1.0));
  const sun = new THREE.DirectionalLight(0xfff0b0, 2.2);
  sun.position.set(-15, 40, -20);
  scene.add(sun);
  const r = rng(77);

  const h = (x, z) => fbm(x * 0.06, z * 0.06) * 0.9;
  scene.add(makeGround({
    size: 160, seg: 160, heightFn: h,
    colorFn: (x, z, y, c) => c.setHSL(0.17 + fbm(x * 0.2, z * 0.2) * 0.03, 0.35, 0.16 + y * 0.05 + fbm(x, z) * 0.03),
  }));
  // swamp water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0x24382a, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  scene.add(water);

  const place = (obj, x, z, s = 1) => { obj.position.set(x, h(x, z) - 0.2, z); obj.scale.setScalar(s); obj.rotation.y = r() * 6; scene.add(obj); };
  // reuse a few geometries by cloning groups (shares geometry, cheap)
  const lepis = [0, 1, 2].map((i) => lepidodendron(i + 1, 16 + i * 3));
  const calas = [0, 1].map((i) => calamites(i + 9, 9 + i * 3));
  const tferns = [0, 1].map((i) => treeFern(i + 20, 4 + i * 1.5));
  const ferns = [0, 1].map((i) => fern(i + 30, 1.2));

  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 7 + r() * 38;
    place(lepis[i % 3].clone(), Math.cos(a) * d, Math.sin(a) * d - 10, 0.8 + r() * 0.5);
  }
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2, d = 5 + r() * 30;
    place(calas[i % 2].clone(), Math.cos(a) * d, Math.sin(a) * d - 8, 0.7 + r() * 0.5);
  }
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2, d = 4 + r() * 25;
    place(tferns[i % 2].clone(), Math.cos(a) * d, Math.sin(a) * d - 6, 0.8 + r() * 0.5);
  }
  for (let i = 0; i < 40; i++) {
    const x = (r() - 0.5) * 30, z = (r() - 0.5) * 20 - 2;
    place(ferns[i % 2].clone(), x, z, 0.6 + r() * 0.6);
  }

  // hero fiddleheads in foreground, staggered
  const heroes = [];
  for (let i = 0; i < 3; i++) {
    const f = fiddlehead(100 + i, { length: 2.6 - i * 0.4, pinnae: 26 });
    f.group.position.set(-1.6 + i * 1.4, h(0, 4) - 0.1, 4 - i * 0.6);
    f.group.rotation.y = -0.6 + i * 0.7;
    scene.add(f.group);
    heroes.push({ f, delay: i * 1.5 });
  }

  // Meganeura-like dragonfly
  const fly = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a4a5a, metalness: 0.6, roughness: 0.3, emissive: 0x0a1a20 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.1, 4, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  fly.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshStandardMaterial({ color: 0x5a8a3a, metalness: 0.4, roughness: 0.3 }));
  head.position.z = 0.62;
  fly.add(head);
  const wingGeo = new THREE.PlaneGeometry(0.8, 0.14, 4, 1);
  wingGeo.translate(0.4, 0, 0);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, metalness: 0.2, roughness: 0.1, emissive: 0x335566 });
  const wings = [];
  for (const z of [0.25, 0.05]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, wingMat);
    w.rotation.x = -Math.PI / 2;
    w.scale.x = s;
    w.position.z = z;
    fly.add(w);
    wings.push({ w, s });
  }
  fly.scale.setScalar(1.3);
  scene.add(fly);

  const spores = makeParticles({ count: 600, box: [50, 12, 40], center: [0, 5, -8], color: 0xeaffb0, size: 0.07, opacity: 0.55, velocity: (rr) => [0.2 + rr() * 0.2, (rr() - 0.5) * 0.1, (rr() - 0.5) * 0.2] });
  scene.add(spores);
  // light shafts through canopy
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.5, 30, 10, 1, true), shaftMat);
    m.position.set((r() - 0.5) * 30, 12, -8 - r() * 20);
    m.rotation.z = 0.35;
    scene.add(m);
  }

  let t0 = null;
  const look = new THREE.Vector3();
  const fp = new THREE.Vector3(), fpn = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.45, radius: 0.6, threshold: 0.7 },
    onEnter(t) { t0 = t; },
    update(t, dt, pointer) {
      if (t0 === null) t0 = t;
      const tt = t - t0;
      heroes.forEach(({ f, delay }) => {
        // unroll over ~7s, hold, then loop slowly
        const cyc = ((tt - delay) % 16 + 16) % 16;
        const u = smooth(cyc / 7) * (1 - smooth((cyc - 13) / 3));
        f.update(u);
      });
      // dragonfly loop path
      const path = (k) => fp.set(Math.sin(k * 0.45) * 6, 2.6 + Math.sin(k * 0.9) * 0.6, -1 + Math.cos(k * 0.45) * 4);
      path(t);
      fpn.copy(path(t + 0.05));
      path(t);
      fly.position.copy(fp);
      fly.lookAt(fpn);
      wings.forEach(({ w, s }, i) => { w.rotation.z = s * Math.sin(t * 38 + i) * 0.5; });
      spores.userData.update(dt, t, 0.15);
      const a = t * 0.025 + pointer.x * 0.4;
      camera.position.set(Math.sin(a) * 4, 1.8 + pointer.y * 1.2, 9 + Math.cos(a) * 1);
      camera.lookAt(look.set(0, 2.2, -2));
    },
  };
}
