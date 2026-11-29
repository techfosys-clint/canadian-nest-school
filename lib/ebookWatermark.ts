/**
 * Builds the faint repeated watermark drawn over every e-book page. It names
 * the buyer (name + phone), so screenshots that get shared can be traced.
 */

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** "Rahim Ahmed · 01712345678", trimmed to a sensible length. */
export function watermarkText(viewer: { name?: string; phone?: string; orderId?: string }) {
  const name = (viewer.name || '').replace(/\s+/g, ' ').trim().slice(0, 60)
  const phone = (viewer.phone || '').replace(/[^\d+]/g, '').slice(0, 20)
  const parts = [name, phone].filter(Boolean)
  if (parts.length === 0 && viewer.orderId) parts.push(`Order ${viewer.orderId}`)
  return parts.join(' · ')
}

/** How many times the text appears on each page, and how strongly. */
export const WATERMARK_MARKS_PER_PAGE = 4
export const WATERMARK_OPACITY = 0.16

/**
 * SVG overlay (same size as the page) with the text placed a few times down
 * the page, alternating left and right, in a light grey.
 */
export function watermarkSvg(width: number, height: number, text: string): Buffer {
  const fontSize = Math.max(14, Math.floor(width / 36))
  const safe = escapeXml(text)
  const gap = height / WATERMARK_MARKS_PER_PAGE
  const marks = Array.from({ length: WATERMARK_MARKS_PER_PAGE }, (_, i) => {
    const y = Math.round(gap * i + gap / 2)
    const right = i % 2 === 1
    return (
      `<text x="${right ? width - fontSize : fontSize}" y="${y}" text-anchor="${right ? 'end' : 'start'}" ` +
      `fill="#475569" fill-opacity="${WATERMARK_OPACITY}" font-family="sans-serif" font-size="${fontSize}">${safe}</text>`
    )
  }).join('')
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${marks}</svg>`,
  )
}
