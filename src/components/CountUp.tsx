import { useEffect, useState } from 'react'

interface AnimatedValueProps {
  value: number
  format: (n: number) => string
  duration?: number
}

export function AnimatedValue({ value, format, duration = 750 }: AnimatedValueProps) {
  const [display, setDisplay] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return value
    }
    return 0
  })

  useEffect(() => {
    if (!Number.isFinite(value) || value <= 0) {
      setDisplay(value)
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value)
      return
    }

    let frameId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(value * eased)
      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      } else {
        setDisplay(value)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [value, duration])

  return <>{format(display)}</>
}
