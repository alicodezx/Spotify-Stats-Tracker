import type * as THREE from 'three'

export interface FloatingSphere {
  group: THREE.Group
  uniforms: {
    uTime: { value: number }
  }
  particleMat: THREE.ShaderMaterial
  particles: THREE.Points
  nx: number
  ny: number
  depth: number
  base: THREE.Vector3
  ax: number
  ay: number
  fx: number
  fy: number
  px: number
  py: number
  speed: number
  phase: number
  spin: number
}

export function buildFloatingSpheres(options: {
  count: number
  particleBudget: number
  sphereDetail: number
  lowEnd: boolean
}): FloatingSphere[]
