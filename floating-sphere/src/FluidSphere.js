import * as THREE from 'three';
import {
  coreVertex,
  coreFragment,
  membraneVertex,
  membraneFragment,
  particleVertex,
  particleFragment,
} from './shaders/layers.js';

function layerMaterial(uniforms, vertexShader, fragmentShader, opts) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...uniforms,
      uRadius: { value: opts.radius },
      uAmp: { value: opts.amp ?? 1 },
      uFade: { value: opts.fade ?? 1 },
      ...(opts.extra ?? {}),
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: opts.side ?? THREE.FrontSide,
  });
}

// Fibonacci-sphere distribution: visually uniform spacing with a slight
// organic jitter so the lattice never reads as a rigid grid.
function buildParticleGeometry(count, sizeScale) {
  const positions = new Float32Array(count * 3);
  const rands = new Float32Array(count);
  const sizes = new Float32Array(count);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const dir = new THREE.Vector3(
      Math.cos(theta) * radius,
      y,
      Math.sin(theta) * radius
    );
    // Small tangent jitter for organic spacing variation.
    const jitter = 0.012;
    dir.x += (Math.random() - 0.5) * jitter;
    dir.y += (Math.random() - 0.5) * jitter;
    dir.z += (Math.random() - 0.5) * jitter;
    dir.normalize();

    positions[i * 3] = dir.x;
    positions[i * 3 + 1] = dir.y;
    positions[i * 3 + 2] = dir.z;
    rands[i] = Math.random();
    sizes[i] = (0.010 + Math.random() * 0.012) * sizeScale;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rands, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  return geo;
}

// A field of small fluid organisms scattered across the viewport. Each one
// is a complete mini fluid (glowing core + glassy membrane + dotted shell)
// with its own time, fade, depth and drift current.
export function buildFloatingSpheres({ count, particleBudget, sphereDetail, lowEnd }) {
  const membraneGeo = new THREE.SphereGeometry(1, sphereDetail, sphereDetail);
  const coreGeo = new THREE.SphereGeometry(
    1,
    Math.max(32, sphereDetail >> 1),
    Math.max(32, sphereDetail >> 1)
  );
  const spheres = [];
  const placed = [];

  for (let i = 0; i < count; i++) {
    // Random scatter with rejection sampling so spheres never clump.
    let nx = 0;
    let ny = 0;
    for (let attempt = 0; attempt < 32; attempt++) {
      nx = (Math.random() * 2 - 1) * 0.92;
      ny = (Math.random() * 2 - 1) * 0.9;
      const ok = placed.every(
        (p) => (p.x - nx) ** 2 + (p.y - ny) ** 2 > 0.34 ** 2
      );
      if (ok) break;
    }
    placed.push({ x: nx, y: ny });

    const scale = 0.16 + Math.random() * 0.3;
    const depth = -1.4 + Math.random() * 2.6;
    const fade = 0.4 + Math.random() * 0.5;

    // Own time uniform: breathing and surface waves run out of phase.
    // uQuality is shared by reference across this sphere's three materials.
    const uniforms = {
      uTime: { value: Math.random() * 100 },
      uRadius: { value: 1 },
      uAmp: { value: 0.8 },
      uFade: { value: fade },
      uQuality: { value: 1 },
    };

    const group = new THREE.Group();
    group.scale.setScalar(scale);

    const core = new THREE.Mesh(
      coreGeo,
      layerMaterial(uniforms, coreVertex, coreFragment, {
        radius: 0.46,
        amp: 0.55,
        fade,
        additive: true,
      })
    );

    const membrane = new THREE.Mesh(
      membraneGeo,
      layerMaterial(uniforms, membraneVertex, membraneFragment, {
        radius: 0.86,
        amp: 0.9,
        fade,
        // Weak GPUs skip the back faces: halves membrane fragment cost.
        side: lowEnd ? THREE.FrontSide : THREE.DoubleSide,
      })
    );

    const dots = Math.max(
      300,
      Math.round((particleBudget / count) * (0.7 + Math.random() * 0.6))
    );
    const particleMat = layerMaterial(uniforms, particleVertex, particleFragment, {
      radius: 1.0,
      amp: 1.0,
      additive: true,
      extra: {
        uHeight: { value: 800 },
        uPixelRatio: { value: 1 },
        uSizeScale: { value: scale * 1.15 },
        uOpacity: { value: fade },
      },
    });
    const particles = new THREE.Points(
      buildParticleGeometry(dots, 1),
      particleMat
    );
    particles.frustumCulled = false;

    group.add(core, membrane, particles);

    spheres.push({
      group,
      uniforms,
      particleMat,
      core,
      membrane,
      particles,
      nx,
      ny,
      depth,
      base: new THREE.Vector3(),
      // Slow incommensurate drift so the field never visibly loops.
      ax: 0.10 + Math.random() * 0.22,
      ay: 0.08 + Math.random() * 0.18,
      fx: 0.05 + Math.random() * 0.1,
      fy: 0.04 + Math.random() * 0.09,
      px: Math.random() * Math.PI * 2,
      py: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 0.5,
      phase: Math.random() * 100,
      spin: 0.02 + Math.random() * 0.05,
    });
  }

  // Painter order: farthest spheres first, core > membrane > dots within each.
  spheres.sort((a, b) => a.depth - b.depth);
  spheres.forEach((s, i) => {
    s.core.renderOrder = i * 3;
    s.membrane.renderOrder = i * 3 + 1;
    s.particles.renderOrder = i * 3 + 2;
  });

  return spheres;
}