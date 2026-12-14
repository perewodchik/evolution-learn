// Chapter 2: a host cell engulfs a cyanobacterium (which becomes a chloroplast); Volvox colonies and Spirogyra drift around.
import * as THREE from 'three';
import { fresnelMaterial, rng, makeParticles, smooth } from '../lib.js';

export function create() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x031418);
  scene.fog = new THREE.FogExp2(0x041c20, 0.03);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0x8ffcff, 0x0a1a10, 1.0));
  const key = new THREE.PointLight(0xbfffe0, 60, 60);
  key.position.set(6, 8, 10);
  scene.add(key);
  const r = rng(33);

  // ---- host cell ----
  const host = new THREE.Group();
  scene.add(host);
  const membrane = new THREE.Mesh(new THREE.SphereGeometry(5, 64, 48), fresnelMaterial({ color: 0x7affd8, power: 2.6, intensity: 0.55, base: 0.015 }));
  host.add(membrane);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(4.9, 48, 32), new THREE.MeshStandardMaterial({ color: 0x0c3a3a, transparent: true, opacity: 0.18, roughness: 0.2, depthWrite: false }));
  host.add(inner);
  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(1.4, 40, 30), new THREE.MeshStandardMaterial({ color: 0x8a6bd8, emissive: 0x2a1460, roughness: 0.4, transparent: true, opacity: 0.85 }));
  nucleus.position.set(-1.2, 0.4, 0.3);
  host.add(nucleus);
  const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), new THREE.MeshStandardMaterial({ color: 0xd3b0ff, emissive: 0x6a3ac0, emissiveIntensity: 0.8 }));
  nucleolus.position.copy(nucleus.position).add(new THREE.Vector3(0.3, 0.2, 0.6));
  host.add(nucleolus);

  // existing chloroplasts (already-tamed ancestors) orbiting slowly
  const chloroGeo = new THREE.CapsuleGeometry(0.35, 0.8, 6, 12);
  const chloroMat = new THREE.MeshStandardMaterial({ color: 0x3fcf5a, emissive: 0x0f5a18, emissiveIntensity: 0.9, roughness: 0.4 });
  const chloros = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(chloroGeo, chloroMat);
    const a = (i / 7) * Math.PI * 2;
    m.userData = { a, rad: 2.8 + r() * 0.8, y: (r() - 0.5) * 3, s: 0.15 + r() * 0.1 };
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    host.add(m);
    chloros.push(m);
  }
  // cytoplasm granules
  const gran = makeParticles({ count: 260, box: [7, 7, 7], center: [0, 0, 0], color: 0xa8ffe0, size: 0.07, opacity: 0.5, velocity: (rr) => [(rr() - 0.5) * 0.3, (rr() - 0.5) * 0.3, (rr() - 0.5) * 0.3] });
  host.add(gran);

  // ---- incoming cyanobacterium ----
  const bact = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 8, 16), new THREE.MeshStandardMaterial({ color: 0x2aa6a0, emissive: 0x0a4a48, emissiveIntensity: 1.0, roughness: 0.35 }));
  scene.add(bact);
  const vesicle = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 24), fresnelMaterial({ color: 0x9fffe0, power: 2.2, intensity: 0.6 }));
  scene.add(vesicle);
  const cyanC = new THREE.Color(0x2aa6a0), greenC = new THREE.Color(0x3fcf5a);
  const cyanE = new THREE.Color(0x0a4a48), greenE = new THREE.Color(0x0f5a18);

  // ---- Volvox colonies ----
  const volvoxes = [];
  const makeVolvox = (radius, cells) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 30), fresnelMaterial({ color: 0x5cff8a, power: 2.8, intensity: 0.5, base: 0.01 })));
    const dot = new THREE.SphereGeometry(radius * 0.035, 6, 4);
    const inst = new THREE.InstancedMesh(dot, new THREE.MeshStandardMaterial({ color: 0x6dff6a, emissive: 0x2bb02a, emissiveIntensity: 1.2 }), cells);
    const m = new THREE.Matrix4();
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < cells; i++) {
      const y = 1 - (i / (cells - 1)) * 2;
      const rr = Math.sqrt(1 - y * y);
      const th = golden * i;
      m.makeTranslation(Math.cos(th) * rr * radius, y * radius, Math.sin(th) * rr * radius);
      inst.setMatrixAt(i, m);
    }
    g.add(inst);
    // daughter colonies
    for (let k = 0; k < 4; k++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3fbf4a, emissive: 0x1a6a20, emissiveIntensity: 0.8 }));
      d.position.set((r() - 0.5) * radius, (r() - 0.5) * radius, (r() - 0.5) * radius).multiplyScalar(0.9);
      g.add(d);
    }
    return g;
  };
  for (let i = 0; i < 6; i++) {
    const v = makeVolvox(1.2 + r() * 1.6, 500);
    v.position.set((r() - 0.5) * 50, (r() - 0.5) * 20, -10 - r() * 30);
    v.userData = { spin: 0.2 + r() * 0.4, drift: new THREE.Vector3((r() - 0.5) * 0.3, (r() - 0.5) * 0.2, 0) };
    scene.add(v);
    volvoxes.push(v);
  }

  // ---- Spirogyra filaments: transparent cylinder cells with a spiral chloroplast ribbon ----
  const spiros = [];
  const makeSpiro = (cells) => {
    const g = new THREE.Group();
    const cellLen = 1.6, rad = 0.35;
    const wall = fresnelMaterial({ color: 0x8affc0, power: 2.2, intensity: 0.35, base: 0.01 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x4bd64f, emissive: 0x1a6a1a, emissiveIntensity: 0.8, roughness: 0.4 });
    for (let c = 0; c < cells; c++) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, cellLen * 0.98, 20, 1, true), wall);
      cyl.position.y = c * cellLen;
      g.add(cyl);
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const a = t * Math.PI * 2 * 2.5;
        pts.push(new THREE.Vector3(Math.cos(a) * rad * 0.8, (t - 0.5) * cellLen * 0.95, Math.sin(a) * rad * 0.8));
      }
      const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.06, 5, false), ribbonMat);
      rib.position.y = c * cellLen;
      g.add(rib);
    }
    return g;
  };
  for (let i = 0; i < 4; i++) {
    const s = makeSpiro(8 + Math.floor(r() * 6));
    s.position.set((r() - 0.5) * 40, -12 + r() * 4, -8 - r() * 20);
    s.rotation.set(r() * 0.8, r() * 3, 0.6 + r() * 0.8);
    s.userData.spin = (r() - 0.5) * 0.1;
    scene.add(s);
    spiros.push(s);
  }

  const motes = makeParticles({ count: 700, box: [80, 40, 60], center: [0, 0, -10], color: 0x7fffd0, size: 0.08, opacity: 0.45, velocity: (rr) => [(rr() - 0.5) * 0.2, (rr() - 0.5) * 0.2, (rr() - 0.5) * 0.2] });
  scene.add(motes);

  const start = new THREE.Vector3(9, 1.5, 4), inside = new THREE.Vector3(1.6, -0.8, 1.2);
  const look = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.65, radius: 0.5, threshold: 0.45 },
    update(t, dt, pointer) {
      // 14-second engulfment loop
      const cyc = (t % 14) / 14;
      const approach = smooth(cyc / 0.45);
      const tame = smooth((cyc - 0.5) / 0.3);
      const pos = start.clone().lerp(inside, approach);
      bact.position.copy(pos);
      bact.rotation.set(t * 0.3, t * 0.2, 0.6);
      vesicle.position.copy(pos);
      vesicle.scale.setScalar(THREE.MathUtils.lerp(0.001, 1.2, smooth((cyc - 0.25) / 0.2)) * (1 - smooth((cyc - 0.85) / 0.1)) + 0.001);
      bact.material.color.copy(cyanC).lerp(greenC, tame);
      bact.material.emissive.copy(cyanE).lerp(greenE, tame);
      bact.scale.setScalar(1 - tame * 0.2);
      // membrane bulges toward the incoming bacterium
      membrane.scale.setScalar(1 + Math.sin(cyc * Math.PI) * 0.03);

      chloros.forEach((c) => {
        const u = c.userData;
        u.a += dt * u.s;
        c.position.set(Math.cos(u.a) * u.rad, u.y + Math.sin(u.a * 2) * 0.3, Math.sin(u.a) * u.rad);
        c.rotation.x += dt * 0.3;
      });
      gran.userData.update(dt, t);
      host.rotation.y = Math.sin(t * 0.1) * 0.2;
      volvoxes.forEach((v) => {
        v.rotation.y += dt * v.userData.spin;
        v.rotation.x += dt * v.userData.spin * 0.4;
        v.position.addScaledVector(v.userData.drift, dt);
        if (v.position.x > 30) v.position.x = -30; else if (v.position.x < -30) v.position.x = 30;
      });
      spiros.forEach((s) => { s.rotation.y += dt * s.userData.spin; });
      motes.userData.update(dt, t);
      camera.position.set(2 + pointer.x * 4, 2 + pointer.y * 3, 19);
      camera.lookAt(look.set(0, 0, 0));
      camera.rotateY(-0.32);
    },
  };
}
