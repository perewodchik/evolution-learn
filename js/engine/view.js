// Renderer + scene that shows one blended moment of the story.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MorphPlant } from './plant.js';
import { MorphCells } from './cells.js';
import { World } from './world.js';
import { sample } from './stages.js';

export class View {
  constructor(canvas, { transparent = false, bloom = true, pixelRatio = Math.min(window.devicePixelRatio, 1.75), shadows = true, world = true } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: transparent, preserveDrawingBuffer: transparent });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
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
    this.plant.group.visible = P.shoots > 0.001;
    if (this.plant.group.visible) this.plant.update(P, t);
    this.cells.group.visible = P.cells < 4.99 || P.wHost > 0.01;
    if (this.cells.group.visible) this.cells.update(P.cells, P, t);
    this.angle += dt * P.orbit;
    const a = this.angle + pointer.x * 0.35 + 0.5;
    const d = P.camDist;
    this.camera.fov = P.camFov;
    this.camera.position.set(Math.sin(a) * d, P.camEye + pointer.y * d * 0.08, Math.cos(a) * d);
    this.look.set(0, P.camTarget, 0);
    this.camera.lookAt(this.look);
    this.camera.updateProjectionMatrix();
    // keep the shadow box around the subject
    const sun = this.world.sun;
    const sc = sun.shadow.camera;
    const ext = Math.max(4, P.camDist * 0.75);
    sc.left = -ext; sc.right = ext; sc.top = ext * 1.2; sc.bottom = -ext * 0.4;
    sc.updateProjectionMatrix();
    sun.position.set(ext * 0.9, ext * 1.8, ext * 0.6);
    sun.target.position.set(0, 0, 0);
    if (this.bloomPass) this.bloomPass.strength = 0.22 + 0.23 * Math.min(1, Math.max(0, (P.water - 2) / 8));
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
}
