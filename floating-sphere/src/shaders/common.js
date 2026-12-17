// Shared GLSL chunks. The same displace() function drives every layer
// (membranes, core, particle mesh) so all geometry stays perfectly in sync
// on the GPU — no CPU vertex updates, no buffer re-uploads.

export const SIMPLEX_NOISE = /* glsl */ `
// Simplex 3D noise — Ashima Arts / Stefan Gustavson (MIT).
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

// Uniforms shared by reference across every material.
export const SHARED_UNIFORM_DECL = /* glsl */ `
uniform float uTime;
`;

// Organic displacement: layered simplex noise travelling at different
// speeds/directions + breathing.
export const DISPLACE_FN = /* glsl */ `
uniform float uRadius;
uniform float uAmp;
uniform float uQuality;   // 1 = full octaves, 0 = shed top octaves on weak GPUs

float breath() {
  return 1.0
    + 0.040 * sin(uTime * 0.50)
    + 0.022 * sin(uTime * 0.83 + 1.7)
    + 0.012 * sin(uTime * 1.31 + 4.1);
}

float surfaceField(vec3 n) {
  float t = uTime;
  float d = 0.0;
  // Overlapping noise octaves drifting in different directions —
  // no single repeating sine pattern.
  d += 0.150 * snoise(n * 1.7 + vec3(0.0,      t * 0.110,  t * 0.065));
  d += 0.085 * snoise(n * 3.4 + vec3(t * 0.140, 0.0,      -t * 0.095));
  // Uniform-coherent branch: weak devices skip the two finest octaves.
  if (uQuality > 0.5) {
    d += 0.048 * snoise(n * 6.6 + vec3(-t * 0.190, t * 0.160, 0.0));
    d += 0.022 * snoise(n * 11.5 + vec3(t * 0.230, -t * 0.120, t * 0.180));
  }
  return d;
}

vec3 displace(vec3 dir) {
  vec3 n = normalize(dir);
  return n * (uRadius * breath() + surfaceField(n) * uAmp * uRadius);
}
`;

// Recompute the normal of the displaced surface via tangent neighbours.
export const DISPLACED_NORMAL_FN = /* glsl */ `
vec3 displacedNormal(vec3 n, vec3 p0) {
  vec3 up = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t1 = normalize(cross(n, up));
  vec3 t2 = normalize(cross(n, t1));
  float e = 0.035;
  vec3 pA = displace(normalize(n + t1 * e));
  vec3 pB = displace(normalize(n + t2 * e));
  return normalize(cross(pA - p0, pB - p0));
}
`;

// Spotify-inspired palette (inspiration only — no branding).
export const PALETTE = /* glsl */ `
const vec3 SPOTIFY_GREEN = vec3(0.114, 0.725, 0.329); // #1DB954
const vec3 BRIGHT_GREEN  = vec3(0.118, 0.843, 0.376); // #1ED760
const vec3 DEEP_GREEN    = vec3(0.039, 0.498, 0.271); // #0A7F45
const vec3 EMERALD       = vec3(0.000, 0.659, 0.420); // #00A86B
const vec3 MINT          = vec3(0.486, 1.000, 0.698); // #7CFFB2
const vec3 SOFT_MINT     = vec3(0.718, 1.000, 0.831); // #B7FFD4
`;