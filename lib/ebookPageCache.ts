/**
 * Short-lived in-memory cache of watermarked eBook pages, keyed per student
 * and page, so turning back and forth doesn't redraw the watermark each time.
 * Bounded by total size; oldest entries are dropped first.
 */
const TTL_MS = 10 * 60 * 1000
const MAX_BYTES = 80 * 1024 * 1024

const store = new Map<string, { data: Uint8Array; at: number }>()
let totalBytes = 0

export function getCachedPage(key: string): Uint8Array | null {
  const hit = store.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > TTL_MS) {
    totalBytes -= hit.data.byteLength
    store.delete(key)
    return null
  }
  return hit.data
}

export function setCachedPage(key: string, data: Uint8Array) {
  const existing = store.get(key)
  if (existing) totalBytes -= existing.data.byteLength
  store.set(key, { data, at: Date.now() })
  totalBytes += data.byteLength
  // Map keeps insertion order, so the first keys are the oldest.
  for (const [oldKey, entry] of store) {
    if (totalBytes <= MAX_BYTES) break
    totalBytes -= entry.data.byteLength
    store.delete(oldKey)
  }
}

export function clearPageCache() {
  store.clear()
  totalBytes = 0
}
