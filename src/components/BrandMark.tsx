/** Flat record glyph: the product's mark, one solid accent tile. */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 18 18" fill="none">
        <circle cx="9" cy="9" r="7.25" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="9" cy="9" r="2" fill="currentColor" />
      </svg>
    </span>
  )
}
