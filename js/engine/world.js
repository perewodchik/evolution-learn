// Everything around the plant: sky, sea, ground, ground cover, particles, light.
// All of it reads the same blended parameters, so the world changes with the plant.
import * as THREE from 'three';
import { rng, fbm, dotTexture } from '../lib.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export class World {
  constructor(scene) {
    this.scene = scene;
    scene.fog = new THREE.FogExp2(0x000000, 0.02);

    // sky
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uTop: { value: new THREE.Color() }, uBottom: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.6).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSun; uniform vec3 uSunDir; varying vec3 vP;
        void main(){ float h = smoothstep(-0.15, 0.7, vP.y); vec3 c = mix(uBottom, uTop, h);
        float s = max(dot(normalize(vP), uSunDir), 0.0); c += uSun * (pow(s, 64.0) * 1.5 + pow(s, 6.0) * 0.18);
        gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), this.skyMat);
    this.sky.renderOrder = -10;
    scene.add(this.sky);

    // ground
    const g = new THREE.PlaneGeometry(160, 160, 140, 140);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const d = Math.hypot(x, z);
      const hill = fbm(x * 0.04, z * 0.04) * 3.5 * Math.min(1, Math.max(0, (d - 9) / 25));
      const y = hill + fbm(x * 0.5, z * 0.5) * 0.06 - Math.max(0, d - 50) * 0.02;
      pos.setY(i, y);
      const n = 0.82 + fbm(x * 0.3 + 7, z * 0.3) * 0.25 + fbm(x * 2, z * 2) * 0.08;
      col[i * 3] = n; col[i * 3 + 1] = n; col[i * 3 + 2] = n;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.ground = new THREE.Mesh(g, this.groundMat);
    this.ground.receiveShadow = true;
    scene.add(this.ground);
    this.heightAt = (x, z) => {
      const d = Math.hypot(x, z);
      return fbm(x * 0.04, z * 0.04) * 3.5 * Math.min(1, Math.max(0, (d - 9) / 25));
    };

    // rocks for the barren land
    const r = rng(3);
    const rockGeo = new THREE.DodecahedronGeometry(1, 1);
    const rp = rockGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(rp, i);
      v.multiplyScalar(1 + fbm(v.x * 2, v.y * 2 + v.z) * 0.25);
      rp.setXYZ(i, v.x, v.y * 0.7, v.z);
    }
    rockGeo.computeVertexNormals();
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x7a6a5a, roughness: 0.9, flatShading: true });
    const rocks = this.rocks = new THREE.InstancedMesh(rockGeo, this.rockMat, 40);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2, d = 6 + r() * 30;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const sc = 0.3 + r() * r() * 1.8;
      p.set(x, this.heightAt(x, z) - sc * 0.2, z);
      q.setFromEuler(new THREE.Euler(r(), r() * 6, r()));
      s.set(sc, sc * (0.6 + r() * 0.5), sc);
      rocks.setMatrixAt(i, m.compose(p, q, s));
    }
    rocks.castShadow = true; rocks.receiveShadow = true;
    scene.add(rocks);

    // moss carpet: flattened blobs
    const mossGeo = new THREE.IcosahedronGeometry(1, 3);
    const mp = mossGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(mp, i);
      const bump = 1 + Math.abs(fbm(v.x * 4 + 3, v.z * 4 + v.y * 3)) * 0.5;
      mp.setXYZ(i, v.x * bump, Math.max(-0.2, v.y) * 0.45 * bump, v.z * bump);
    }
    mossGeo.computeVertexNormals();
    this.mossMat = new THREE.MeshStandardMaterial({ color: 0x3d6b2a, roughness: 1 });
    const nM = 2600;
    this.moss = new THREE.InstancedMesh(mossGeo, this.mossMat, nM);
    this.mossBase = [];
    const cl = [];
    for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2, d = 0.8 + Math.pow(r(), 1.5) * 34; cl.push([Math.cos(a) * d, Math.sin(a) * d]); }
    for (let i = 0; i < nM; i++) {
      const c = cl[i % cl.length];
      const x = c[0] + (r() - 0.5) * 1.2, z = c[1] + (r() - 0.5) * 1.2;
      this.mossBase.push([x, this.heightAt(x, z) - 0.02, z, 0.06 + r() * r() * 0.32, r()]);
      this.moss.setColorAt(i, new THREE.Color().setHSL(0.24 + r() * 0.06, 0.5, 0.75 + r() * 0.4));
    }
    this.moss.receiveShadow = true;
    scene.add(this.moss);

    // grass: thin blades that sway in the vertex shader
    const blade = new THREE.PlaneGeometry(0.06, 1, 1, 4);
    blade.translate(0, 0.5, 0);
    const bp = blade.attributes.position;
    for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - y * 0.9)); }
    this.grassMat = new THREE.MeshStandardMaterial({ color: 0x6f9a3a, roughness: 0.8, side: THREE.DoubleSide });
    this.grassMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 };
      this.grassShader = sh;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float sway = sin(uTime*1.6 + wp.x*0.35 + wp.z*0.2) * 0.25 + sin(uTime*3.1 + wp.x) * 0.06;
        transformed.x += sway * position.y * position.y;`);
    };
    const nG = 9000;
    this.grass = new THREE.InstancedMesh(blade, this.grassMat, nG);
    this.grassBase = [];
    for (let i = 0; i < nG; i++) {
      const a = r() * Math.PI * 2, d = 1.0 + Math.pow(r(), 0.6) * 30;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      this.grassBase.push([x, this.heightAt(x, z), z, 0.4 + r() * 0.8, r() * 6, r()]);
      const c = new THREE.Color().setHSL(0.2 + r() * 0.06, 0.45, 0.32 + r() * 0.15);
      this.grass.setColorAt(i, c);
    }
    this.grass.receiveShadow = true;
    scene.add(this.grass);
    this._lastCover = [-1, -1];

    // water surface seen from below or above
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x2e8d9a, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, emissive: 0x0d3a40 });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), this.waterMat);
    this.water.rotation.x = -Math.PI / 2;
    scene.add(this.water);

    // light shafts under water
    this.shaftMat = new THREE.MeshBasicMaterial({ color: 0xc8fff4, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.shafts = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.8, 40, 8, 1, true), this.shaftMat);
      sh.position.set((r() - 0.5) * 26, 16, (r() - 0.5) * 20 - 6);
      sh.rotation.z = 0.28; sh.rotation.x = 0.1;
      this.shafts.add(sh);
    }
    scene.add(this.shafts);

    // drifting particles: plankton, spores, pollen
    const nP = 900;
    const pp = new Float32Array(nP * 3);
    this.pvel = new Float32Array(nP * 3);
    for (let i = 0; i < nP; i++) {
      pp[i * 3] = (r() - 0.5) * 40; pp[i * 3 + 1] = r() * 16; pp[i * 3 + 2] = (r() - 0.5) * 30;
      this.pvel[i * 3] = 0.15 + r() * 0.2; this.pvel[i * 3 + 1] = (r() - 0.4) * 0.12; this.pvel[i * 3 + 2] = (r() - 0.5) * 0.1;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.pMat = new THREE.PointsMaterial({ size: 0.09, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 });
    this.points = new THREE.Points(pg, this.pMat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // light
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.position.set(14, 26, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 22; sc.bottom = -6; sc.near = 1; sc.far = 80;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.tmpC = new THREE.Color();
  }

  setCover(moss, grass, t) {
    // rebuild instance matrices only when the cover amount changes
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    if (Math.abs(moss - this._lastCover[0]) > 0.002) {
      this._lastCover[0] = moss;
      this.mossBase.forEach(([x, y, z, sz, rv], i) => {
        const k = clamp01((moss - rv * 0.7) / 0.3);
        p.set(x, y, z); s.setScalar(sz * k); q.identity();
        this.moss.setMatrixAt(i, m.compose(p, q, s));
      });
      this.moss.instanceMatrix.needsUpdate = true;
    }
    this.moss.visible = moss > 0.002;
    if (Math.abs(grass - this._lastCover[1]) > 0.002) {
      this._lastCover[1] = grass;
      this.grassBase.forEach(([x, y, z, h, rot, rv], i) => {
        const k = clamp01((grass - rv * 0.7) / 0.3);
        p.set(x, y, z); e.set((rv - 0.5) * 0.4, rot, (rv - 0.5) * 0.3); q.setFromEuler(e); const wk = k > 0.001 ? 1 : 0; s.set(wk, h * k * wk, wk);
        this.grass.setMatrixAt(i, m.compose(p, q, s));
      });
      this.grass.instanceMatrix.needsUpdate = true;
    }
    this.grass.visible = grass > 0.002;
    if (this.grassShader) this.grassShader.uniforms.uTime.value = t;
  }

  update(P, t, dt) {
    const c = this.tmpC;
    this.skyMat.uniforms.uTop.value.setRGB(...P.skyTop);
    this.skyMat.uniforms.uBottom.value.setRGB(...P.skyBottom);
    this.skyMat.uniforms.uSun.value.setRGB(...P.sunColor).multiplyScalar(P.sunGlow);
    if (this.scene.fog) { this.scene.fog.color.setRGB(...P.fogColor); this.scene.fog.density = P.fog; }
    this.groundMat.color.setRGB(...P.groundColor);
    this.rockMat.color.setRGB(...P.rockColor);
    this.mossMat.color.setRGB(...P.mossColor);
    this.water.position.y = P.water;
    // fade the surface out as it drains to the ground instead of switching it off
    const wo = Math.min(1, Math.max(0, (P.water + 1.5) / 4));
    this.waterMat.opacity = 0.55 * wo;
    this.water.visible = wo > 0.005;
    this.waterMat.color.setRGB(...P.waterColor);
    this.shaftMat.opacity = P.shafts * 0.03;
    this.shafts.visible = P.shafts > 0.01;
    this.shafts.children.forEach((s, i) => { s.scale.x = s.scale.z = 1 + Math.sin(t * 0.5 + i) * 0.25; });
    this.hemi.color.setRGB(...P.hemiSky);
    this.hemi.groundColor.setRGB(...P.hemiGround);
    this.hemi.intensity = P.hemi;
    this.sun.color.setRGB(...P.sunColor);
    this.sun.intensity = P.sunI;
    this.pMat.color.setRGB(...P.partColor);
    this.pMat.opacity = P.partOpacity;
    this.pMat.size = P.partSize;
    this.points.visible = P.partOpacity > 0.01;
    const a = this.points.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      a[i] += (this.pvel[i] * P.partSpeed + Math.sin(t * 0.7 + i) * 0.05) * dt;
      a[i + 1] += this.pvel[i + 1] * dt;
      a[i + 2] += this.pvel[i + 2] * dt;
      if (a[i] > 20) a[i] = -20;
      if (a[i + 1] > 16) a[i + 1] = 0; else if (a[i + 1] < 0) a[i + 1] = 16;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.setCover(P.coverMoss, P.coverGrass, t);
  }
}

export const WORLD_DEFAULTS = {
  skyTop: [0.05, 0.25, 0.3], skyBottom: [0.1, 0.4, 0.42], sunColor: [1, 0.95, 0.85], sunGlow: 0,
  fogColor: [0.05, 0.3, 0.33], fog: 0.035, groundColor: [0.75, 0.7, 0.55], rockColor: [0.45, 0.42, 0.38], mossColor: [0.24, 0.42, 0.16],
  water: 30, waterColor: [0.2, 0.55, 0.6], shafts: 1,
  hemiSky: [0.6, 0.9, 0.9], hemiGround: [0.15, 0.2, 0.18], hemi: 1.2, sunI: 1.6,
  partColor: [0.7, 1, 0.9], partOpacity: 0.5, partSize: 0.07, partSpeed: 0.4,
  coverMoss: 0, coverGrass: 0,
};
