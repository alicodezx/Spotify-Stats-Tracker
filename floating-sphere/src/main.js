import * as THREE from 'three';
import { buildFloatingSpheres } from './FluidSphere.js';

const canvas = document.getElementById('scene');

// --- Device-adaptive quality ------------------------------------------------
const isCoarse = matchMedia('(pointer: coarse)').matches;
const smallScreen = Math.min(screen.width, screen.height) < 768;
const lowCores = (navigator.hardwareConcurrency ?? 4) <= 4;
const mobileTier = isCoarse || smallScreen;

const QUALITY = {
  count: mobileTier ? (lowCores ? 5 : 7) : 12,
  particleBudget: mobileTier ? (lowCores ? 4000 : 6000) : 14000,
  sphereDetail: mobileTier ? 40 : 64,
  maxPixelRatio: mobileTier ? 1.75 : 2,
  lowEnd: lowCores,
};

// --- Renderer / scene / camera ----------------------------------------------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    // MSAA is costly on weak GPUs; dots are sub-pixel there anyway.
    antialias: !lowCores,
    alpha: true,
    powerPreference: 'high-performance',
  });
} catch {
  document.getElementById('fallback').hidden = false;
  throw new Error('WebGL unavailable');
}
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY.maxPixelRatio));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
camera.position.set(0, 0, 5.4);

const spheres = buildFloatingSpheres(QUALITY);
for (const s of spheres) scene.add(s.group);

// Debug handle for runtime diagnostics.
window.__fluid = { renderer, scene, camera, spheres };

// --- Resize / viewport-wide scatter ------------------------------------------
function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  // Map each sphere's normalized scatter point into the visible frustum
  // at its own depth, so the field always covers the whole viewport.
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  for (const s of spheres) {
    const halfH = tanHalf * (camera.position.z - s.depth);
    const halfW = halfH * camera.aspect;
    s.base.set(s.nx * halfW, s.ny * halfH, s.depth);
    s.particleMat.uniforms.uHeight.value = renderer.domElement.height; // device px
    s.particleMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  }
}
addEventListener('resize', resize);
resize();

// --- Adaptive performance: shed load in stages when frames run long ---------
// Stage 1: pixel ratio (fragment cost). Stage 2: noise octaves + half the
// particles (vertex cost). Stage 3: hide half the spheres (both).
let frameAccum = 0;
let frameSamples = 0;
let currentPixelRatio = renderer.getPixelRatio();
let loadLevel = 0;

function shedLoad() {
  loadLevel++;
  if (loadLevel === 1) {
    for (const s of spheres) {
      s.uniforms.uQuality.value = 0;
      const total = s.particles.geometry.attributes.position.count;
      s.particles.geometry.setDrawRange(0, Math.floor(total * 0.5));
    }
  } else if (loadLevel === 2) {
    spheres.forEach((s, i) => {
      if (i % 2 === 1) s.group.visible = false;
    });
  }
}

function adaptQuality(dt) {
  frameAccum += dt;
  frameSamples++;
  if (frameSamples >= 90) {
    const avg = frameAccum / frameSamples;
    if (avg > 0.024) {
      if (currentPixelRatio > 1) {
        currentPixelRatio = Math.max(1, currentPixelRatio - 0.25);
        renderer.setPixelRatio(currentPixelRatio);
        resize();
      } else if (loadLevel < 2) {
        shedLoad();
      }
    }
    frameAccum = 0;
    frameSamples = 0;
  }
}

// --- Animation loop -------------------------------------------------------------
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // Every sphere floats on its own slow current, breathing out of phase.
  for (const s of spheres) {
    const t = elapsed * s.speed + s.phase;
    s.uniforms.uTime.value = t;
    s.group.position.set(
      s.base.x + s.ax * Math.sin(t * s.fx + s.px),
      s.base.y + s.ay * Math.sin(t * s.fy + s.py),
      s.depth + 0.12 * Math.sin(t * 0.23 + s.px)
    );
    s.group.rotation.y = t * s.spin + s.phase;
    s.group.rotation.z = 0.1 * Math.sin(t * 0.17 + s.py);
    s.group.rotation.x = 0.08 * Math.sin(t * 0.13 + s.px);
  }

  adaptQuality(dt);
  renderer.render(scene, camera);
}

animate();