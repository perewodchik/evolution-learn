// Keyframes of the story. Each stage is a full set of numbers for the plant,
// the cells, the world and the camera. Scrolling blends neighbouring stages.
import { DEFAULTS as PLANT } from './plant.js';
import { WORLD_DEFAULTS as WORLD } from './world.js';

const BASE = {
  ...PLANT, ...WORLD,
  cells: 0, wHost: 0, wGel: 0, gelScale: 1,
  camDist: 14, camEye: 4.5, camTarget: 4, camFov: 40, orbit: 0.04,
  real: 1, // real height of what is on screen, metres
};

const UNDERWATER = {
  skyTop: [0.017, 0.11, 0.143], skyBottom: [0.042, 0.224, 0.252], fogColor: [0.028, 0.189, 0.217], fog: 0.04,
  water: 30, shafts: 1, groundColor: [0.546, 0.504, 0.385], rockColor: [0.5, 0.48, 0.42],
  hemiSky: [0.55, 0.9, 0.9], hemiGround: [0.12, 0.22, 0.2], hemi: 1.1, sunI: 1.2, sunColor: [0.85, 1, 0.95],
  partColor: [0.7, 1, 0.9], partOpacity: 0.55, partSize: 0.06, partSpeed: 0.3,
};
const BARREN = {
  skyTop: [0.083, 0.138, 0.198], skyBottom: [0.271, 0.246, 0.208], fogColor: [0.258, 0.233, 0.202], fog: 0.022, sunGlow: 1,
  water: -3, shafts: 0, groundColor: [0.528, 0.352, 0.256], rockColor: [0.52, 0.38, 0.3], mossColor: [0.26, 0.42, 0.16],
  hemiSky: [0.85, 0.85, 0.95], hemiGround: [0.35, 0.22, 0.15], hemi: 0.85, sunI: 2.6, sunColor: [1, 0.86, 0.7],
  partColor: [1, 0.9, 0.7], partOpacity: 0.3, partSize: 0.05, partSpeed: 0.8,
};
const DEVONIAN = {
  ...BARREN, skyBottom: [0.252, 0.258, 0.227], fogColor: [0.227, 0.239, 0.208], groundColor: [0.416, 0.336, 0.24], coverMoss: 0.75,
  partColor: [0.95, 1, 0.7],
};
const SWAMP = {
  ...BARREN, skyTop: [0.097, 0.151, 0.165], skyBottom: [0.227, 0.252, 0.208], fogColor: [0.173, 0.205, 0.158], fog: 0.026,
  groundColor: [0.272, 0.256, 0.16], coverMoss: 0.9, mossColor: [0.2, 0.36, 0.12], partColor: [0.9, 1, 0.65], partOpacity: 0.35,
};
const PERMIAN = {
  ...BARREN, skyTop: [0.077, 0.138, 0.214], skyBottom: [0.284, 0.246, 0.189], fogColor: [0.268, 0.233, 0.189], fog: 0.015,
  groundColor: [0.56, 0.36, 0.24], coverMoss: 0.3, mossColor: [0.35, 0.4, 0.18],
};
const CRETACEOUS = {
  ...BARREN, skyTop: [0.069, 0.138, 0.22], skyBottom: [0.252, 0.268, 0.258], fogColor: [0.236, 0.258, 0.252], fog: 0.016,
  groundColor: [0.36, 0.32, 0.224], coverMoss: 0.85, mossColor: [0.25, 0.42, 0.18], partColor: [1, 0.95, 0.6], partOpacity: 0.4,
};
const TODAY = {
  ...BARREN, skyTop: [0.06, 0.132, 0.234], skyBottom: [0.258, 0.277, 0.29], fogColor: [0.246, 0.268, 0.284], fog: 0.012,
  groundColor: [0.32, 0.336, 0.208], coverMoss: 0.2, coverGrass: 1, partColor: [1, 0.96, 0.7], partOpacity: 0.45,
};

const FERN_GREEN = [0.2, 0.5, 0.16];

