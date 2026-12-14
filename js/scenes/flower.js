// Chapter 7: a flower opens at golden hour; bees visit; a meadow of small flowers and grass sways.
import * as THREE from 'three';
import { makeGround, fbm, rng, makeParticles, skyDome, smooth, dotTexture } from '../lib.js';
import { petalGeometry, bladeGeometry, paintGradient } from '../plants.js';

// Grass/flower sway via a tiny vertex-shader patch on standard material (instanced)
function swayMaterial(base) {
  const m = new THREE.MeshStandardMaterial(base);
  const uniforms = { uTime: { value: 0 } };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
       #else
         vec3 ip = vec3(0.0);
       #endif
       float k = max(position.y, 0.0);
       float w = sin(uTime * 1.7 + ip.x * 0.35 + ip.z * 0.2) * 0.5 + sin(uTime * 3.1 + ip.x) * 0.15;
       transformed.x += w * k * k * 0.35;
       transformed.z += w * k * k * 0.12;`,
    );
  };
  m.userData.uniforms = uniforms;
  return m;
}

export function create() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf0c89a, 12, 90);
  scene.add(skyDome(0x5a7fc0, 0xffc890));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 500);
  scene.add(new THREE.HemisphereLight(0xffe9d0, 0x3a4020, 1.0));
  const sun = new THREE.DirectionalLight(0xffc07a, 3.0);
  sun.position.set(-20, 10, -15);
  scene.add(sun);
  const front = new THREE.DirectionalLight(0xfff0e0, 1.8);
  front.position.set(6, 10, 18);
  scene.add(front);
  const rim = new THREE.DirectionalLight(0xffa0c0, 1.2);
  rim.position.set(10, 5, -20);
  scene.add(rim);
  const r = rng(99);

  const h = (x, z) => fbm(x * 0.04, z * 0.04) * (0.6 + THREE.MathUtils.smoothstep(Math.hypot(x, z), 15, 60) * 6);
  scene.add(makeGround({
    size: 220, seg: 160, heightFn: h,
    colorFn: (x, z, y, c) => c.setHSL(0.22 + fbm(x * 0.1, z * 0.1) * 0.04, 0.5, 0.26 + fbm(x * 0.4, z * 0.4) * 0.05),
  }));

  // ---- grass ----
  const blade = bladeGeometry(0.9, 0.06);
  const grassMat = swayMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 });
  const nGrass = 9000;
  const grass = new THREE.InstancedMesh(blade, grassMat, nGrass);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < nGrass; i++) {
    const x = (r() - 0.5) * 40, z = (r() - 0.5) * 34 - 6;
    e.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3);
    q.setFromEuler(e);
    const s = 0.5 + r() * 0.9;
    m4.compose(pv.set(x, h(x, z), z), q, sv.set(s, s * (0.8 + r() * 0.6), s));
    grass.setMatrixAt(i, m4);
    col.setHSL(0.22 + r() * 0.08, 0.55, 0.28 + r() * 0.18);
    grass.setColorAt(i, col);
  }
  scene.add(grass);

  // ---- small meadow flowers (instanced heads on stems) ----
  const nF = 900;
  const stemGeo = new THREE.CylinderGeometry(0.01, 0.012, 1, 4);
  stemGeo.translate(0, 0.5, 0);
  const stems = new THREE.InstancedMesh(stemGeo, swayMaterial({ color: 0x4a7a2a }), nF);
  const headGeo = new THREE.CircleGeometry(0.11, 7);
  headGeo.rotateX(-Math.PI / 2);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, emissive: 0x111111 }), nF);
  const palette = [0xff6fa0, 0xffd84a, 0xffffff, 0xb07aff, 0xff8a4a, 0x7ac8ff];
  const fInfo = [];
  for (let i = 0; i < nF; i++) {
    const x = (r() - 0.5) * 40, z = (r() - 0.5) * 34 - 6;
    const hh = 0.5 + r() * 0.7;
    m4.compose(pv.set(x, h(x, z), z), q.identity(), sv.set(1, hh, 1));
    stems.setMatrixAt(i, m4);
    fInfo.push({ x, z, y: h(x, z) + hh, ph: r() * 6 });
    heads.setColorAt(i, col.set(palette[Math.floor(r() * palette.length)]));
  }
  scene.add(stems, heads);

  // ---- hero flower ----
  const flower = new THREE.Group();
  flower.position.set(0, h(0, 2) + 0.0, 2);
  scene.add(flower);
  const stemCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 1.0, 0), new THREE.Vector3(-0.05, 2.0, 0.05), new THREE.Vector3(0, 2.8, 0)]);
  flower.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 30, 0.05, 8, false), new THREE.MeshStandardMaterial({ color: 0x3f7a2a, roughness: 0.6 })));
  // leaves on stem
  for (const [y, yaw] of [[0.9, 0], [1.5, 2.6]]) {
    const lg = petalGeometry(1.0, 0.35, 0.15, 0.3);
    paintGradient(lg, 0x2f6a24, 0x6ab04a);
    const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }));
    lm.position.y = y;
    lm.rotation.set(0, yaw, -1.0);
    flower.add(lm);
  }
  const headPos = new THREE.Vector3(0, 2.8, 0);
  const head = new THREE.Group();
  head.position.copy(headPos);
  flower.add(head);
  // sepals
  const sepals = [];
  for (let i = 0; i < 5; i++) {
    const g = petalGeometry(0.5, 0.25, 0.3, 0.1);
    paintGradient(g, 0x3a7a2a, 0x7ab04a);
    const piv = new THREE.Group();
    piv.rotation.y = (i / 5) * Math.PI * 2 + 0.3;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    piv.add(m);
    head.add(piv);
    sepals.push(m);
  }
  // two whorls of petals
  const petals = [];
  const whorl = (n, len, wid, offset, c0, c1, closedTilt, openTilt) => {
    for (let i = 0; i < n; i++) {
      const g = petalGeometry(len, wid, 0.35, 0.25);
      paintGradient(g, c0, c1);
      const piv = new THREE.Group();
      piv.rotation.y = (i / n) * Math.PI * 2 + offset;
      const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(0xffd0e0), emissive: 0x200810 }));
      piv.add(m);
      head.add(piv);
      petals.push({ m, closedTilt, openTilt });
    }
  };
  whorl(6, 1.25, 0.62, 0, 0xffe8f0, 0xff3d7a, 0.12, 1.25);
  whorl(6, 1.0, 0.55, Math.PI / 6, 0xfff4f6, 0xff6f9a, 0.05, 0.85);
  // stamens with glowing anthers
  const anthers = [];
  const anthMat = new THREE.MeshStandardMaterial({ color: 0xffd040, emissive: 0xffa000, emissiveIntensity: 1.6 });
  const filMat = new THREE.MeshStandardMaterial({ color: 0xfff0c0 });
  for (let i = 0; i < 18; i++) {
    const piv = new THREE.Group();
    piv.rotation.y = (i / 18) * Math.PI * 2;
    const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.5, 4), filMat);
    fil.position.y = 0.25;
    const an = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.06, 4, 6), anthMat);
    an.position.y = 0.52;
    const arm = new THREE.Group();
    arm.add(fil, an);
    piv.add(arm);
    head.add(piv);
    anthers.push(arm);
  }
  // pistil
  const pistil = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x9ad04a, emissive: 0x204000 }));
  pistil.position.y = 0.27;
  head.add(pistil);
  const stigma = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd8f070, emissive: 0x6a8a00, emissiveIntensity: 0.8 }));
  stigma.position.y = 0.58;
  head.add(stigma);

  // pollen sparkles from the flower
  const pollen = makeParticles({ count: 220, box: [2, 2.5, 2], center: [0, flower.position.y + 3.6, 2], color: 0xffd860, size: 0.05, opacity: 0.9, velocity: (rr) => [(rr() - 0.5) * 0.3, 0.2 + rr() * 0.3, (rr() - 0.5) * 0.3] });
  scene.add(pollen);
  // drifting light motes in the air
  const motes = makeParticles({ count: 500, box: [50, 10, 40], center: [0, 4, -6], color: 0xfff0c0, size: 0.06, opacity: 0.5, velocity: (rr) => [0.3 + rr() * 0.2, (rr() - 0.5) * 0.1, (rr() - 0.5) * 0.2] });
  scene.add(motes);

  // ---- bees ----
  const bees = [];
  const beeBody = new THREE.CapsuleGeometry(0.06, 0.12, 4, 8);
  beeBody.rotateX(Math.PI / 2);
  // stripes via vertex colors
  {
    const p = beeBody.attributes.position;
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const stripe = Math.sin(p.getZ(i) * 55) > 0.2;
      const cc = stripe ? [0.08, 0.06, 0.02] : [0.95, 0.72, 0.1];
      c.set(cc, i * 3);
    }
    beeBody.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  const beeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  const wingGeo = new THREE.CircleGeometry(0.08, 10);
  wingGeo.scale(1, 0.5, 1);
  wingGeo.translate(0.07, 0, 0);
  const bWingMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, emissive: 0x334455 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(beeBody, beeMat));
    const ws = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, bWingMat);
      w.rotation.x = -Math.PI / 2;
      w.scale.x = s;
      w.position.y = 0.05;
      b.add(w);
      ws.push({ w, s });
    }
    b.userData = { ws, ph: i * 1.7, rad: 1.1 + i * 0.35, speed: 0.7 + r() * 0.5, hy: 0.2 + r() * 0.6 };
    scene.add(b);
    bees.push(b);
  }

  let t0 = null;
  const look = new THREE.Vector3();
  const bp = new THREE.Vector3(), bn = new THREE.Vector3();
  const flowerTop = new THREE.Vector3();
  return {
    scene, camera,
    bloom: { strength: 0.55, radius: 0.6, threshold: 0.65 },
    onEnter(t) { t0 = t; },
    update(t, dt, pointer) {
      if (t0 === null) t0 = t;
      const tt = t - t0;
      grassMat.userData.uniforms.uTime.value = t;
      stems.material.userData.uniforms.uTime.value = t;
      // heads follow stem sway (same formula as shader)
      for (let i = 0; i < nF; i++) {
        const f = fInfo[i];
        const w = Math.sin(t * 1.7 + f.x * 0.35 + f.z * 0.2) * 0.5 + Math.sin(t * 3.1 + f.x) * 0.15;
        m4.compose(pv.set(f.x + w * 0.35, f.y, f.z + w * 0.12), q.identity(), sv.setScalar(1));
        heads.setMatrixAt(i, m4);
      }
      heads.instanceMatrix.needsUpdate = true;

      // bloom cycle: bud -> open (6s) -> hold -> slowly close (loop 20s)
      const cyc = (tt % 20) / 20;
      const open = smooth(cyc / 0.3) * (1 - smooth((cyc - 0.88) / 0.12));
      petals.forEach(({ m, closedTilt, openTilt }) => { m.rotation.x = THREE.MathUtils.lerp(closedTilt, openTilt, open); });
      sepals.forEach((m) => { m.rotation.x = THREE.MathUtils.lerp(0.25, 1.9, open); });
      anthers.forEach((a) => { a.rotation.x = THREE.MathUtils.lerp(0.05, 0.6, open); a.scale.setScalar(0.3 + open * 0.7); });
      head.rotation.y = t * 0.08;
      flower.rotation.z = Math.sin(t * 0.8) * 0.02;
      anthMat.emissiveIntensity = 0.6 + open * 1.4;
      pollen.visible = open > 0.6;
      pollen.userData.update(dt, t, 0.2);
      motes.userData.update(dt, t, 0.1);

      head.getWorldPosition(flowerTop);
      bees.forEach((b) => {
        const u = b.userData;
        const k = t * u.speed + u.ph;
        const path = (kk) => bp.set(flowerTop.x + Math.cos(kk) * u.rad, flowerTop.y + u.hy + Math.sin(kk * 2.3) * 0.25, flowerTop.z + Math.sin(kk) * u.rad * 0.8);
        bn.copy(path(k + 0.05));
        b.position.copy(path(k));
        b.lookAt(bn);
        u.ws.forEach(({ w, s }) => { w.rotation.y = s * Math.sin(t * 60) * 0.6; });
      });

      const a = Math.sin(t * 0.05) * 0.35 + pointer.x * 0.45;
      camera.position.set(Math.sin(a) * 6, flowerTop.y + 2.2 + pointer.y * 1.2, 2 + Math.cos(a) * 6);
      camera.lookAt(look.set(0, flowerTop.y - 0.6, 2));
      camera.rotateY(0.3);
    },
  };
}
