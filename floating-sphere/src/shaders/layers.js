import {
  SIMPLEX_NOISE,
  SHARED_UNIFORM_DECL,
  DISPLACE_FN,
  DISPLACED_NORMAL_FN,
  PALETTE,
} from './common.js';

const VERT_HEAD = /* glsl */ `
${SIMPLEX_NOISE}
${SHARED_UNIFORM_DECL}
${DISPLACE_FN}
${DISPLACED_NORMAL_FN}
${PALETTE}
`;

// ---------------------------------------------------------------------------
// Layer 1 — Inner core: luminous emerald heart, additive, pulsing slowly.
// ---------------------------------------------------------------------------
export const coreVertex = /* glsl */ `
${VERT_HEAD}
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vDir;

void main() {
  vec3 n = normalize(position);
  vec3 p = displace(n);
  vec3 dn = displacedNormal(n, p);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNormal = normalize(normalMatrix * dn);
  vView = normalize(-mv.xyz);
  vDir = n;
  gl_Position = projectionMatrix * mv;
}
`;

export const coreFragment = /* glsl */ `
${SHARED_UNIFORM_DECL}
${SIMPLEX_NOISE}
${PALETTE}
uniform float uFade;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vDir;

void main() {
  float facing = max(dot(normalize(vNormal), normalize(vView)), 0.0);
  float pulse = 0.78
    + 0.22 * sin(uTime * 0.55)
    + 0.10 * sin(uTime * 1.07 + 2.3);

  // Slow internal churn of colour between emerald and vibrant green.
  float churn = snoise(vDir * 2.2 + vec3(0.0, uTime * 0.10, uTime * 0.06)) * 0.5 + 0.5;
  vec3 col = mix(EMERALD, BRIGHT_GREEN, churn);
  col = mix(col, DEEP_GREEN, 0.25 * (1.0 - facing));
  // Hot mint centre where the surface faces the camera.
  col = mix(col, SOFT_MINT, pow(facing, 4.0) * 0.55);

  float glow = pow(facing, 2.3) * pulse * 0.85
    + pow(facing, 1.2) * pulse * 0.16;
  glow *= uFade;
  gl_FragColor = vec4(col * glow, glow);
}
`;

// ---------------------------------------------------------------------------
// Layer 2 — Inner fluid membrane: semi-transparent green glassy body.
// ---------------------------------------------------------------------------
export const membraneVertex = /* glsl */ `
${VERT_HEAD}
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vDir;
varying vec3 vPos;

void main() {
  vec3 n = normalize(position);
  vec3 p = displace(n);
  vec3 dn = displacedNormal(n, p);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNormal = normalize(normalMatrix * dn);
  vView = normalize(-mv.xyz);
  vDir = n;
  vPos = p;
  gl_Position = projectionMatrix * mv;
}
`;

export const membraneFragment = /* glsl */ `
${SHARED_UNIFORM_DECL}
${SIMPLEX_NOISE}
${PALETTE}
uniform float uFade;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vDir;
varying vec3 vPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 2.6);

  // Organic colour field drifting through the body.
  float f1 = snoise(vDir * 2.6 + vec3(uTime * 0.07, 0.0, -uTime * 0.05)) * 0.5 + 0.5;
  float f2 = snoise(vDir * 5.0 - vec3(0.0, uTime * 0.09, uTime * 0.04)) * 0.5 + 0.5;
  vec3 body = mix(DEEP_GREEN, EMERALD, f1);
  body = mix(body, SPOTIFY_GREEN, f2 * 0.45);
  body = mix(body, MINT, fres * 0.55);

  // Soft diffused key light from upper-left, mint rim on the lit edge.
  vec3 L = normalize(vec3(-0.45, 0.75, 0.6));
  float diff = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0);

  vec3 col = body * (0.30 + 0.45 * diff);
  col += MINT * fres * 0.35;
  col += SOFT_MINT * spec * 0.5;
  // Inner illumination bleeding through the film.
  col += BRIGHT_GREEN * pow(ndv, 2.0) * (0.06 + 0.04 * sin(uTime * 0.55));

  float alpha = 0.055 + fres * 0.30 + spec * 0.22;
  // Patchy translucency: some regions thin out to near-transparent.
  alpha *= 0.45 + 0.75 * f1;
  gl_FragColor = vec4(col, alpha * uFade);
}
`;

// ---------------------------------------------------------------------------
// Layer 3 — Outer particle mesh: thousands of dots locked to the surface.
// ---------------------------------------------------------------------------
export const particleVertex = /* glsl */ `
${VERT_HEAD}
uniform float uHeight;      // drawing-buffer height in device px
uniform float uPixelRatio;
uniform float uSizeScale;   // shrinks dots along with small spheres
attribute float aRand;      // per-particle random 0..1
attribute float aSize;

varying float vRand;
varying float vFacing;
varying float vLight;

void main() {
  vec3 n = normalize(position);
  vec3 p = displace(n);
  vec3 dn = displacedNormal(n, p);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);

  vec3 viewN = normalize(normalMatrix * dn);
  vec3 V = normalize(-mv.xyz);
  vFacing = dot(viewN, V);
  vRand = aRand;

  // Brightness follows local lighting + a slow travelling shimmer wave.
  vec3 L = normalize(vec3(-0.45, 0.75, 0.6));
  vLight = 0.55 + 0.45 * max(dot(viewN, L), 0.0);
  vLight *= 0.85 + 0.15 * sin(uTime * 1.4 + aRand * 40.0 + n.y * 4.0);

  gl_Position = projectionMatrix * mv;
  float size = aSize * uSizeScale * uHeight / max(-mv.z, 0.1);
  gl_PointSize = max(size, uPixelRatio);
}
`;

export const particleFragment = /* glsl */ `
${SHARED_UNIFORM_DECL}
${PALETTE}
uniform float uOpacity;
varying float vRand;
varying float vFacing;
varying float vLight;

void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  if (d > 0.5) discard;
  float dotShape = smoothstep(0.5, 0.12, d);

  // White / pale mint / light green variation.
  vec3 col = mix(vec3(1.0), MINT, smoothstep(0.45, 0.95, vRand));
  col = mix(col, SOFT_MINT, smoothstep(0.75, 1.0, vRand) * 0.7);

  // Far-side particles remain faintly visible through the fluid.
  float depthFade = mix(0.22, 1.0, smoothstep(-0.55, 0.55, vFacing));
  float twinkle = 0.70 + 0.30 * vRand;
  float alpha = dotShape * depthFade * twinkle * vLight * uOpacity;

  gl_FragColor = vec4(col * vLight, alpha);
}
`;