// Hero: a young ocean planet slowly turning green.
import * as THREE from 'three';
import { fresnelMaterial, rng } from '../lib.js';

export function create() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02060a);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 2000);

  // stars
  const r = rng(11);
  const n = 2500;
  const sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(400 + r() * 300);
    sp.set([v.x, v.y, v.z], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  // planet with procedural shader: ocean, land and a "greening" front driven by uGreen
  const uniforms = {
    uTime: { value: 0 },
    uGreen: { value: 0 },
    uSun: { value: new THREE.Vector3(1, 0.4, 0.8).normalize() },
  };
  const planetMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){
        vP = position; vN = normalize(normalMatrix * normal);
        vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform float uGreen; uniform vec3 uSun;
      varying vec3 vP; varying vec3 vN; varying vec3 vW;
      // 3D value noise
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){
        vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      float fbm(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.02; a*=0.5;} return s; }
      void main(){
        vec3 p = normalize(vP);
        float land = fbm(p*2.2 + 3.0);
        float coast = smoothstep(0.50, 0.53, land);
        float lat = abs(p.y);
        vec3 deep = vec3(0.02,0.09,0.20), shallow = vec3(0.05,0.32,0.42);
        vec3 ocean = mix(deep, shallow, smoothstep(0.40, 0.52, land));
        // cyanobacterial bloom tint in shallow seas
        ocean = mix(ocean, vec3(0.08,0.40,0.32), smoothstep(0.42,0.5,land) * 0.6);
        vec3 rock = mix(vec3(0.42,0.33,0.25), vec3(0.62,0.52,0.42), fbm(p*8.0));
        float g = smoothstep(uGreen - 0.15, uGreen, 1.0 - fbm(p*4.0 + 7.0) * 0.9 - lat*0.35);
        vec3 green = mix(vec3(0.10,0.35,0.12), vec3(0.32,0.55,0.18), fbm(p*10.0));
        vec3 landCol = mix(rock, green, g);
        float ice = smoothstep(0.82, 0.9, lat + fbm(p*6.0)*0.1);
        vec3 col = mix(ocean, landCol, coast);
        col = mix(col, vec3(0.9,0.95,1.0), ice);
        // clouds
        float cl = smoothstep(0.55, 0.75, fbm(p*3.0 + vec3(uTime*0.02, 0.0, uTime*0.01)));
        col = mix(col, vec3(0.92), cl*0.45);
        vec3 N = normalize(vN);
        float diff = max(dot(N, normalize((viewMatrix*vec4(uSun,0.0)).xyz)), 0.0);
        vec3 lit = col * (0.03 + diff*0.95);
        // specular glint on ocean
        vec3 V = normalize(cameraPosition - vW);
        vec3 Hh = normalize(normalize(uSun) + V);
        float spec = pow(max(dot(normalize(vW), Hh),0.0), 60.0) * (1.0-coast) * (1.0-cl);
        lit += vec3(1.0,0.9,0.7) * spec * 0.25;
        // city-like glow on night side? no: bioluminescent green rim on night side for fun
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(10, 128, 96), planetMat);
  scene.add(planet);

  const atm = new THREE.Mesh(new THREE.SphereGeometry(10.9, 64, 48), fresnelMaterial({ color: 0x4aa8e8, power: 3.5, intensity: 0.8, base: 0.0, side: THREE.BackSide }));
  scene.add(atm);
  const atm2 = new THREE.Mesh(new THREE.SphereGeometry(10.15, 64, 48), fresnelMaterial({ color: 0x7de3a8, power: 4.5, intensity: 0.35, base: 0.0 }));
  scene.add(atm2);

  const look = new THREE.Vector3(0, 0, 0);
  return {
    scene, camera,
    bloom: { strength: 0.55, radius: 0.5, threshold: 0.55 },
    update(t, dt, pointer) {
      uniforms.uTime.value = t;
      // greening cycles slowly: barren -> green, then holds
      uniforms.uGreen.value = 0.15 + 0.85 * (0.5 - 0.5 * Math.cos(t * 0.12));
      planet.rotation.y = t * 0.05;
      stars.rotation.y = t * 0.004;
      camera.position.set(9 + pointer.x * 3, 3 + pointer.y * 2, 31);
      camera.lookAt(look.set(0, 7.5, 0));
    },
  };
}
