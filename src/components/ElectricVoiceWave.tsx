import { useEffect, useRef } from 'react'

export interface AudioAmplitudeInput {
  /** Normalized voice/audio amplitude (0..1) for programmatic integration */
  amplitude: number;
  /** Optional vocal presence emphasis (0..1) */
  vocalEnergy?: number;
  /** Optional high-frequency air / sparkle (0..1) */
  airEnergy?: number;
}

interface IdleWaveProfile {
  amplitude: number;
  speed: number;
  brightness: number;
  pulseInterval: number;
}

const IDLE_PROFILE: IdleWaveProfile = {
  amplitude: 0.88,
  speed: 0.78,
  brightness: 0.94,
  pulseInterval: 2.8,
};

interface EnergyPulse {
  pos: number;
  strength: number;
  width: number;
  layer: number;
  dir: number;
  speed: number;
}

/* ============================================================================
 * WebGL Shaders — Deep #000000 Stage + 4 Independent 3D Horizontal Particle Waves
 * ============================================================================ */

const BG_VERT = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BG_FRAG = `
precision highp float;
void main() {
  // Pure deep #000000 background for maximum luminous neon-green contrast
  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
}
`;

const PARTICLE_VERT = `
attribute vec2 aUV;
attribute vec4 aMeta;

varying vec3 vColor;
varying float vAlpha;
varying float vBlur;
varying float vPointPx;

uniform float uTime;
uniform float uDpr;
uniform vec2 uRes;
uniform float uAmp;
uniform float uBrightness;
uniform float uMaxPointSize;
uniform float uAudioRms;
uniform float uAudioVocal;
uniform vec4 uPulses[4];

void main() {
  float layer = aMeta.x;
  float seed1 = aMeta.y;
  float seed2 = aMeta.z;
  float seed3 = aMeta.w;

  // u spans edge-to-edge horizontally (-1.10 .. +1.10); v spans across each 3D ribbon's depth (-1.0 .. +1.0)
  float u = aUV.x;
  float v = aUV.y;

  float aspect = clamp(uRes.x / max(1.0, uRes.y), 1.05, 2.15);
  float fovY = 0.54;
  float t = uTime;
  float amp = uAmp * (1.0 + uAudioRms * 0.35 + uAudioVocal * 0.25);

  // 4 distinct overlapping horizontal wave layers staggered in 3D depth (Z) & independent motion
  float zBase = 3.55;
  float depthSpan = 0.78;
  float ribbonHalfH = 0.145;
  float yLayerOffset = 0.0;
  float ySpine = 0.0;
  float zWave = 0.0;
  float twist = 0.0;
  float xSlide = 0.0;

  if (layer < 0.5) {
    // LAYER 0: Foreground Primary Neon Wave (gliding left -> right)
    zBase = 3.45;
    depthSpan = 0.82;
    ribbonHalfH = 0.148;
    yLayerOffset = -0.14;

    float p1 = u * 2.85 - t * 0.92;
    float p2 = u * 5.10 - t * 1.34 + 1.1;
    float p3 = u * 1.65 + t * 0.42 - 0.6;
    ySpine = (sin(p1) * 0.135 + sin(p2) * 0.052 + cos(p3) * 0.048) * amp;
    zWave = cos(p1) * 0.18 + sin(u * 2.2 - t * 0.58) * 0.14;
    xSlide = cos(p1) * 0.022;
    twist = 0.92 + 0.68 * sin(u * 2.4 - t * 0.74) + 0.28 * cos(u * 4.5 - t * 1.05);
  } else if (layer < 1.5) {
    // LAYER 1: Mid-Foreground Counter-Harmonic Wave (independent wavelength & phase velocity)
    zBase = 4.35;
    depthSpan = 0.90;
    ribbonHalfH = 0.158;
    yLayerOffset = -0.045;

    float p1 = u * 2.35 - t * 0.66 + 2.2;
    float p2 = u * 4.40 + t * 0.78 + 0.7;
    float p3 = u * 1.45 - t * 0.38 + 2.9;
    ySpine = (sin(p1) * 0.148 + sin(p2) * 0.058 + sin(p3) * 0.052) * amp;
    zWave = sin(p1 + 0.8) * 0.22 + cos(u * 2.7 + t * 0.52) * 0.15;
    xSlide = -sin(p1) * 0.020;
    twist = -0.78 + 0.72 * cos(u * 2.65 - t * 0.62 + 1.3) + 0.30 * sin(u * 4.8 + t * 0.84);
  } else if (layer < 2.5) {
    // LAYER 2: Mid-Background Sweeping Wave (faster harmonic crest train)
    zBase = 5.35;
    depthSpan = 0.98;
    ribbonHalfH = 0.168;
    yLayerOffset = 0.055;

    float p1 = u * 3.15 - t * 1.08 + 4.1;
    float p2 = u * 5.45 - t * 0.72 + 1.9;
    float p3 = u * 1.90 + t * 0.49 + 0.4;
    ySpine = (sin(p1) * 0.142 + cos(p2) * 0.054 + sin(p3) * 0.058) * amp;
    zWave = cos(p1 - 0.6) * 0.24 + sin(u * 2.1 - t * 0.44) * 0.16;
    xSlide = cos(p1) * 0.018;
    twist = 0.64 + 0.66 * sin(u * 2.15 - t * 0.82 + 2.6) + 0.26 * cos(u * 3.9 - t * 0.56);
  } else {
    // LAYER 3: Deep Perspective Horizon Veil (broad sculptural slow undulation)
    zBase = 6.45;
    depthSpan = 1.08;
    ribbonHalfH = 0.180;
    yLayerOffset = 0.155;

    float p1 = u * 2.05 - t * 0.54 + 5.3;
    float p2 = u * 3.75 - t * 0.86 + 2.8;
    float p3 = u * 1.30 - t * 0.31 + 1.5;
    ySpine = (sin(p1) * 0.162 + sin(p2) * 0.060 + cos(p3) * 0.055) * amp;
    zWave = sin(p1 + 1.4) * 0.26 + cos(u * 1.8 - t * 0.39) * 0.18;
    xSlide = sin(p1) * 0.016;
    twist = -0.52 + 0.62 * cos(u * 1.95 - t * 0.48 + 0.9) + 0.25 * sin(u * 3.6 - t * 0.71);
  }

  // Evaluate occasional electric-green energy pulses traveling horizontally through the particles
  float pulseEnergy = 0.0;
  float pulseLift = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 p = uPulses[i];
    if (p.y > 0.002) {
      // Strongest on its host layer, with subtle sympathetic induction on adjacent layers
      float layerDist = abs(layer - p.w);
      float layerCoupling = layerDist < 0.5 ? 1.0 : (layerDist < 1.5 ? 0.35 : 0.12);
      float du = (u - p.x) / max(0.06, p.z);
      float env = exp(-du * du * 2.2) * p.y * layerCoupling;
      pulseEnergy += env;
      pulseLift += env * sin(du * 2.8) * 0.032;
    }
  }

  // 3D folded silk ribbon cross-section: creates natural grazing caustic ridges + spaced interior dots
  float phi = v * 1.44 + twist + pulseEnergy * 0.28;
  float camber = 0.028 * cos(phi * 2.0) * sin(u * 3.0 - t * 0.65 + layer);
  float microThickness = (seed3 - 0.5) * 0.016;

  float localY = ribbonHalfH * sin(phi) + camber + pulseLift + microThickness;
  float localZ = depthSpan * cos(phi);

  float wz = zBase + zWave + localZ;

  // Frustum-locked world X so all 4 waves span seamlessly edge-to-edge across the viewport
  float uMoved = u + xSlide;
  float wx = uMoved * zBase * fovY * aspect * 1.04;
  float wy = yLayerOffset + ySpine + localY;

  // 3D perspective camera with subtle grazing elevation for strong 3D depth foreshortening
  float pitch = 0.105;
  float cosP = cos(pitch);
  float sinP = sin(pitch);

  // Compensate pitch at midpoint depth (z = 4.9) so the scaled-down wave stays vertically centered
  float relY = wy - 4.9 * tan(pitch);
  float camSpaceX = wx;
  float camSpaceY = relY * cosP + wz * sinP;
  float camSpaceZ = max(1.2, -relY * sinP + wz * cosP);

  vec2 ndc = vec2(
    camSpaceX / (camSpaceZ * fovY * aspect),
    camSpaceY / (camSpaceZ * fovY)
  );

  // Smaller, lower-set composition leaves dark negative space above the wave
  ndc.y = ndc.y * 0.82 - 0.13;

  // Slow continuous orbital turn around the center of the page, with a different pace per layer.
  // The wrapped angle is exactly periodic, while all wave phases remain monotonic and seamless.
  vec2 orbitCenter = vec2(0.0, -0.13);
  vec2 orbitOffset = ndc - orbitCenter;
  float orbitAngle = mod(t * (0.008 + layer * 0.0012), 6.28318530718)
    + 0.04 * sin(t * 0.12 + layer * 1.7);
  float orbitCos = cos(orbitAngle);
  float orbitSin = sin(orbitAngle);
  ndc = orbitCenter + vec2(
    orbitOffset.x * orbitCos - orbitOffset.y * orbitSin,
    orbitOffset.x * orbitSin + orbitOffset.y * orbitCos
  );
  gl_Position = vec4(ndc, 0.0, 1.0);

  // Scaled-down, crisp tiny neon-green particle sizing with genuine 3D perspective & subtle near-bokeh
  float viewportScale = clamp(uRes.y / (860.0 * max(1.0, uDpr)), 0.72, 1.32);
  float sizeJitter = 0.82 + 0.38 * seed3;
  float inFocusDiam = (6.6 / camSpaceZ) * sizeJitter * viewportScale;

  // Subtle optical depth-of-field softness only on the very closest foreground fold edge
  float nearDefocus = clamp((3.05 - camSpaceZ) / 0.85, 0.0, 1.0);
  float cocDiam = pow(nearDefocus, 1.8) * 3.2 * viewportScale;

  float totalDiamCss = (inFocusDiam + cocDiam) * (1.0 + pulseEnergy * 0.18);
  vBlur = clamp(cocDiam / max(0.001, totalDiamCss), 0.0, 1.0);

  float finalPointPx = clamp(totalDiamCss * uDpr, 1.15, min(uMaxPointSize, 9.0 * uDpr));
  vPointPx = finalPointPx / max(1.0, uDpr);
  gl_PointSize = finalPointPx;

  // Jewel-like neon-green & emerald palette (matching reference image's per-dot tonal richness)
  vec3 cCoolJade    = vec3(0.028, 0.470, 0.265); // Deep cool jade-emerald
  vec3 cDeepEmerald = vec3(0.038, 0.610, 0.248); // #087F3C Deep Emerald
  vec3 cSpotify     = vec3(0.098, 0.790, 0.322); // #1DB954 Vibrant Green
  vec3 cNeon        = vec3(0.175, 0.975, 0.395); // #39FF75 Bright Neon Green
  vec3 cElectricLime= vec3(0.380, 1.000, 0.265); // #80FF5B Electric Lime
  vec3 cPulseMint   = vec3(0.540, 1.000, 0.680); // #A5FFB8 Electric Pulse Highlight

  vec3 dotColor;
  if (seed1 < 0.18) {
    dotColor = mix(cCoolJade, cDeepEmerald, seed1 / 0.18);
  } else if (seed1 < 0.50) {
    dotColor = mix(cDeepEmerald, cSpotify, (seed1 - 0.18) / 0.32);
  } else if (seed1 < 0.82) {
    dotColor = mix(cSpotify, cNeon, (seed1 - 0.50) / 0.32);
  } else {
    dotColor = mix(cNeon, cElectricLime, (seed1 - 0.82) / 0.18);
  }

  // Deeper perspective layers lean slightly richer emerald so foreground neon layers pop in 3D
  float depthTint = smoothstep(3.2, 7.0, camSpaceZ);
  dotColor = mix(dotColor, dotColor * vec3(0.68, 0.90, 0.86), depthTint * 0.42);

  // Shift particles toward vivid electric lime-mint as occasional energy pulses pass through
  dotColor = mix(dotColor, mix(cElectricLime, cPulseMint, 0.55), clamp(pulseEnergy * 0.78, 0.0, 0.88));

  // Keep R & B balanced so dense 3D fold silhouettes glow luminous mint-green (#7DFFAA), never chalky white
  dotColor.r *= 0.72;

  // Subtle shimmering and organic brightness fluctuations across individual particles
  float slowShimmer = 0.84 + 0.16 * sin(t * (1.7 + seed2 * 2.6) + seed1 * 25.13 + u * 4.0);
  float microGlint = pow(0.5 + 0.5 * sin(t * (4.8 + seed3 * 5.2) + seed2 * 41.0), 12.0);
  float lumFluctuation = (0.52 + 0.56 * pow(seed2, 0.82)) * slowShimmer + microGlint * 0.34;

  // Depth-attenuated alpha for strong 3D atmospheric perspective + crisp non-washed ribbons
  float layerDepthAlpha = mix(0.42, 0.19, smoothstep(2.8, 6.8, camSpaceZ));
  float bokehEnergy = pow(inFocusDiam / max(0.001, inFocusDiam + cocDiam * 0.75), 1.25);

  float alpha = layerDepthAlpha * bokehEnergy * lumFluctuation * uBrightness * (1.0 + pulseEnergy * 0.75);

  vColor = dotColor;
  vAlpha = clamp(alpha, 0.0, 0.78);
}
`;

