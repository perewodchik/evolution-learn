// Chapter 4: Silurian–Devonian wetland around hot springs. Cooksonia and Rhynia grow up from the ground.
import * as THREE from 'three';
import { makeGround, fbm, rng, makeParticles, skyDome, smooth } from '../lib.js';
import { cooksonia, vertexMat } from '../plants.js';

export function create() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc8b9a0, 10, 90);
  scene.add(skyDome(0x6f8fa8, 0xe7cfa8));
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
  scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x4a3a28, 1.0));
  const sun = new THREE.DirectionalLight(0xffd8a0, 2.6);
  sun.position.set(25, 20, -10);
  scene.add(sun);
  const r = rng(55);

  const pools = [[-3, -4, 2.4], [5, -9, 3.2], [-9, -14, 2.8], [2, 3, 1.2]];
  const poolDepth = (x, z) => {
    let d = -10;
    for (const [px, pz, pr] of pools) d = Math.max(d, 1 - Math.hypot(x - px, z - pz) / pr);
    return d;
  };
  const h = (x, z) => {
    const far = THREE.MathUtils.smoothstep(Math.hypot(x, z), 10, 40);
    return fbm(x * 0.07, z * 0.07) * (0.5 + far * 3) - Math.max(0, poolDepth(x, z)) * 0.8;
  };
  const ground = makeGround({
    size: 140, seg: 220, heightFn: h,
    colorFn: (x, z, y, c) => {
      const n = fbm(x * 0.3, z * 0.3);
      const pd = poolDepth(x, z);
      c.setHSL(0.08, 0.25, 0.32 + n * 0.1);
      // mineral crust (sinter) around springs: orange/white rings
      const ring = THREE.MathUtils.smoothstep(pd, -0.35, 0.05) * (1 - THREE.MathUtils.smoothstep(pd, 0.05, 0.3));
      c.lerp(new THREE.Color(0xe0a050), ring * 0.7);
      c.lerp(new THREE.Color(0xf2ead8), THREE.MathUtils.smoothstep(pd, 0.0, 0.1) * 0.5);
    },
  });
  scene.add(ground);

  // hot-spring water
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3fb7c4, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85, emissive: 0x0a3a40 });
  for (const [px, pz, pr] of pools) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(pr * 0.82, 40), waterMat);
    w.rotation.x = -Math.PI / 2;
    w.position.set(px, -0.12 + fbm(px * 0.07, pz * 0.07) * 0.5, pz);
    scene.add(w);
  }

  // plants: Cooksonia (short, kidney sporangia) and Rhynia (taller, elongated sporangia)
  const mat = vertexMat({ roughness: 0.7 });
  const plants = [];
  for (let i = 0; i < 170; i++) {
    const rhynia = r() < 0.35;
    let x, z;
    do { x = (r() - 0.5) * 26; z = (r() - 0.5) * 22 - 2; } while (poolDepth(x, z) > -0.08 || Math.hypot(x - 2, z - 9) < 4.5);
    const geo = cooksonia(i + 1, rhynia
      ? { height: 1.6 + r() * 0.8, depth: 3, stem: 0x6a8a3a, tip: 0x8a6a2a, sporangium: 'long' }
      : { height: 0.7 + r() * 0.5, depth: 3 + (r() < 0.5 ? 1 : 0), stem: 0x5d7d3a, tip: 0xd88a3a });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, h(x, z) - 0.02, z);
    m.rotation.y = r() * Math.PI * 2;
    m.userData = { delay: r() * 3 + Math.hypot(x, z) * 0.12, ph: r() * 6 };
    m.scale.setScalar(0.001);
    scene.add(m);
    plants.push(m);
  }
  // a few big hero plants near the camera
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(cooksonia(500 + i, { height: 1.5, depth: 4, stem: 0x5d8a3a, tip: 0xe0903a }), mat);
    const x = -3 + i * 1.0 + (r() - 0.5) * 0.5, z = 1.5 + (r() - 0.5) * 1;
    m.position.set(x, h(x, z), z);
    m.userData = { delay: 0.3 + i * 0.2, ph: r() * 6 };
    m.scale.setScalar(0.001);
    scene.add(m);
    plants.push(m);
  }

  // steam over springs
  const steams = pools.map(([px, pz, pr], i) => {
    const s = makeParticles({ count: 90, box: [pr * 1.2, 7, pr * 1.2], center: [px, 3, pz], color: 0xffffff, size: 2.2, opacity: 0.07, additive: false, seed: 60 + i, velocity: (rr) => [0.15 + rr() * 0.1, 0.6 + rr() * 0.6, (rr() - 0.5) * 0.1] });
    scene.add(s);
    return s;
  });
  // insects-ish specks (early arthropods lived here too, but specks keep it abstract)
  const dust = makeParticles({ count: 250, box: [40, 6, 30], center: [0, 2, -4], color: 0xfff0c0, size: 0.04, opacity: 0.7, velocity: (rr) => [(rr() - 0.5) * 0.4, (rr() - 0.5) * 0.1, (rr() - 0.5) * 0.4] });
  scene.add(dust);

  let t0 = null;
  const look = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.4, radius: 0.5, threshold: 0.7 },
    onEnter(t) { t0 = t; },
    update(t, dt, pointer) {
      if (t0 === null) t0 = t;
      const tt = t - t0;
      for (const p of plants) {
        const g = smooth((tt - p.userData.delay) / 2.2);
        p.scale.set(Math.max(0.001, g), Math.max(0.001, g), Math.max(0.001, g));
        p.rotation.z = Math.sin(t * 1.2 + p.userData.ph) * 0.04 * g;
      }
      steams.forEach((s) => s.userData.update(dt, t));
      dust.userData.update(dt, t, 0.3);
      const a = t * 0.03 + pointer.x * 0.35;
      const cx = Math.sin(a) * 4, cz = 9 + Math.cos(a) * 1;
      camera.position.set(cx, h(cx, cz) + 1.6 + pointer.y * 1, cz);
      camera.lookAt(look.set(0, 0.8, 0));
      camera.rotateY(-0.28);
    },
  };
}
