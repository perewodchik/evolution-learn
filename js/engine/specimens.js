// Parameter sets for the specimen pictures. They reuse the stage presets and
// change a few numbers to get a particular genus.
export const SPECIMENS = {
  nostoc: { stage: 'cyano', over: { wGel: 0 } },
  host: { stage: 'endo' },
  volvox: { stage: 'volvox' },
  chara: { stage: 'chara' },
  marchantia: { stage: 'thallus' },
  polytrichum: { stage: 'moss', over: { shoots: 5, ring: 0.6 } },
  cooksonia: { stage: 'cooksonia', over: { shoots: 3, ring: 0.5 } },
  aglaophyton: { stage: 'rhynie', over: { shoots: 4, depth: 3.6, sporH: 1.3, ring: 0.9, tilt: 0.35 } },
  asteroxylon: { stage: 'rhynie', over: { shoots: 3, ring: 0.6, depth: 4, o: 0.55, leafSize: 0.16, leafW: 0.12, leafMin: 0, leafMax: 3, leafAngle: 0.7, leafColor: [0.22, 0.45, 0.14], wSpor: 0.6, organSize: 0.07 } },
  psilophyton: { stage: 'psilophyton' },
  fern: { stage: 'fern' },
  archaeopteris: { stage: 'archaeopteris' },
  lepidodendron: { stage: 'archaeopteris', over: { len0: 5.2, mainDecay: 0.45, o: 0.05, third: 0, alpha: 0.7, decay: 0.72, roll: 1.5708, depth: 6, r0: 0.55, rDecay: 0.68, leafSize: 0.75, leafW: 0.09, leafMin: 3, leafMax: 7, leafDensity: 1, leafPlane: 0, leafAngle: 0.45, leafColor: [0.22, 0.42, 0.14], wCone: 1, organSize: 0.5, organDensity: 0.7, wSpor: 0, wSeed: 0, coneScale: 1.2, organMinLevel: 3, coneColor: [0.45, 0.35, 0.2], stemColor: [0.35, 0.33, 0.22], tipColor: [0.3, 0.36, 0.18] } },
  medullosa: { stage: 'seedfern' },
  walchia: { stage: 'conifer' },
  glossopteris: { stage: 'conifer', over: { leafSize: 0.6, leafW: 0.32, leafColor: [0.25, 0.45, 0.18], wCone: 0, sideAngle: 1.1, mainDecay: 0.78, sideRatio: 0.6, leafMin: 2, tropism: 0.02 } },
  cycas: { stage: 'fern', over: { shoots: 5, ring: 0.05, tilt: 0.9, baseY: 1.6, len0: 1.2, depth: 5, sideRatio: 0.32, leafSize: 0.5, leafW: 0.14, leafMin: 1, leafColor: [0.16, 0.38, 0.12], stemColor: [0.35, 0.3, 0.2], r0: 0.09 } },
  firstflower: { stage: 'firstflower' },
  amborella: { stage: 'firstflower', over: { shoots: 3, flowerScale: 0.45, organDensity: 0.9, leafW: 0.5, leafSize: 0.45, leafColor: [0.18, 0.42, 0.15] } },
  today: { stage: 'today' },
};
