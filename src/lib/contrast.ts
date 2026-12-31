/** WCAG contrast, for text and icons that sit on an accent colour. */

const channel = (v: number) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16)
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

export function contrast(a: string, b: string): number {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** White on an accent while it reads (4.5 to 1), else near-black: gold and orange need dark text. */
export function inkOn(background: string): string {
  return contrast('#ffffff', background) >= 4.5 ? '#ffffff' : '#18181b'
}
