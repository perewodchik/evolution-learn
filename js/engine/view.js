// Renderer + scene that shows one blended moment of the story.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MorphPlant } from './plant.js';
import { MorphCells } from './cells.js';
import { World } from './world.js';
import { Hull } from './hull.js';
import { sample } from './stages.js';

export class View {
  constructor(canvas, { transparent = false, bloom = true, pixelRatio = Math.min(window.devicePixelRatio, 1.75), shadows = true, world = true } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: transparent, preserveDrawingBuffer: transparent });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 600);
    this.world = new World(this.scene);
    if (!world) { this.world.sky.visible = false; this.world.ground.visible = false; this.scene.fog = null; }
    this.noWorld = !world;
    this.plant = new MorphPlant();
    this.cells = new MorphCells();
    this.scene.add(this.plant.group, this.cells.group);
    this.hull = new Hull();
    this.plant.hull = this.hull; this.cells.hull = this.hull;
    this.bloom = bloom;
    if (bloom) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.5, 0.82);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
    this.look = new THREE.Vector3();
    this.shift = 0; // horizontal shift of the subject, fraction of width
    this.shiftY = 0; // vertical shift, fraction of height (positive moves the subject up)
    this.angle = 0;
    // parts of the canvas covered by captions, as fractions of its size; the plant is kept out of them
    this.safe = { top: 0.04, bottom: 0.18, side: 0.04, hudW: 0, hudH: 0 };
    this.fitCam = new THREE.PerspectiveCamera();
    this._p = new THREE.Vector3();
    this.fd = null; this.fty = null; this.fit = null; this.fitN = 0;
    this.zoom = 1; // how much farther than planned the camera stands, for the scale caption
  }

  // does the plant cylinder fit inside the free part of the frame from distance d, looking at height ty?
  fits(P, b, d, ty) {
    const c = this.fitCam, s = this.safe, p = this._p;
    const rise = (P.camEye - P.camTarget) / P.camDist;
    let rmax = 0;
    for (let j = 0; j < b.band.length; j++) rmax = Math.max(rmax, b.band[j]);
    if (d <= rmax * 1.1) return false;
    c.position.set(0, ty + rise * d, d);
    c.lookAt(0, ty, 0);
    c.updateMatrixWorld();
    const yTop = 1 - 2 * s.top, yBot = -1 + 2 * s.bottom, xMax = 1.2;
    const xHud = 1 - 2 * s.hudW, yHud = 1 - 2 * s.hudH;
    const B = b.band.length, hb = (b.y1 - b.y0) / B;
    for (let j = 0; j < B; j++) {
      const r = b.band[j] * 1.08; // octagon around the circle
      if (r <= 0) continue;
      const low = b.y0 + (j + 1) * hb < 0.6;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        for (let e = 0; e < 2; e++) {
          p.set(Math.sin(a) * r, b.y0 + (j + e) * hb, Math.cos(a) * r).project(c);
          if (p.z > 1 || p.y > yTop) return false;
          // things lying on the ground may run out of frame like the ground itself; sideways a little spill is fine
          if (low) continue;
          if (p.y < yBot || p.x < -xMax || p.x > xMax) return false;
          if (p.x > xHud && p.y > yHud) return false;
        }
      }
    }
    return true;
  }

  // smallest distance (not closer than planned) that keeps the plant in frame for a given look height
  fitDist(P, b, ty) {
    let lo = P.camDist;
    if (this.fits(P, b, lo, ty)) return lo;
    // never more than twice as far as planned: past that the plant gets too small to read
    let hi = lo * 2;
    if (!this.fits(P, b, hi, ty)) return hi;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (this.fits(P, b, m, ty)) hi = m; else lo = m; }
    return hi;
  }

  framing(P) {
    if (self.NOFIT) return { d: P.camDist, ty: P.camTarget };
    const b = this.hull;
    if (!b.ok) return { d: P.camDist, ty: P.camTarget };
    this.fitCam.copy(this.camera);
    const d0 = this.fitDist(P, b, P.camTarget);
    if (d0 <= P.camDist * 1.001) return { d: d0, ty: P.camTarget };
    // planned view cuts the plant: also try looking higher or lower, and take the closest view
    const span = Math.max(1e-3, b.y1 - b.y0);
    const cost = (ty) => this.fitDist(P, b, ty) * (1 + 0.15 * Math.abs(ty - P.camTarget) / span);
    let a = Math.min(P.camTarget, b.y0), z = Math.max(P.camTarget, b.y1);
    const g = 0.381966;
    let x1 = a + g * (z - a), x2 = z - g * (z - a), f1 = cost(x1), f2 = cost(x2);
    for (let i = 0; i < 14; i++) {
      if (f1 < f2) { z = x2; x2 = x1; f2 = f1; x1 = a + g * (z - a); f1 = cost(x1); }
      else { a = x1; x1 = x2; f1 = f2; x2 = z - g * (z - a); f2 = cost(x2); }
    }
    const ty = f1 < f2 ? x1 : x2;
    const c0 = d0, c1 = Math.min(f1, f2);
    return c1 < c0 ? { d: this.fitDist(P, b, ty), ty } : { d: d0, ty: P.camTarget };
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    if (this.composer) this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.applyShift();
  }

  applyShift() {
    if (!this.w) return;
    if (Math.abs(this.shift) > 1e-3 || Math.abs(this.shiftY) > 1e-3) this.camera.setViewOffset(this.w, this.h, -this.shift * this.w, this.shiftY * this.h, this.w, this.h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // s: continuous stage; pointer: {x,y} in -1..1
  frame(s, t, dt, pointer = { x: 0, y: 0 }, override = null) {
    const P = override || sample(s);
    this.P = P;
    if (!this.noWorld) this.world.update(P, t, dt);
    else this.world.update({ ...P, water: -10, shafts: 0, partOpacity: 0, coverMoss: 0, coverGrass: 0 }, t, dt);
    this.hull.reset();
    this.plant.group.visible = P.shoots > 0.001;
    if (this.plant.group.visible) this.plant.update(P, t);
    this.cells.group.visible = P.cells < 4.99 || P.wHost > 0.01;
    if (this.cells.group.visible) this.cells.update(P.cells, P, t);
    this.hull.finish();
    this.angle += dt * P.orbit;
    const a = this.angle + pointer.x * 0.35 + 0.5;
    this.camera.fov = P.camFov;
    this.camera.updateProjectionMatrix();
    // the fit is a search, so redo it every few frames and glide toward it in between
    if (!this.fit || ++this.fitN >= 4) { this.fit = this.framing(P); this.fitN = 0; }
    const f = this.fit;
    if (this.fd == null || dt <= 0) { this.fd = f.d; this.fty = f.ty; }
    else {
      // follow the framing gently so a growing plant never makes the camera jump
      const k = 1 - Math.exp(-dt * 3);
      this.fd = Math.exp(Math.log(this.fd) + (Math.log(f.d) - Math.log(this.fd)) * k);
      this.fty += (f.ty - this.fty) * k;
    }
    const d = this.fd;
    this.zoom = d / P.camDist;
    const eye = this.fty + (P.camEye - P.camTarget) * this.zoom;
    this.camera.position.set(Math.sin(a) * d, eye + pointer.y * d * 0.08, Math.cos(a) * d);
    this.look.set(0, this.fty, 0);
    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
    // keep the shadow box around the subject
    const sun = this.world.sun;
    const sc = sun.shadow.camera;
    const ext = Math.max(4, d * 0.75);
    sc.left = -ext; sc.right = ext; sc.top = ext * 1.2; sc.bottom = -ext * 0.4;
    sc.updateProjectionMatrix();
    sun.position.set(ext * 0.9, ext * 1.8, ext * 0.6);
    sun.target.position.set(0, 0, 0);
    if (this.bloomPass) this.bloomPass.strength = 0.22 + 0.23 * Math.min(1, Math.max(0, (P.water - 2) / 8));
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}
