// Chapter 1: shallow Archean sea with stromatolites breathing out oxygen bubbles.
import * as THREE from 'three';
import { makeGround, fbm, noise2, rng, makeParticles, dotTexture } from '../lib.js';

export function create() {
  const scene = new THREE.Scene();
  const water = new THREE.Color(0x0c4a52);
  scene.background = water;
  scene.fog = new THREE.FogExp2(0x0c4a52, 0.038);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);

  scene.add(new THREE.HemisphereLight(0x9fe8e0, 0x1a2a20, 0.8));
  const sun = new THREE.DirectionalLight(0xcff8ff, 2.0);
  sun.position.set(10, 40, 5);
  scene.add(sun);

  const ground = makeGround({
    size: 140, seg: 180,
    heightFn: (x, z) => fbm(x * 0.05, z * 0.05) * 2.2 + noise2(x * 0.6, z * 0.6) * 0.08,
    colorFn: (x, z, y, c) => c.setHSL(0.11, 0.35, 0.32 + fbm(x * 0.2, z * 0.2) * 0.08 + y * 0.02),
  });
  scene.add(ground);

  // stromatolite domes: noisy hemispheres with banded layers (vertex colors)
  const r = rng(21);
  const domeGeo = (seed) => {
    const g = new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + fbm(x * 2 + seed, z * 2 + y * 2) * 0.18;
      p.setXYZ(i, x * n, y * n * 0.9, z * n);
      const band = 0.5 + 0.5 * Math.sin(y * 34 + fbm(x * 3, z * 3) * 4);
      c.setHSL(0.09 + band * 0.02, 0.32, 0.30 + band * 0.18);
      // living green-blue mat on top
      const top = THREE.MathUtils.smoothstep(y, 0.7, 0.95);
      c.lerp(new THREE.Color(0x2f6e4e), top * 0.85);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const domeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const domes = [];
  const geos = [0, 1, 2, 3].map((s) => domeGeo(s * 5.3));
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = 3 + Math.pow(r(), 0.7) * 32;
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 6;
    const s = 0.6 + r() * 1.6;
    const m = new THREE.Mesh(geos[i % 4], domeMat);
    const y = fbm(x * 0.05, z * 0.05) * 2.2;
    m.position.set(x, y - 0.15, z);
    m.scale.set(s * (1 + r() * 0.4), s * (0.6 + r() * 0.9), s * (1 + r() * 0.4));
    m.rotation.y = r() * 6;
    scene.add(m);
    domes.push(m);
  }

  // oxygen bubbles rising from dome tops
  const bubbleCount = 600;
  const bp = new Float32Array(bubbleCount * 3);
  const bs = new Float32Array(bubbleCount);
  const origin = [];
  for (let i = 0; i < bubbleCount; i++) {
    const d = domes[i % domes.length];
    const top = d.position.clone().add(new THREE.Vector3((r() - 0.5) * d.scale.x, d.scale.y * 0.8, (r() - 0.5) * d.scale.z));
    origin.push(top);
    bp.set([top.x, top.y + r() * 14, top.z], i * 3);
    bs[i] = 0.6 + r() * 1.4;
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const bubbles = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xe8fffb, size: 0.18, map: dotTexture(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  bubbles.frustumCulled = false;
  scene.add(bubbles);

  // light shafts from the surface
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0x9ff5ff, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide });
  const shafts = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const g = new THREE.CylinderGeometry(0.2 + r() * 0.5, 0.9 + r() * 1.4, 40, 12, 1, true);
    const m = new THREE.Mesh(g, shaftMat.clone());
    m.position.set((r() - 0.5) * 50, 18, -14 - r() * 30);
    m.rotation.z = 0.25 + (r() - 0.5) * 0.1;
    m.rotation.x = (r() - 0.5) * 0.15;
    m.userData.phase = r() * 10;
    shafts.add(m);
  }
  scene.add(shafts);

  // drifting plankton specks
  const plankton = makeParticles({ count: 900, box: [70, 22, 60], center: [0, 9, -6], color: 0x9ff0c8, size: 0.06, opacity: 0.6, velocity: (rr) => [(rr() - 0.5) * 0.2, (rr() - 0.4) * 0.15, (rr() - 0.5) * 0.2] });
  scene.add(plankton);

  // water surface seen from below
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(300, 300, 1, 1), new THREE.MeshBasicMaterial({ color: 0x7ee8e8, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
  surf.rotation.x = Math.PI / 2;
  surf.position.y = 22;
  scene.add(surf);

  const look = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.7, radius: 0.7, threshold: 0.55 },
    exposure: 0.95,
    update(t, dt, pointer) {
      const p = bg.attributes.position.array;
      for (let i = 0; i < bubbleCount; i++) {
        const k = i * 3;
        p[k + 1] += bs[i] * dt * 1.4;
        p[k] += Math.sin(t * 2 + i) * dt * 0.15;
        if (p[k + 1] > 21.5) { p[k] = origin[i].x; p[k + 1] = origin[i].y; p[k + 2] = origin[i].z; }
      }
      bg.attributes.position.needsUpdate = true;
      shafts.children.forEach((s) => { s.material.opacity = 0.02 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.6 + s.userData.phase)); });
      plankton.userData.update(dt, t, 0.1);
      const a = t * 0.04 + pointer.x * 0.35;
      camera.position.set(Math.sin(a) * 16, 4.5 + pointer.y * 2, Math.cos(a) * 16 - 4);
      camera.lookAt(look.set(0, 2.2, -6));
    },
  };
}
