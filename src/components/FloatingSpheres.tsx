import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { buildFloatingSpheres } from '../../floating-sphere/src/FluidSphere.js'

interface FloatingSpheresProps {
  className?: string
}

export function FloatingSpheres({ className = '' }: FloatingSpheresProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!stage || !canvas) return

    const coarsePointer = window.matchMedia('(pointer: coarse)').matches
    const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 768
    const lowEnd = (navigator.hardwareConcurrency ?? 4) <= 4
    const mobileTier = coarsePointer || smallScreen
    const quality = {
      count: mobileTier ? (lowEnd ? 5 : 7) : 12,
      particleBudget: mobileTier ? (lowEnd ? 4000 : 6000) : 14000,
      sphereDetail: mobileTier ? 40 : 64,
      maxPixelRatio: mobileTier ? 1.5 : 1.75,
      lowEnd,
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let renderer: THREE.WebGLRenderer

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !lowEnd,
        alpha: true,
        powerPreference: 'low-power',
      })
    } catch {
      return
    }

    renderer.setClearColor(0x000000, 0)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio))
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50)
    camera.position.set(0, 0, 5.4)
    const spheres = buildFloatingSpheres(quality)
    spheres.forEach((sphere) => scene.add(sphere.group))

    let frameId: number | null = null
    let elapsed = 0
    let lastFrame = 0
    let visible = true
    let disposed = false

    const resize = () => {
      const { width, height } = stage.getBoundingClientRect()
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()

      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      for (const sphere of spheres) {
        const halfHeight = tanHalf * (camera.position.z - sphere.depth)
        sphere.base.set(sphere.nx * halfHeight * camera.aspect, sphere.ny * halfHeight, sphere.depth)
        sphere.particleMat.uniforms.uHeight.value = renderer.domElement.height
        sphere.particleMat.uniforms.uPixelRatio.value = renderer.getPixelRatio()
        const time = sphere.phase
        sphere.uniforms.uTime.value = time
        sphere.group.position.set(sphere.base.x, sphere.base.y, sphere.depth)
        sphere.group.rotation.set(
          0.08 * Math.sin(time * 0.13 + sphere.px),
          time * sphere.spin + sphere.phase,
          0.1 * Math.sin(time * 0.17 + sphere.py),
        )
      }
      renderer.render(scene, camera)
    }

    const update = (now: number) => {
      frameId = null
      if (disposed || !visible || document.hidden || reducedMotion.matches) return

      const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0
      lastFrame = now
      elapsed += delta

      for (const sphere of spheres) {
        const time = elapsed * sphere.speed + sphere.phase
        sphere.uniforms.uTime.value = time
        sphere.group.position.set(
          sphere.base.x + sphere.ax * Math.sin(time * sphere.fx + sphere.px),
          sphere.base.y + sphere.ay * Math.sin(time * sphere.fy + sphere.py),
          sphere.depth + 0.12 * Math.sin(time * 0.23 + sphere.px),
        )
        sphere.group.rotation.y = time * sphere.spin + sphere.phase
        sphere.group.rotation.z = 0.1 * Math.sin(time * 0.17 + sphere.py)
        sphere.group.rotation.x = 0.08 * Math.sin(time * 0.13 + sphere.px)
      }

      renderer.render(scene, camera)
      frameId = requestAnimationFrame(update)
    }

    const syncAnimation = () => {
      if (disposed) return
      if (!visible || document.hidden || reducedMotion.matches) {
        if (frameId !== null) cancelAnimationFrame(frameId)
        frameId = null
        lastFrame = 0
        return
      }
      if (frameId === null) frameId = requestAnimationFrame(update)
    }

    const observer = new IntersectionObserver((entries) => {
      visible = Boolean(entries[0]?.isIntersecting)
      syncAnimation()
    })
    observer.observe(stage)
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(stage)
    const onVisibilityChange = () => syncAnimation()
    const onMotionChange = () => syncAnimation()
    document.addEventListener('visibilitychange', onVisibilityChange)
    reducedMotion.addEventListener('change', onMotionChange)
    resize()
    syncAnimation()

    return () => {
      disposed = true
      if (frameId !== null) cancelAnimationFrame(frameId)
      observer.disconnect()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reducedMotion.removeEventListener('change', onMotionChange)

      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Points)) return
        geometries.add(object.geometry)
        const objectMaterials = Array.isArray(object.material) ? object.material : [object.material]
        objectMaterials.forEach((material) => materials.add(material))
      })
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      renderer.dispose()
    }
  }, [])

  return (
    <div ref={stageRef} className={`floating-spheres ${className}`} aria-hidden="true">
      <canvas ref={canvasRef} className="floating-spheres__canvas" />
    </div>
  )
}