export const STAGES = [
  { // 0 cyanobacteria
    id: 'cyano', year: 3.5e9, real: 1e-4,
    ...UNDERWATER, cells: 0, wGel: 1, gelScale: 1.1, camDist: 12.5, camEye: 5.5, camTarget: 4.2,
  },
  { // 1 endosymbiosis
    id: 'endo', year: 1.6e9, real: 2e-5,
    ...UNDERWATER, cells: 1, wHost: 1, camDist: 12, camEye: 5.5, camTarget: 4.2, partOpacity: 0.35,
  },
  { // 2 green algae colony
    id: 'volvox', year: 1.0e9, real: 5e-4,
    ...UNDERWATER, cells: 2, wGel: 1, gelScale: 1.0, camDist: 12, camEye: 5.2, camTarget: 4.2,
  },
  { // 3 stonewort
    id: 'chara', year: 7.5e8, real: 0.3,
    ...UNDERWATER, cells: 3, camDist: 15, camEye: 4.5, camTarget: 4.6, fog: 0.03,
  },
  { // 4 liverwort-like thallus on land
    id: 'thallus', year: 4.7e8, real: 0.03,
    ...BARREN, cells: 4, coverMoss: 0.12, camDist: 6.5, camEye: 3.2, camTarget: 0.2, orbit: 0.03,
  },
  { // 5 moss with sporophytes
    id: 'moss', year: 4.6e8, real: 0.04,
    ...BARREN, cells: 5, coverMoss: 0.55,
    shoots: 5, ring: 1.0, tilt: 0.12, len0: 0.9, depth: 2, o: 1, mainDecay: 1.15, sideRatio: 0, sideAngle: 0.8,
    r0: 0.05, rDecay: 0.6, mainRadius: 0.32, tropism: 0.02,
    leafSize: 0.36, leafW: 0.26, leafMin: 0, leafMax: 0, leafAngle: 0.55, leafColor: [0.22, 0.48, 0.14],
    organSize: 0.085, wSpor: 1, sporW: 0.6, sporH: 1.5, organMinLevel: 1, sporColor: [0.55, 0.35, 0.12],
    stemColor: [0.25, 0.45, 0.15], tipColor: [0.55, 0.3, 0.15],
    camDist: 6, camEye: 2.4, camTarget: 1.1,
  },
  { // 6 Cooksonia
    id: 'cooksonia', year: 4.3e8, real: 0.05,
    ...BARREN, cells: 5, coverMoss: 0.55,
    shoots: 5, ring: 0.8, tilt: 0.18, len0: 1.4, depth: 3.7, o: 0, alpha: 0.75, decay: 0.78, roll: 1.5708,
    r0: 0.05, rDecay: 0.78, tropism: 0.03,
    organSize: 0.14, wSpor: 1, sporW: 1.05, sporH: 0.55, sporColor: [0.85, 0.45, 0.12],
    stemColor: [0.3, 0.5, 0.18], tipColor: [0.38, 0.58, 0.2],
    camDist: 7.5, camEye: 2.6, camTarget: 1.6,
  },
  { // 7 Rhynie chert plants
    id: 'rhynie', year: 4.07e8, real: 0.2,
    ...DEVONIAN, cells: 5,
    shoots: 5, ring: 1.1, tilt: 0.25, len0: 2.0, depth: 4.4, o: 0.25, alpha: 0.6, decay: 0.78, mainDecay: 0.85, sideRatio: 0.7, sideAngle: 0.6, roll: 1.3,
    r0: 0.07, rDecay: 0.8, tropism: 0.04,
    organSize: 0.13, wSpor: 1, sporW: 0.5, sporH: 1.6, sporColor: [0.7, 0.42, 0.14],
    stemColor: [0.32, 0.48, 0.16], tipColor: [0.4, 0.55, 0.2],
    camDist: 10, camEye: 3.2, camTarget: 2.4,
  },
  { // 8 Psilophyton: overtopping
    id: 'psilophyton', year: 4.0e8, real: 0.6,
    ...DEVONIAN, cells: 5,
    shoots: 4, ring: 0.9, tilt: 0.2, len0: 2.3, depth: 5.4, o: 0.72, alpha: 0.55, decay: 0.72, mainDecay: 0.82, sideRatio: 0.5, sideAngle: 0.85, roll: 1.5708,
    r0: 0.08, rDecay: 0.78, sideRadius: 0.6, tropism: 0.03,
    organSize: 0.08, organDensity: 0.8, wSpor: 1, sporW: 0.45, sporH: 1.7, sporColor: [0.7, 0.45, 0.16], organMinLevel: 3,
    stemColor: [0.3, 0.45, 0.16], tipColor: [0.4, 0.55, 0.2],
    camDist: 13, camEye: 4, camTarget: 3.3,
  },
  { // 9 fern: planation + webbing = megaphyll
    id: 'fern', year: 3.85e8, real: 1.2,
    ...SWAMP, cells: 5,
    shoots: 5, ring: 0.25, tilt: 0.7, len0: 1.6, depth: 6, o: 0.88, alpha: 0.5, decay: 0.72, mainDecay: 0.86, sideRatio: 0.44, sideAngle: 1.05, roll: 3.1416,
    r0: 0.07, rDecay: 0.75, sideRadius: 0.55, tropism: -0.035, trunkTropism: 0.3, jitter: 0.08,
    leafSize: 0.42, leafW: 0.45, leafMin: 2, leafMax: 7, leafPlane: 1, leafAngle: 1.2, leafRoll: 0, leafColor: FERN_GREEN,
    stemColor: [0.32, 0.4, 0.14], tipColor: [0.25, 0.48, 0.15],
    camDist: 12, camEye: 5.5, camTarget: 2.3,
  },
  { // 10 Archaeopteris: wood and the first modern tree
    id: 'archaeopteris', year: 3.7e8, real: 18,
    ...SWAMP, cells: 5,
    shoots: 1, ring: 0, tilt: 0, len0: 3.4, depth: 6, o: 0.97, third: 1, alpha: 0.5, decay: 0.7, mainDecay: 0.78, sideRatio: 0.62, sideAngle: 1.15, roll: 1.3,
    r0: 0.42, rDecay: 0.72, sideRadius: 0.35, tropism: 0.0, trunkTropism: 1, jitter: 0.15,
    leafSize: 0.42, leafW: 0.62, leafMin: 2, leafMax: 7, leafPlane: 1, leafAngle: 1.1, leafRoll: 0, leafColor: [0.2, 0.45, 0.16],
    organSize: 0, stemColor: [0.36, 0.28, 0.2], tipColor: [0.3, 0.38, 0.18],
    camDist: 22, camEye: 6, camTarget: 6.5,
  },
  { // 11 seed fern
    id: 'seedfern', year: 3.6e8, real: 4,
    ...SWAMP, cells: 5,
    shoots: 1, ring: 0, len0: 1.7, depth: 5.6, o: 1, third: 1, alpha: 0.5, decay: 0.7, mainDecay: 0.7, sideRatio: 1.0, sideAngle: 0.9, roll: 1.25,
    r0: 0.32, rDecay: 0.7, sideRadius: 0.32, tropism: -0.05, trunkTropism: -0.2, jitter: 0.1,
    leafSize: 0.42, leafW: 0.5, leafMin: 2, leafMax: 7, leafPlane: 1, leafAngle: 1.15, leafRoll: 0, leafColor: [0.22, 0.5, 0.18],
    organSize: 0.13, organDensity: 0.3, organMinLevel: 3, wSeed: 1, seedColor: [0.72, 0.58, 0.25], sporW: 0.6, sporH: 0.9,
    stemColor: [0.33, 0.3, 0.18], tipColor: [0.28, 0.42, 0.16],
    camDist: 18, camEye: 4.5, camTarget: 3.4,
  },
  { // 12 conifer
    id: 'conifer', year: 3.0e8, real: 25,
    ...PERMIAN, cells: 5,
    shoots: 1, ring: 0, len0: 3.0, depth: 6, o: 1, third: 1, alpha: 0.5, decay: 0.7, mainDecay: 0.74, sideRatio: 0.8, sideAngle: 1.55, roll: 1.05,
    r0: 0.36, rDecay: 0.74, sideRadius: 0.3, tropism: -0.015, trunkTropism: 1, jitter: 0.1,
    leafSize: 0.55, leafW: 0.12, leafMin: 0, leafMax: 7, leafPlane: 0, leafAngle: 0.75, leafColor: [0.12, 0.32, 0.16], leafVar: 0.15,
    organSize: 0.26, organDensity: 0.25, organMinLevel: 2, wCone: 1, coneScale: 1, coneColor: [0.5, 0.33, 0.18], wSeed: 0,
    stemColor: [0.38, 0.24, 0.16], tipColor: [0.3, 0.3, 0.16],
    camDist: 24, camEye: 6, camTarget: 7.5,
  },
  { // 13 first flowering plants
    id: 'firstflower', year: 1.25e8, real: 0.5,
    ...CRETACEOUS, cells: 5,
    shoots: 4, ring: 0.7, tilt: 0.25, len0: 1.6, depth: 5, o: 0.5, third: 0.5, alpha: 0.7, decay: 0.74, mainDecay: 0.85, sideRatio: 0.65, sideAngle: 0.8, roll: 2.39996,
    r0: 0.06, rDecay: 0.78, sideRadius: 0.6, tropism: 0.03, jitter: 0.2,
    leafSize: 0.38, leafW: 0.42, leafMin: 1, leafMax: 7, leafPlane: 0.4, leafAngle: 0.9, leafColor: [0.26, 0.55, 0.2],
    organSize: 0.32, organDensity: 0.7, organMinLevel: 2, wFlower: 1, flowerScale: 0.75, flowerColor: [0.98, 0.95, 0.82],
    stemColor: [0.3, 0.5, 0.2], tipColor: [0.35, 0.56, 0.22],
    camDist: 10, camEye: 3.6, camTarget: 2.4,
  },
  { // 14 today: a flowering tree in a meadow
    id: 'today', year: 0, real: 12,
    ...TODAY, cells: 5,
    shoots: 1, ring: 0, len0: 3.4, depth: 6, o: 0.45, third: 1, alpha: 0.9, decay: 0.76, mainDecay: 0.8, sideRatio: 0.72, sideAngle: 0.75, roll: 1.2,
    r0: 0.38, rDecay: 0.7, sideRadius: 0.55, tropism: 0.025, trunkTropism: 1, jitter: 0.2,
    leafSize: 0.55, leafW: 0.62, leafMin: 2, leafMax: 7, leafPlane: 0.2, leafAngle: 0.9, leafColor: [0.24, 0.5, 0.16],
    organSize: 0.5, organDensity: 0.45, organMinLevel: 3, wFlower: 1, flowerScale: 1, flowerColor: [1, 0.68, 0.8],
    stemColor: [0.32, 0.25, 0.2], tipColor: [0.3, 0.28, 0.18],
    camDist: 23, camEye: 5.5, camTarget: 6.2,
  },
];

