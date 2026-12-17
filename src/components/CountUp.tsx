import { useEffect, useState } from 'react'

interface AnimatedValueProps {
  value: number
  format: (n: number) => string
  duration?: number
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function AnimatedValue({ value, format, duration = 750 }: AnimatedValueProps) {
  const [reducedMotion] = useState(prefersReducedMotion)
  // Eased progress (0–1) of the count-up, tagged with the value it was animating toward.
  const [frame, setFrame] = useState({ target: value, eased: 0 })
  const animate = Number.isFinite(value) && value > 0 && !reducedMotion

  useEffect(() => {
    if (!animate) return
    let frameId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      setFrame({ target: value, eased: 1 - Math.pow(1 - progress, 3) })
      if (progress < 1) frameId = requestAnimationFrame(tick)
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [animate, value, duration])

  // A new value starts from 0 until its first frame arrives; no animation shows the value as-is.
  const display = !animate ? value : frame.target === value ? value * frame.eased : 0

  return <>{format(display)}</>
}
