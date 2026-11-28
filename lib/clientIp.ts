/**
 * The visitor's IP address for rate limiting.
 *
 * Browsers can send their own `X-Forwarded-For` header, and proxies append
 * to it, so its FIRST entry is whatever the visitor typed. The LAST entry is
 * the one our own reverse proxy (Coolify/Traefik) added, i.e. the address
 * that actually connected to the server, so that's the one used.
 *
 * Behind a CDN such as Cloudflare, every request arrives from the CDN, so
 * set CLIENT_IP_HEADER to the header the CDN guarantees (for Cloudflare:
 * `cf-connecting-ip`). Only set it when the site really is behind that CDN,
 * because otherwise visitors could fake the header.
 */
export function getClientIp(headers: Headers): string {
  const configured = process.env.CLIENT_IP_HEADER?.trim().toLowerCase()
  if (configured) {
    const value = headers.get(configured)?.split(',')[0]?.trim()
    if (value) return value
  }

  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean)
    if (parts.length > 0) return parts[parts.length - 1]
  }

  return headers.get('x-real-ip')?.trim() || 'unknown'
}
