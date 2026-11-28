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

/** SVG overlay (same size as the page) with the text repeated diagonally. */
export function watermarkSvg(width: number, height: number, text: string): Buffer {
  const fontSize = Math.max(14, Math.floor(width / 36))
  const rowHeight = fontSize * 7
  const safe = escapeXml(text)
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<defs><pattern id="mark" width="${width}" height="${rowHeight}" patternUnits="userSpaceOnUse">` +
      `<text x="${fontSize}" y="${fontSize * 2.5}" fill="#475569" fill-opacity=".38" ` +
      `font-family="sans-serif" font-size="${fontSize}">${safe}</text>` +
      `<text x="${Math.floor(width / 2)}" y="${fontSize * 5.5}" fill="#475569" fill-opacity=".38" ` +
      `font-family="sans-serif" font-size="${fontSize}">${safe}</text>` +
      `</pattern></defs><rect width="100%" height="100%" fill="url(#mark)"/></svg>`,
  )
}
