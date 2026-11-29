import sharp from 'sharp'
import { getPurchasedEbook } from '@/lib/purchasedEbook'
import { getFromStorage } from '@/lib/storage'
import { rateLimit } from '@/lib/rateLimit'
import { watermarkSvg, watermarkText } from '@/lib/ebookWatermark'
import { getCachedPage, setCachedPage } from '@/lib/ebookPageCache'

// Plenty for normal reading, but stops a script downloading whole books.
const PAGES_PER_HOUR = 300

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; page: string }> }) {
  const { id, page } = await params
  const ebook = await getPurchasedEbook(id)
  const index = Number(page)
  const key = Number.isSafeInteger(index) && index > 0 ? ebook?.ebookPages?.[index - 1] : undefined
  if (!ebook || !key || !/^[a-f0-9-]{36}\.webp$/.test(key)) return new Response(null, { status: 404 })

  const headers = {
    'Content-Type': 'image/webp',
    // The student's own browser may reuse the page for a few minutes (fast
    // page turns); shared caches never store it.
    'Cache-Control': 'private, max-age=600',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline',
  }

  const watermark = watermarkText({ ...ebook.viewer, orderId: ebook.orderId })
  const cacheKey = `${ebook.viewer.id}:${key}:${watermark}`
  const cached = getCachedPage(cacheKey)
  if (cached) return new Response(Uint8Array.from(cached), { headers })

  const { allowed, resetIn } = rateLimit(`ebook_pages_${ebook.viewer.id}`, PAGES_PER_HOUR, 3600)
  if (!allowed) {
    return new Response(
      JSON.stringify({ error: `Page limit reached. Please continue reading in ${Math.ceil(resetIn / 60)} minutes.` }),
      { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': String(resetIn) } },
    )
  }

  const asset = await getFromStorage(key, 'ebooks')
  if (!asset) return new Response(null, { status: 404 })
  const image = sharp(asset.buffer)
  const { width = 1200, height = 1600 } = await image.metadata()
  const mark = watermarkSvg(width, height, watermark)
  const rendered = new Uint8Array(await image.composite([{ input: mark }]).webp().toBuffer())
  setCachedPage(cacheKey, rendered)
  return new Response(Uint8Array.from(rendered), { headers })
}