const PARTICLE_FRAG = `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vBlur;
varying float vPointPx;

void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d) * 2.0;
  if (r > 1.0) discard;

  // Crisp circular neon pinpoint dots in focus, gently feathered when close to lens
  float crispInner = vPointPx < 2.1 ? 0.26 : 0.52;
  float innerEdge = mix(crispInner, 0.20, vBlur);
  float circleMask = smoothstep(1.0, innerEdge, r);

  float centerBody = mix(1.06 - 0.16 * r * r, 0.86 + 0.18 * smoothstep(0.15, 0.75, r), vBlur);

  gl_FragColor = vec4(vColor * centerBody, vAlpha * circleMask);
}
`;

/* ============================================================================
 * 4-Layer Hexagonal Surface Lattice Builder & Infinite 3D Wave Engine
 * ============================================================================ */

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function buildParticleAttributes(totalBudget: number): {
  data: Float32Array;
  count: number;
} {
  // Distribute particles across 4 independent overlapping 3D horizontal wave sheets
  const weights = [0.29, 0.26, 0.24, 0.21];
  const specs: Array<{ layer: number; cols: number; rows: number }> = weights.map(
    (w, layer) => {
      const layerBudget = Math.max(2400, Math.floor(totalBudget * w));
      // Wide horizontal aspect so thousands of tiny particles follow each horizontal wave seamlessly
      const aspectRatio = 4.6;
      const cols = Math.max(120, Math.round(Math.sqrt(layerBudget * aspectRatio)));
      const rows = Math.max(28, Math.round(Math.sqrt(layerBudget / aspectRatio)));
      return { layer, cols, rows };
    }
  );

  let exactCount = 0;
  for (const s of specs) {
    exactCount += s.cols * s.rows;
  }

  // 6 floats per particle: u, v, layer, colorSeed, lumSeed, sizeSeed
  const floats = new Float32Array(exactCount * 6);
  let ptr = 0;
  let idxSeed = 23;

  for (const s of specs) {
    for (let iv = 0; iv < s.rows; iv++) {
      const hexShift = (iv & 1) * 0.5;
      for (let iu = 0; iu < s.cols; iu++) {
        const jx = pseudoRandom(idxSeed++);
        const jy = pseudoRandom(idxSeed++);
        const cSeed = pseudoRandom(idxSeed++);
        const lSeed = pseudoRandom(idxSeed++);
        const sSeed = pseudoRandom(idxSeed++);

        // Staggered hexagonal surface lattice + jitter eliminates grid lines while keeping even dot spacing
        const uNorm = (iu + hexShift + (jx - 0.5) * 0.84) / s.cols;
        const vNorm = (iv + 0.5 + (jy - 0.5) * 0.84) / s.rows;

        const u = (uNorm * 2.0 - 1.0) * 1.10;
        const v = vNorm * 2.0 - 1.0;

        floats[ptr++] = u;
        floats[ptr++] = Math.max(-1.0, Math.min(1.0, v));
        floats[ptr++] = s.layer;
        floats[ptr++] = cSeed;
        floats[ptr++] = lSeed;
        floats[ptr++] = sSeed;
      }
    }
  }

  return { data: floats, count: exactCount };
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  src: string
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(
  gl: WebGLRenderingContext,
  vsSrc: string,
  fsSrc: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

export class ElectricWaveEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;

  private bgProg: WebGLProgram | null = null;
  private ptProg: WebGLProgram | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private ptBuf: WebGLBuffer | null = null;
  private ptData: Float32Array = new Float32Array(0);
  private ptCount = 0;

  private ptLocs: Record<string, WebGLUniformLocation | null> = {};
  private bgPosAttr = -1;
  private ptUVAttr = -1;
  private ptMetaAttr = -1;
  private maxPointSize = 64;

  private rafId: number | null = null;
  private lastTs = 0;
  private simTime = 14.2;
  private visible = true;
  private reducedMotion = false;
  private disposed = false;

  private cur: IdleWaveProfile = { ...IDLE_PROFILE };
  private pulses: EnergyPulse[] = Array.from({ length: 4 }, (_, idx) => ({
    pos: -1.4,
    strength: 0,
    width: 0.18,
    layer: idx,
    dir: 1,
    speed: 0.72,
  }));
  private nextPulseTimer = 0.9;
  private pulseScratch = new Float32Array(16);

  // Programmatic audio amplitude hook (defaults to 0 in standalone showcase)
  private externalRms = 0;
  private externalVocal = 0;

  // Adaptive performance tracking
  private fpsAccum = 0;
  private fpsFrames = 0;
  private adaptiveBudget = 104000;

  private width = 1;
  private height = 1;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, reducedMotion = false) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;

    const cores = navigator.hardwareConcurrency || 4;
    const isSmallScreen = window.innerWidth < 680;
    this.adaptiveBudget = isSmallScreen ? 48000 : cores >= 6 ? 104000 : 76000;

    this.initRenderer();
    this.resize();
    if (!reducedMotion) {
      this.spawnEnergyPulse(0.75);
    }
  }

  private initRenderer(): void {
    const gl =
      (this.canvas.getContext("webgl", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      }) as WebGLRenderingContext | null) ||
      (this.canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);

    if (gl) {
      const bgProg = createProgram(gl, BG_VERT, BG_FRAG);
      const ptProg = createProgram(gl, PARTICLE_VERT, PARTICLE_FRAG);

      if (bgProg && ptProg) {
        this.gl = gl;
        this.bgProg = bgProg;
        this.ptProg = ptProg;

        const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as
          | Float32Array
          | number[]
          | null;
        if (range && range.length >= 2) {
          this.maxPointSize = Math.max(16, Number(range[1]) || 64);
        }

        const quadBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        this.quadBuf = quadBuf;
        this.bgPosAttr = gl.getAttribLocation(bgProg, "aPos");

        this.ptUVAttr = gl.getAttribLocation(ptProg, "aUV");
        this.ptMetaAttr = gl.getAttribLocation(ptProg, "aMeta");
        const ptNames = [
          "uTime",
          "uDpr",
          "uRes",
          "uAmp",
          "uBrightness",
          "uMaxPointSize",
          "uAudioRms",
          "uAudioVocal",
          "uPulses[0]",
        ];
        for (const n of ptNames) {
          this.ptLocs[n] = gl.getUniformLocation(ptProg, n);
        }

        this.rebuildParticles(this.adaptiveBudget);
        return;
      }
    }

    // Graceful Canvas 2D fallback if WebGL is unavailable
    this.ctx2d = this.canvas.getContext("2d", { alpha: false });
    this.rebuildParticles(12000);
  }

  private rebuildParticles(budget: number): void {
    const built = buildParticleAttributes(budget);
    this.ptData = built.data;
    this.ptCount = built.count;

    if (this.gl) {
      if (!this.ptBuf) {
        this.ptBuf = this.gl.createBuffer();
      }
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.ptBuf);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, this.ptData, this.gl.STATIC_DRAW);
    }
  }

  private spawnEnergyPulse(strengthScale = 1.0): void {
    let slot = this.pulses[0];
    for (const p of this.pulses) {
      if (p.strength < slot.strength) {
        slot = p;
      }
    }
    const dir = Math.random() < 0.78 ? 1 : -1;
    slot.dir = dir;
    slot.pos = -dir * 1.28;
    slot.strength = (0.58 + Math.random() * 0.34) * strengthScale;
    slot.width = 0.16 + Math.random() * 0.10;
    slot.layer = Math.floor(Math.random() * 4);
    slot.speed = 0.62 + Math.random() * 0.34;
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  setAudioInput(input: AudioAmplitudeInput): void {
    this.externalRms = Math.max(0, Math.min(1, input.amplitude));
    this.externalVocal = Math.max(
      0,
      Math.min(1, input.vocalEnergy ?? input.amplitude)
    );
  }

  setVisible(isVisible: boolean): void {
    this.visible = isVisible;
    if (isVisible && this.rafId === null && !this.disposed) {
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (w !== this.width || h !== this.height || dpr !== this.dpr) {
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.canvas.width = w;
      this.canvas.height = h;
      if (this.gl) {
        this.gl.viewport(0, 0, w, h);
      }
    }
  }

  start(): void {
    if (this.rafId !== null || this.disposed) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    if (!this.visible || document.hidden) {
      this.rafId = null;
      return;
    }

    const rawDt = (now - this.lastTs) * 0.001;
    this.lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // Rolling FPS measurement + adaptive particle density
    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.85) {
      const fps = this.fpsFrames / this.fpsAccum;
      if (this.gl && fps < 44 && this.adaptiveBudget > 32000) {
        this.adaptiveBudget = Math.max(
          32000,
          Math.floor(this.adaptiveBudget * 0.80)
        );
        this.rebuildParticles(this.adaptiveBudget);
      }
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    const motionScale = this.reducedMotion ? 0.2 : 1.0;
    const smooth = 1 - Math.exp(-3.5 * dt);

    const organicSwell =
      1.0 +
      0.07 * Math.sin(this.simTime * 0.44) +
      0.05 * Math.cos(this.simTime * 0.73 + 1.2);

    this.cur.amplitude +=
      (IDLE_PROFILE.amplitude * organicSwell - this.cur.amplitude) * smooth;
    this.cur.speed +=
      (IDLE_PROFILE.speed * motionScale - this.cur.speed) * smooth;
    this.cur.brightness +=
      (IDLE_PROFILE.brightness - this.cur.brightness) * smooth;

    // Keep shader time monotonic: never reset the wave phase, avoiding any visible animation seam
    this.simTime += dt * this.cur.speed * (1 + this.externalRms * 0.35);

    // Occasional electric-green energy pulses traveling horizontally through the wave layers
    if (!this.reducedMotion) {
      this.nextPulseTimer -= dt;
      if (this.nextPulseTimer <= 0) {
        this.spawnEnergyPulse(1.0);
        this.nextPulseTimer =
          IDLE_PROFILE.pulseInterval * (0.72 + Math.random() * 0.76);
      }
    }

    for (let i = 0; i < 4; i++) {
      const p = this.pulses[i];
      if (p.strength > 0.002) {
        p.pos += p.dir * p.speed * motionScale * dt;
        if (Math.abs(p.pos) > 1.42) {
          p.strength *= Math.exp(-4.5 * dt);
        }
        if (Math.abs(p.pos) > 1.75 || p.strength < 0.004) {
          p.strength = 0;
        }
      }
      const base = i * 4;
      this.pulseScratch[base] = p.pos;
      this.pulseScratch[base + 1] = p.strength;
      this.pulseScratch[base + 2] = p.width;
      this.pulseScratch[base + 3] = p.layer;
    }

    if (this.gl && this.bgProg && this.ptProg) {
      this.renderWebGL(this.externalRms, this.externalVocal);
    } else if (this.ctx2d) {
      this.renderCanvas2D(this.externalRms);
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  private renderWebGL(rms: number, vocal: number): void {
    const gl = this.gl!;

    // Pass 1: Pure #000000 stage
    gl.disable(gl.BLEND);
    gl.useProgram(this.bgProg!);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(this.bgPosAttr);
    gl.vertexAttribPointer(this.bgPosAttr, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(this.bgPosAttr);

    // Pass 2: 4 overlapping 3D horizontal particle wave sheets
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    gl.useProgram(this.ptProg!);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ptBuf);

    const stride = 6 * 4;
    gl.enableVertexAttribArray(this.ptUVAttr);
    gl.vertexAttribPointer(this.ptUVAttr, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.ptMetaAttr);
    gl.vertexAttribPointer(this.ptMetaAttr, 4, gl.FLOAT, false, stride, 2 * 4);

    gl.uniform1f(this.ptLocs["uTime"], this.simTime);
    gl.uniform1f(this.ptLocs["uDpr"], this.dpr);
    gl.uniform2f(this.ptLocs["uRes"], this.width, this.height);
    gl.uniform1f(this.ptLocs["uAmp"], this.cur.amplitude);
    gl.uniform1f(this.ptLocs["uBrightness"], this.cur.brightness);
    gl.uniform1f(this.ptLocs["uMaxPointSize"], this.maxPointSize);
    gl.uniform1f(this.ptLocs["uAudioRms"], rms);
    gl.uniform1f(this.ptLocs["uAudioVocal"], vocal);
    gl.uniform4fv(this.ptLocs["uPulses[0]"], this.pulseScratch);

    gl.drawArrays(gl.POINTS, 0, this.ptCount);

    gl.disableVertexAttribArray(this.ptUVAttr);
    gl.disableVertexAttribArray(this.ptMetaAttr);
  }

  private renderCanvas2D(rms: number): void {
    const ctx = this.ctx2d!;
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const aspect = Math.max(1.05, Math.min(2.15, w / Math.max(1, h)));
    const fovY = 0.54;
    const pitch = 0.105;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const pitchOffset = 4.9 * Math.tan(pitch);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = "lighter";
    const data = this.ptData;
    const count = this.ptCount;
    const t = this.simTime;
    const amp = this.cur.amplitude * (1 + rms * 0.35);

    for (let i = 0; i < count; i++) {
      const base = i * 6;
      const u = data[base];
      const v = data[base + 1];
      const layer = data[base + 2];
      const cSeed = data[base + 3];
      const lSeed = data[base + 4];

      const zBase = 3.45 + layer * 0.98;
      const depthSpan = 0.82 + layer * 0.085;
      const ribbonHalfH = 0.148 + layer * 0.01;
      const yLayerOffset =
        layer === 0 ? -0.14 : layer === 1 ? -0.045 : layer === 2 ? 0.055 : 0.155;

      const speed = layer === 1 ? 0.66 : layer === 2 ? 1.08 : layer === 3 ? 0.54 : 0.92;
      const freq = layer === 1 ? 2.35 : layer === 2 ? 3.15 : layer === 3 ? 2.05 : 2.85;
      const p1 = u * freq - t * speed + layer * 1.9;
      const p2 = u * (4.4 + layer * 0.18) + t * (layer === 2 ? 0.72 : -0.78) + layer * 1.15;

      let pulseEnergy = 0;
      let pulseLift = 0;
      for (const pulse of this.pulses) {
        if (pulse.strength <= 0.002) continue;
        const layerDistance = Math.abs(layer - pulse.layer);
        const coupling = layerDistance < 0.5 ? 1 : layerDistance < 1.5 ? 0.35 : 0.12;
        const du = (u - pulse.pos) / Math.max(0.06, pulse.width);
        const env = Math.exp(-du * du * 2.2) * pulse.strength * coupling;
        pulseEnergy += env;
        pulseLift += env * Math.sin(du * 2.8) * 0.032;
      }

      const ySpine =
        (Math.sin(p1) * 0.145 + Math.sin(p2) * 0.055) * amp + pulseLift;
      const phi =
        v * 1.44 +
        0.74 * Math.sin(u * 2.4 - t * (0.7 + layer * 0.07) + layer * 1.3) +
        0.22 * Math.cos(u * 4.1 + t * 0.48 + layer);

      const wy = yLayerOffset + ySpine + ribbonHalfH * Math.sin(phi);
      const wz = zBase + Math.cos(p1) * 0.2 + depthSpan * Math.cos(phi);
      const wx = u * zBase * fovY * aspect * 1.04;

      const relY = wy - pitchOffset;
      const camY = relY * cosP + wz * sinP;
      const camZ = Math.max(1.2, -relY * sinP + wz * cosP);

      let sx = cx + (wx / (camZ * fovY * aspect)) * cx;
      const ndcY = (camY / (camZ * fovY)) * 0.82 - 0.13;
      let sy = cy - ndcY * cy;

      // Match the slowly revolving, per-layer orbital motion used in the WebGL view
      const orbitCenterY = cy + h * 0.065;
      const orbitAngle =
        t * (0.008 + layer * 0.0012) +
        0.04 * Math.sin(t * 0.12 + layer * 1.7);
      const orbitCos = Math.cos(orbitAngle);
      const orbitSin = Math.sin(orbitAngle);
      const offsetX = sx - cx;
      const offsetY = sy - orbitCenterY;
      sx = cx + offsetX * orbitCos + offsetY * orbitSin;
      sy = orbitCenterY - offsetX * orbitSin + offsetY * orbitCos;

      if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;

      const rad = Math.max(0.72, (3.0 / camZ) * this.dpr);
      const shimmer = 0.88 + 0.12 * Math.sin(t * (1.7 + lSeed * 2.6) + cSeed * 25.13 + u * 4);
      const alpha = Math.min(
        0.66,
        (1.15 / camZ) * (0.55 + 0.55 * lSeed) * this.cur.brightness * shimmer * (1 + pulseEnergy * 0.55)
      );

      if (pulseEnergy > 0.10) {
        ctx.fillStyle = `rgba(128, 255, 91, ${alpha})`;
      } else {
        ctx.fillStyle =
          cSeed > 0.78
            ? `rgba(96, 255, 68, ${alpha})`
            : cSeed > 0.42
            ? `rgba(38, 240, 102, ${alpha})`
            : `rgba(14, 158, 74, ${alpha})`;
      }

      ctx.fillRect(sx - rad * 0.5, sy - rad * 0.5, rad, rad);
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.gl) {
      if (this.quadBuf) this.gl.deleteBuffer(this.quadBuf);
      if (this.ptBuf) this.gl.deleteBuffer(this.ptBuf);
      if (this.bgProg) this.gl.deleteProgram(this.bgProg);
      if (this.ptProg) this.gl.deleteProgram(this.ptProg);
    }
  }
}

/* ============================================================================
 * Welcome-page backdrop: fixed full-viewport 3D particle wave behind content
 * ============================================================================ */

export function WelcomeWave() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const engine = new ElectricWaveEngine(canvas, mq.matches);
    engine.start();

    const onMotionChange = (e: MediaQueryListEvent) => {
      engine.setReducedMotion(e.matches);
    };
    mq.addEventListener("change", onMotionChange);

    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          engine.setVisible(entries[0].isIntersecting);
        }
      },
      { threshold: 0.02 }
    );
    io.observe(stage);

    const onVisChange = () => {
      engine.setVisible(!document.hidden);
    };
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
      mq.removeEventListener("change", onMotionChange);
      io.disconnect();
      ro.disconnect();
      engine.dispose();
    };
  }, []);

  return (
    <div ref={stageRef} className="welcome-wave" aria-hidden="true">
      <canvas ref={canvasRef} className="welcome-wave__canvas" />
    </div>
  );
}
