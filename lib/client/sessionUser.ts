'use client'

/**
 * Shared, short-lived copy of the `/api/auth/me` answer for the student
 * dashboard. The dashboard layout and each dashboard page all need the
 * logged-in user; without this every page change made the same request
 * twice before any page data could load.
 *
 * - Requests made at the same time share one network call.
 * - A successful (logged-in) answer is reused for CACHE_MS. Failures are
 *   never reused, so a logged-out state is always re-checked.
 * - Logout reloads the page, which clears this memory. Call
 *   `clearSessionCache()` after anything that changes the user (profile edit).
 *
 * Returns a fresh `Response` each time, so callers can keep using
 * `res.ok` / `await res.json()` exactly like `fetch`.
 */
const CACHE_MS = 60_000

type Cached = { status: number; body: string; at: number }

let cached: Cached | null = null
let inFlight: Promise<Cached> | null = null

function toResponse(entry: Cached) {
  return new Response(entry.body, {
    status: entry.status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export async function fetchSession(): Promise<Response> {
  if (cached && Date.now() - cached.at < CACHE_MS) return toResponse(cached)

  if (!inFlight) {
    inFlight = fetch('/api/auth/me', { cache: 'no-store' })
      .then(async (res) => {
        const entry: Cached = { status: res.status, body: await res.text(), at: Date.now() }
        let authenticated = false
        try {
          authenticated = res.ok && JSON.parse(entry.body)?.authenticated === true
        } catch {
          authenticated = false
        }
        cached = authenticated ? entry : null
        return entry
      })
      .finally(() => {
        inFlight = null
      })
  }

  return toResponse(await inFlight)
}

export function clearSessionCache() {
  cached = null
}
