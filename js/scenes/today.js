// Chapter 8: a rotating showcase with one living representative of each main plant group.
import * as THREE from 'three';
import { rng, makeParticles, fresnelMaterial } from '../lib.js';
import { mossClump, vertexMat, fern, horsetail, conifer, ginkgoTree, petalGeometry, paintGradient, bladeGeometry, cycad } from '../plants.js';

function simpleFlower(color = 0xff5f8f) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0x3f7a2a }));
  stem.position.y = 0.8;
  g.add(stem);
  const head = new THREE.Group();
  head.position.y = 1.6;
  g.add(head);
  for (let i = 0; i < 7; i++) {
    const pg = petalGeometry(0.55, 0.4, 0.3, 0.2);
    paintGradient(pg, 0xfff0f4, color);
    const piv = new THREE.Group();
    piv.rotation.y = (i / 7) * Math.PI * 2;
    const m = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }));
    m.rotation.x = 1.1;
    piv.add(m);
    head.add(piv);
  }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd040, emissive: 0xff9000, emissiveIntensity: 1.2 }));
  head.add(c);
  return g;
}

function lycopod(seed = 1) {
  // upright club-moss shoots: thin stems densely covered by tiny scale leaves
  const r = rng(seed);
  const g = new THREE.Group();
  const leafGeo = new THREE.ConeGeometry(0.03, 0.12, 3);
  const n = 7;
  const perShoot = 60;
  const inst = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0x5fae3f, roughness: 0.7 }), n * perShoot);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let k = 0;
  for (let s = 0; s < n; s++) {
    const bx = (r() - 0.5) * 0.7, bz = (r() - 0.5) * 0.7, H = 0.6 + r() * 0.5;
    for (let i = 0; i < perShoot; i++) {
      const f = i / perShoot;
      const a = i * 2.4;
      e.set(Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
      q.setFromEuler(e);
      m4.compose(new THREE.Vector3(bx + Math.cos(a) * 0.03, f * H, bz + Math.sin(a) * 0.03), q, new THREE.Vector3(1, 1, 1));
      inst.setMatrixAt(k++, m4);
    }
    // strobilus (spore cone) on top
    const cone = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.18, 4, 6), new THREE.MeshStandardMaterial({ color: 0xd8c060 }));
    cone.position.set(bx, H + 0.12, bz);
    g.add(cone);
  }
  g.add(inst);
  return g;
}

function grassTuft(seed = 1) {
  const r = rng(seed);
  const g = new THREE.Group();
  const blade = bladeGeometry(1.3, 0.07);
  const inst = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 70);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  for (let i = 0; i < 70; i++) {
    e.set((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6);
    q.setFromEuler(e);
    const s = 0.7 + r() * 0.6;
    m4.compose(new THREE.Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3), q, new THREE.Vector3(s, s, s));
    inst.setMatrixAt(i, m4);
    inst.setColorAt(i, col.setHSL(0.2 + r() * 0.06, 0.5, 0.35 + r() * 0.15));
  }
  g.add(inst);
  // seed heads (panicle)
  for (let i = 0; i < 4; i++) {
    const sh = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.25, 3, 5), new THREE.MeshStandardMaterial({ color: 0xd8c080 }));
    sh.position.set((r() - 0.5) * 0.3, 1.5 + r() * 0.3, (r() - 0.5) * 0.3);
    sh.rotation.z = (r() - 0.5) * 0.5;
    g.add(sh);
  }
  return g;
}

export function create() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060d0f);
  scene.fog = new THREE.Fog(0x060d0f, 25, 60);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0xdfffee, 0x1a2018, 0.9));
  const key = new THREE.SpotLight(0xfff4e0, 400, 60, 0.6, 0.5);
  key.position.set(4, 18, 10);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fd8ff, 0.8);
  fill.position.set(-10, 6, -8);
  scene.add(fill);

  const turntable = new THREE.Group();
  scene.add(turntable);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.3, 0.6, 96), new THREE.MeshStandardMaterial({ color: 0x1a2420, roughness: 0.6, metalness: 0.2 }));
  base.position.y = -0.3;
  turntable.add(base);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 0.05, 96), new THREE.MeshStandardMaterial({ color: 0x2a2418, roughness: 1 }));
  soil.position.y = 0.01;
  turntable.add(soil);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7de3a8, transparent: true, opacity: 0.6 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(7.15, 0.03, 8, 160), ringMat);
  rim.rotation.x = Math.PI / 2;
  turntable.add(rim);

  // group colors match the legend on the page
  const groups = [
    { c: 0x4cc38a, build: () => { const g = new THREE.Group(); const m = new THREE.Mesh(mossClump(5, 1.0, 380, 0x3f9a3a), vertexMat()); g.add(m); return g; } },
    { c: 0x7fbf5a, build: () => lycopod(3) },
    { c: 0x2e9e6a, build: () => { const g = new THREE.Group(); g.add(fern(7, 1.1)); const ht = horsetail(4, 1.4); ht.position.set(1.0, 0, 0.6); g.add(ht); return g; } },
    { c: 0xc9a24a, build: () => { const g = new THREE.Group(); const p = conifer(2, 3.4); p.position.x = -0.6; g.add(p); const gk = ginkgoTree(6, 2.8, 0x9ad04a); gk.position.set(1.4, 0, 0.6); g.add(gk); const cy = cycad(4, 0.6); cy.scale.setScalar(0.6); cy.position.set(0.4, 0, 1.6); g.add(cy); return g; } },
    { c: 0xe8789a, build: () => { const g = new THREE.Group(); const f1 = simpleFlower(0xff4f86); g.add(f1); const f2 = simpleFlower(0xffc23a); f2.position.set(0.8, 0, 0.5); f2.scale.setScalar(0.8); g.add(f2); const gt = grassTuft(2); gt.position.set(-0.9, 0, 0.4); g.add(gt); return g; } },
  ];
  const discs = [];
  groups.forEach((grp, i) => {
    const a = (i / groups.length) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.sin(a) * 4.5, 0, Math.cos(a) * 4.5);
    holder.scale.setScalar(1.25);
    holder.rotation.y = a;
    const obj = grp.build();
    holder.add(obj);
    const disc = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 64), new THREE.MeshBasicMaterial({ color: grp.c, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.05;
    holder.add(disc);
    discs.push(disc);
    turntable.add(holder);
  });

  // central "tree of life" pillar: a glowing seedling
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 24), fresnelMaterial({ color: 0x7de3a8, power: 2, intensity: 1.4, base: 0.1 }));
  core.position.y = 1.2;
  turntable.add(core);

  const motes = makeParticles({ count: 600, box: [24, 10, 24], center: [0, 4, 0], color: 0x9fffd0, size: 0.06, opacity: 0.6, velocity: (rr) => [(rr() - 0.5) * 0.2, 0.1 + rr() * 0.2, (rr() - 0.5) * 0.2] });
  scene.add(motes);

  const look = new THREE.Vector3(0, 1.4, 0);
  return {
    scene, camera,
    bloom: { strength: 0.6, radius: 0.55, threshold: 0.6 },
    update(t, dt, pointer) {
      turntable.rotation.y = t * 0.12 + pointer.x * 0.6;
      core.scale.setScalar(1 + Math.sin(t * 2) * 0.05);
      discs.forEach((d, i) => { d.material.opacity = 0.6 + 0.3 * Math.sin(t * 2 + i); });
      motes.userData.update(dt, t, 0.1);
      camera.position.set(0, 7.5 + pointer.y * 2, 19);
      camera.lookAt(look);
      camera.rotateY(-0.3);
    },
  };
}
