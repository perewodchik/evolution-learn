// Chapter 3: Ordovician shore. Bare rock, mist, the first green carpets of moss-like plants releasing spores.
import * as THREE from 'three';
import { makeGround, fbm, noise2, rng, makeParticles, skyDome, dotTexture } from '../lib.js';
import { mossClump, vertexMat, merge, paint, leafMat } from '../plants.js';

export function create() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xb9c3bd, 8, 70);
  scene.add(skyDome(0x5d7a8a, 0xd6d8cc));
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
  scene.add(new THREE.HemisphereLight(0xdfe8e8, 0x3a3028, 1.1));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.4);
  sun.position.set(-20, 18, 10);
  scene.add(sun);
  const r = rng(44);

  const h = (x, z) => {
    const d = Math.hypot(x, z);
    const far = THREE.MathUtils.smoothstep(d, 8, 30);
    return fbm(x * 0.08, z * 0.08) * (0.6 + far * 4) + Math.max(0, fbm(x * 0.3 + 5, z * 0.3)) * 0.35;
  };
  const ground = makeGround({
    size: 120, seg: 200, heightFn: h,
    colorFn: (x, z, y, c) => {
      const n = fbm(x * 0.4, z * 0.4);
      c.setHSL(0.07 + n * 0.02, 0.12, 0.30 + n * 0.12 + y * 0.03);
    },
  });
  scene.add(ground);

  // sea in the distance
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshStandardMaterial({ color: 0x5f8f96, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.4, -110);
  scene.add(sea);

  // moss clumps on the ground near the camera
  const clumpMat = vertexMat({ roughness: 0.9 });
  const spots = [];
  for (let i = 0; i < 55; i++) {
    const x = (r() - 0.5) * 16, z = (r() - 0.5) * 12 + 2;
    const rad = 0.3 + r() * 0.9;
    const m = new THREE.Mesh(mossClump(i + 1, rad, Math.floor(60 + rad * 140), r() < 0.25 ? 0x7a9a3a : 0x3f8a3a), clumpMat);
    m.position.set(x, h(x, z) - 0.02, z);
    scene.add(m);
    spots.push({ x, z, rad, y: h(x, z) });
  }

  // liverwort thalli (Marchantia-like flat lobes) with little umbrellas
  const thalli = [];
  for (let i = 0; i < 18; i++) {
    const s = spots[Math.floor(r() * spots.length)];
    const shape = new THREE.Shape();
    const L = 0.35 + r() * 0.2;
    shape.moveTo(0, 0);
    shape.bezierCurveTo(L * 0.5, L * 0.3, L * 0.6, L * 0.9, L * 0.15, L);
    shape.lineTo(0, L * 0.8);
    shape.lineTo(-L * 0.15, L);
    shape.bezierCurveTo(-L * 0.6, L * 0.9, -L * 0.5, L * 0.3, 0, 0);
    for (let k = 0; k < 3; k++) {
      const g = new THREE.ShapeGeometry(shape, 6);
      g.rotateX(-Math.PI / 2 + 0.15);
      g.rotateY(k * 2.1 + r());
      g.translate(s.x + (r() - 0.5) * 0.8, s.y + 0.03, s.z + (r() - 0.5) * 0.8);
      thalli.push(paint(g, 0x5aa04a, 0.12, i * 10 + k));
    }
    // umbrella (archegoniophore)
    const p = new THREE.Vector3(s.x + (r() - 0.5) * 0.6, s.y, s.z + (r() - 0.5) * 0.6);
    const stalk = new THREE.CylinderGeometry(0.012, 0.015, 0.25, 4);
    stalk.translate(p.x, p.y + 0.125, p.z);
    thalli.push(paint(stalk, 0x8a9a5a));
    const cap = new THREE.ConeGeometry(0.07, 0.04, 8);
    cap.translate(p.x, p.y + 0.27, p.z);
    thalli.push(paint(cap, 0x9ab25a));
  }
  scene.add(new THREE.Mesh(merge(thalli), leafMat()));

  // sporophytes: seta (stalk) + capsule, instanced so they can sway
  const N = 420;
  const setaGeo = new THREE.CylinderGeometry(0.006, 0.009, 1, 4);
  setaGeo.translate(0, 0.5, 0);
  const capGeo = new THREE.SphereGeometry(1, 8, 6);
  capGeo.scale(0.03, 0.06, 0.03);
  const setae = new THREE.InstancedMesh(setaGeo, new THREE.MeshStandardMaterial({ color: 0xb4632e, roughness: 0.6 }), N);
  const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: 0xc98a40, emissive: 0x3a1a00, roughness: 0.5 }), N);
  const spo = [];
  for (let i = 0; i < N; i++) {
    const s = spots[i % spots.length];
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * s.rad * 0.85;
    spo.push({ x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d, y: s.y + 0.15, h: 0.25 + r() * 0.25, ph: r() * 6, lean: (r() - 0.5) * 0.3 });
  }
  scene.add(setae, caps);

  // spore puffs
  const sporeCount = 700;
  const sp = new Float32Array(sporeCount * 3), sv = new Float32Array(sporeCount * 3), life = new Float32Array(sporeCount);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const spores = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffd98a, size: 0.05, map: dotTexture(), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  spores.frustumCulled = false;
  scene.add(spores);
  const respawn = (i) => {
    const s = spo[Math.floor(r() * N)];
    sp[i * 3] = s.x; sp[i * 3 + 1] = s.y + s.h + 0.06; sp[i * 3 + 2] = s.z;
    sv[i * 3] = 0.25 + r() * 0.3; sv[i * 3 + 1] = 0.08 + r() * 0.25; sv[i * 3 + 2] = (r() - 0.5) * 0.3;
    life[i] = r() * 6;
  };
  for (let i = 0; i < sporeCount; i++) respawn(i);

  // drifting mist
  const mist = makeParticles({ count: 160, box: [80, 4, 60], center: [0, 1.5, -10], color: 0xffffff, size: 6, opacity: 0.05, additive: false, velocity: (rr) => [0.3 + rr() * 0.3, 0, 0] });
  scene.add(mist);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  const look = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.35, radius: 0.5, threshold: 0.75 },
    update(t, dt, pointer) {
      for (let i = 0; i < N; i++) {
        const s = spo[i];
        const sw = Math.sin(t * 1.6 + s.ph + s.x * 0.5) * 0.12 + noise2(t * 0.3, s.x) * 0.05;
        e.set(s.lean + sw * 0.4, 0, sw + 0.1);
        q.setFromEuler(e);
        sc.set(1, s.h, 1);
        pv.set(s.x, s.y, s.z);
        m4.compose(pv, q, sc);
        setae.setMatrixAt(i, m4);
        // capsule at the stalk tip
        const tip = new THREE.Vector3(0, s.h, 0).applyQuaternion(q).add(pv);
        m4.compose(tip, q, sc.set(1, 1, 1));
        caps.setMatrixAt(i, m4);
      }
      setae.instanceMatrix.needsUpdate = true;
      caps.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < sporeCount; i++) {
        life[i] += dt;
        if (life[i] > 6) { respawn(i); life[i] = 0; continue; }
        sp[i * 3] += sv[i * 3] * dt; sp[i * 3 + 1] += sv[i * 3 + 1] * dt; sp[i * 3 + 2] += sv[i * 3 + 2] * dt;
      }
      sg.attributes.position.needsUpdate = true;
      mist.userData.update(dt, t);
      const a = Math.sin(t * 0.05) * 0.5 + pointer.x * 0.4;
      const cx = Math.sin(a) * 6, cz = 6.5 + Math.cos(a) * 1.5;
      camera.position.set(cx, h(cx, cz) + 1.3 + pointer.y * 0.8, cz);
      camera.lookAt(look.set(0, h(0, 0) + 0.4, 0));
    },
  };
}
