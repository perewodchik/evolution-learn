// Shared helpers for all scenes: noise, seeded random, ground, glow materials, particles.
import * as THREE from 'three';

// ---------- seeded random ----------
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 2D value noise + fbm ----------
function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, oct = 4) {
  let a = 0.5, f = 1, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; }
  return s;
}

// ---------- ground ----------
// heightFn(x, z) -> y ; colorFn(x, z, y, color) fills a THREE.Color
export function makeGround({ size = 80, seg = 160, heightFn, colorFn, roughness = 0.95, metalness = 0 }) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightFn ? heightFn(x, z) : 0;
    pos.setY(i, y);
    if (colorFn) { colorFn(x, z, y, c); } else { c.set(0x555555); }
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- fresnel glow (cell membranes, atmospheres) ----------
export function fresnelMaterial({ color = 0x88ffcc, power = 2.5, intensity = 1.2, base = 0.04, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uIntensity: { value: intensity },
      uBase: { value: base },
    },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uPower; uniform float uIntensity; uniform float uBase;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
        float a = clamp(f * uIntensity + uBase, 0.0, 1.0);
        gl_FragColor = vec4(uColor * (0.6 + f * 1.4), a);
      }`,
    transparent: true,
    depthWrite: false,
    side,
    blending: THREE.AdditiveBlending,
  });
}

// ---------- soft round sprite texture for particles ----------
let _dotTex = null;
export function dotTexture() {
  if (_dotTex) return _dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  _dotTex = new THREE.CanvasTexture(c);
  _dotTex.colorSpace = THREE.SRGBColorSpace;
  return _dotTex;
}

// Particle cloud with per-particle velocities; update() moves and wraps them inside a box.
export function makeParticles({ count = 400, box = [40, 20, 40], center = [0, 10, 0], color = 0xffffff, size = 0.15, opacity = 0.8, velocity = () => [0, 0.2, 0], seed = 7, additive = true }) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = center[0] + (r() - 0.5) * box[0];
    pos[i * 3 + 1] = center[1] + (r() - 0.5) * box[1];
    pos[i * 3 + 2] = center[2] + (r() - 0.5) * box[2];
    const v = velocity(r);
    vel[i * 3] = v[0]; vel[i * 3 + 1] = v[1]; vel[i * 3 + 2] = v[2];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({
    color, size, map: dotTexture(), transparent: true, opacity, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  const half = box.map((b) => b / 2);
  pts.userData.update = (dt, t, wobble = 0) => {
    const p = g.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      p[k] += (vel[k] + Math.sin(t * 0.7 + i) * wobble) * dt;
      p[k + 1] += vel[k + 1] * dt;
      p[k + 2] += (vel[k + 2] + Math.cos(t * 0.6 + i * 1.3) * wobble) * dt;
      for (let a = 0; a < 3; a++) {
        const lo = center[a] - half[a], hi = center[a] + half[a];
        if (p[k + a] > hi) p[k + a] = lo; else if (p[k + a] < lo) p[k + a] = hi;
      }
    }
    g.attributes.position.needsUpdate = true;
  };
  return pts;
}

// ---------- sky dome with vertical gradient ----------
export function skyDome(top = 0x0b2233, bottom = 0x6aa6b8, radius = 400) {
  const g = new THREE.SphereGeometry(radius, 32, 16);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color(top) }, uBottom: { value: new THREE.Color(bottom) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vP;
      void main(){ float h = smoothstep(-0.1, 0.6, vP.y); gl_FragColor = vec4(mix(uBottom, uTop, h), 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = -10;
  return mesh;
}

// Standard light rig
export function lights(scene, { sky = 0xbfe6ff, ground = 0x2a2a20, hemi = 0.9, sun = 0xfff1d6, sunI = 2.2, sunPos = [30, 50, 20] } = {}) {
  const h = new THREE.HemisphereLight(sky, ground, hemi);
  scene.add(h);
  const d = new THREE.DirectionalLight(sun, sunI);
  d.position.set(...sunPos);
  scene.add(d);
  return { hemi: h, sun: d };
}

// Simple camera rig: orbits slowly around target, plus pointer parallax supplied by main.js
export function orbitRig(camera, { target = new THREE.Vector3(), radius = 20, height = 6, speed = 0.05, startAngle = 0, sway = 0.25, lookOffset = new THREE.Vector3() } = {}) {
  const look = new THREE.Vector3();
  return (t, pointer) => {
    const a = startAngle + t * speed + pointer.x * sway;
    camera.position.set(
      target.x + Math.sin(a) * radius,
      target.y + height + pointer.y * height * 0.35,
      target.z + Math.cos(a) * radius,
    );
    look.copy(target).add(lookOffset);
    camera.lookAt(look);
  };
}

// Canvas texture helper
export function canvasTexture(w, h, draw, { repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
