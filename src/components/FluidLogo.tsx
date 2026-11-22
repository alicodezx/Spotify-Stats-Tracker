import { useEffect, useRef, useState } from 'react'

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uHover;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float map(vec3 p) {
  float t = uTime;
  float w = sin(p.x * 3.2 + t * 0.8) * sin(p.y * 2.9 - t * 0.6) * sin(p.z * 3.4 + t * 0.5);
  w += 0.5 * sin(p.x * 6.1 - t * 1.1 + 1.7) * sin(p.y * 5.3 + t * 0.9) * sin(p.z * 5.7 - t * 0.7);
  float amp = 0.030 * (0.7 + 1.2 * uHover);
  float radius = 0.72 * (1.0 + 0.035 * uHover);
  float d = length(p) - (radius + w * amp);
  float a = t * (0.42 + 0.55 * uHover);
  for (int i = 0; i < 2; i++) {
    float ai = a + float(i) * 3.14159265;
    vec3 c = vec3(cos(ai), sin(ai) * 0.42, sin(ai) * 0.91) * 0.80;
    float dr = length(p - c) - (0.15 + 0.02 * sin(t * 1.3 + ai * 3.0));
    d = smin(d, dr, 0.22);
  }
  return d;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(
    e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

float ao(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = 1; i <= 3; i++) {
    float h = 0.04 * float(i);
    occ += (h - map(p + n * h)) * sca;
    sca *= 0.65;
  }
  return clamp(1.0 - 1.8 * occ, 0.0, 1.0);
}

vec3 env(vec3 d) {
  vec3 brand = vec3(0.0091, 0.6867, 0.1163);
  vec3 e = mix(vec3(0.012, 0.022, 0.016), vec3(0.10, 0.16, 0.13), smoothstep(-1.0, 1.0, d.y));
  e += vec3(0.92, 1.0, 0.95) * pow(max(dot(d, normalize(vec3(0.5, 0.9, 0.4))), 0.0), 18.0) * 1.5;
  e += brand * 0.55 * pow(max(dot(d, normalize(vec3(-0.8, 0.1, 0.3))), 0.0), 6.0);
  e += vec3(0.4, 0.9, 0.6) * pow(max(dot(d, normalize(vec3(0.2, -0.7, 0.6))), 0.0), 10.0) * 0.5;
  return e;
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  float t = uTime;

  float sway = sin(t * 0.22) * 0.30;
  float tilt = 0.16 + sin(t * 0.17) * 0.09;
  vec3 ro = vec3(0.0, 0.0, 2.6);
  vec3 rd = normalize(vec3(uv * 0.92, -1.8));
  ro.xz *= rot(-sway); rd.xz *= rot(-sway);
  ro.yz *= rot(-tilt); rd.yz *= rot(-tilt);

  float dist = 0.0, minD = 1e3;
  bool hit = false;
  vec3 p = ro;
  for (int i = 0; i < 56; i++) {
    p = ro + rd * dist;
    float d = map(p);
    minD = min(minD, d);
    if (d < 0.0018) { hit = true; break; }
    dist += d * 0.9;
    if (dist > 6.0) break;
  }

  vec3 brand = vec3(0.0091, 0.6867, 0.1163);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (hit) {
    vec3 n = calcNormal(p);
    float r = length(p.xy);
    float band = smoothstep(0.20, 0.27, r) * (1.0 - smoothstep(0.62, 0.71, r));
    float rings = 0.5 + 0.5 * sin(r * 58.0 - 1.5);
    vec2 radial = p.xy / max(r, 1e-3);
    n = normalize(n + vec3(radial, 0.0) * (rings - 0.5) * band * 0.07);

    vec3 deep = vec3(0.0017, 0.1975, 0.0385);
    vec3 mint = vec3(0.394, 0.899, 0.592);
    float grad = n.y * 0.5 + 0.5 + 0.22 * sin(p.x * 2.0 + p.y * 1.6 + t * 0.35);
    vec3 albedo = mix(deep, brand, smoothstep(0.10, 0.86, grad));
    albedo = mix(albedo, mint, pow(max(n.y, 0.0), 3.0) * 0.30);
    albedo *= 1.0 - 0.22 * rings * band;
    float label = 1.0 - smoothstep(0.185, 0.225, r);
    albedo = mix(albedo, vec3(0.004, 0.010, 0.006), label);
    float spindle = 1.0 - smoothstep(0.042, 0.062, r);
    albedo = mix(albedo, brand * 1.3, spindle);

    vec3 l1 = normalize(vec3(0.6, 0.8, 0.7));
    vec3 l2 = normalize(vec3(-0.7, -0.2, 0.5));
    float diff = max(dot(n, l1), 0.0) * 0.95 + max(dot(n, l2), 0.0) * 0.35 + 0.20;
    float occ = ao(p, n);
    vec3 h1 = normalize(l1 - rd);
    float ndh = max(dot(n, h1), 0.0);
    float spec = pow(ndh, 160.0) * 1.7 + pow(ndh, 24.0) * 0.20;
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    float F = 0.06 + 0.94 * fres;

    col = albedo * diff * occ;
    col += env(reflect(rd, n)) * (F * 0.95 + 0.06);
    col += spec * (0.85 + 0.7 * uHover) * occ;
    col += mint * pow(fres, 2.0) * 0.30;
    col += brand * 0.20 * pow(max(dot(rd, l1), 0.0), 2.0) * (1.0 - F);
    col = 1.0 - exp(-col * 1.7);
    col = pow(col, vec3(0.4545));
    alpha = 1.0;
  } else {
    float glow = smoothstep(0.10, 0.0, minD);
    col = pow(brand * 0.55, vec3(0.4545));
    alpha = glow * 0.30;
  }

  gl_FragColor = vec4(col * alpha, alpha);
}
`

function StaticFallback({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ display: 'block' }}>
      <defs>
        <radialGradient id="fluid-body" cx="38%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#a7f3c9" />
          <stop offset="34%" stopColor="#1ed760" />
          <stop offset="78%" stopColor="#0e7a3a" />
          <stop offset="100%" stopColor="#052e16" />
        </radialGradient>
        <radialGradient id="fluid-label" cx="42%" cy="36%" r="70%">
          <stop offset="0%" stopColor="#123524" />
          <stop offset="100%" stopColor="#04120a" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="27" fill="url(#fluid-body)" />
      <g fill="none" stroke="#03180c" strokeOpacity="0.35">
        <circle cx="32" cy="32" r="22" strokeWidth="1.4" />
        <circle cx="32" cy="32" r="18" strokeWidth="1.2" />
        <circle cx="32" cy="32" r="14" strokeWidth="1" />
      </g>
      <circle cx="46" cy="18" r="5.5" fill="#1ed760" />
      <circle cx="18" cy="46" r="5" fill="#17b34e" />
      <circle cx="32" cy="32" r="9" fill="url(#fluid-label)" />
      <circle cx="32" cy="32" r="2.4" fill="#1ed760" />
      <ellipse cx="24" cy="19" rx="9" ry="5" fill="#ffffff" opacity="0.5" transform="rotate(-32 24 19)" />
    </svg>
  )
}

export function FluidLogo({ size = 38 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hoverRef = useRef(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' })
    if (!gl) { setFailed(true); return }

    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, src)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader)
        return null
      }
      return shader
    }
    const vs = compile(gl.VERTEX_SHADER, VERT)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG)
    const program = gl.createProgram()!
    if (!vs || !fs) { setFailed(true); return }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { setFailed(true); return }
    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(program, 'aPos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(program, 'uRes')
    const uTime = gl.getUniformLocation(program, 'uTime')
    const uHover = gl.getUniformLocation(program, 'uHover')

    const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 1))
    const px = Math.min(144, Math.round(size * scale))
    canvas.width = px
    canvas.height = px
    gl.viewport(0, 0, px, px)
    gl.uniform2f(uRes, px, px)
    gl.clearColor(0, 0, 0, 0)

    let time = 1.7
    let hover = 0
    let raf = 0
    let last = 0
    let onScreen = true
    let pageVisible = !document.hidden
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const draw = () => {
      gl.uniform1f(uTime, time)
      gl.uniform1f(uHover, hover)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const frame = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
      last = now
      time += dt
      hover += (hoverRef.current - hover) * (1 - Math.exp(-dt * 6))
      draw()
      if (onScreen && pageVisible && !motionQuery.matches) raf = requestAnimationFrame(frame)
    }

    const sync = () => {
      const active = onScreen && pageVisible && !motionQuery.matches
      if (active && !raf) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      } else if (!active && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      if (motionQuery.matches) draw()
    }

    const io = new IntersectionObserver((entries) => {
      onScreen = entries[0]?.isIntersecting ?? true
      sync()
    }, { threshold: 0.05 })
    io.observe(canvas)

    const onVisibility = () => { pageVisible = !document.hidden; sync() }
    document.addEventListener('visibilitychange', onVisibility)
    const onMotion = () => sync()
    motionQuery.addEventListener('change', onMotion)
    const onLost = (event: Event) => { event.preventDefault(); setFailed(true) }
    canvas.addEventListener('webglcontextlost', onLost)

    draw()
    sync()

    return () => {
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      motionQuery.removeEventListener('change', onMotion)
      canvas.removeEventListener('webglcontextlost', onLost)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [size, failed])

  if (failed) return <StaticFallback size={size} />

  return (
    <canvas
      ref={canvasRef}
      className="fluid-logo"
      style={{ width: size, height: size }}
      aria-hidden="true"
      onPointerEnter={() => { hoverRef.current = 1 }}
      onPointerLeave={() => { hoverRef.current = 0 }}
    />
  )
}