export const KEYS = Object.keys(BASE);
const FULL = STAGES.map((s) => ({ ...BASE, ...s }));
export const STAGE_INDEX = Object.fromEntries(STAGES.map((s, i) => [s.id, i]));

const out = {};
for (const k of Object.keys(BASE)) out[k] = Array.isArray(BASE[k]) ? BASE[k].slice() : BASE[k];
// s: continuous stage, returns a shared object (do not keep references)
export function sample(s) {
  const n = FULL.length;
  s = Math.max(0, Math.min(n - 1, s));
  const a = Math.min(n - 2, Math.floor(s));
  const u = s - a;
  const A = FULL[a], B = FULL[a + 1];
  for (const k of KEYS) {
    const va = A[k], vb = B[k];
    if (Array.isArray(va)) {
      const o = out[k];
      for (let i = 0; i < va.length; i++) o[i] = va[i] + (vb[i] - va[i]) * u;
    } else if (typeof va === 'number') {
      // draining water slows down near the ground so it does not flash past the rocks
      const w = k === 'water' && va > vb ? 1 - (1 - u) * (1 - u) : u;
      out[k] = va + (vb - va) * w;
    } else out[k] = u < 0.5 ? va : vb;
  }
  // camera distance and real size blend in log space so zooms feel even
  out.camDist = Math.exp(Math.log(A.camDist) + (Math.log(B.camDist) - Math.log(A.camDist)) * u);
  out.real = Math.exp(Math.log(A.real) + (Math.log(B.real) - Math.log(A.real)) * u);
  return out;
}

export function preset(id, over = {}) {
  return { ...BASE, ...FULL[STAGE_INDEX[id]], ...over };
}
