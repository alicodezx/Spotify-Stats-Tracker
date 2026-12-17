import type { CSSProperties } from 'react'

/* Slow-spinning records tilted in 3D, drifting behind the welcome content. Decorative only. */
const discs: Array<{ x: string; y: string; size: number; tilt: string; spin: number; drift: number; depth: number }> = [
  { x: '-12%', y: '74%', size: 420, tilt: 'rotateX(62deg) rotateZ(-18deg)', spin: 38, drift: 14, depth: 0.9 },
  { x: '78%', y: '-14%', size: 360, tilt: 'rotateX(58deg) rotateY(-14deg)', spin: 46, drift: 17, depth: 0.7 },
  { x: '40%', y: '74%', size: 220, tilt: 'rotateX(66deg) rotateY(18deg)', spin: 28, drift: 12, depth: 0.5 },
  { x: '30%', y: '4%', size: 140, tilt: 'rotateX(54deg) rotateZ(24deg)', spin: 22, drift: 10, depth: 0.45 },
  { x: '92%', y: '70%', size: 260, tilt: 'rotateX(60deg) rotateY(-22deg)', spin: 34, drift: 15, depth: 0.6 },
]

export function WelcomeBackdrop() {
  return (
    <div className="welcome-backdrop" aria-hidden="true">
      {discs.map((disc, index) => (
        <div
          key={index}
          className="bg-disc"
          style={{
            left: disc.x,
            top: disc.y,
            width: disc.size,
            height: disc.size,
            '--tilt': disc.tilt,
            '--spin': `${disc.spin}s`,
            '--drift': `${disc.drift}s`,
            '--depth': disc.depth,
            animationDelay: `${index * -3.7}s`,
          } as CSSProperties}
        >
          <div className="bg-disc__body">
            <div className="bg-disc__vinyl" style={{ animationDelay: `${index * -5.3}s` }} />
            <div className="bg-disc__sheen" />
          </div>
        </div>
      ))}
    </div>
  )
}
