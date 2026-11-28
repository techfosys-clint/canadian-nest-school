import type { NextRequest } from 'next/server'
import { localeRouting } from '@/lib/proxy/localeRouting'
import {
  findSuspendedSessionCookies,
  suspendedSessionResponse,
} from '@/lib/proxy/suspendedSession'
import { stripLocalePrefix } from '@/lib/i18n/path'

/**
 * Runs before every page and API request (Next.js 16 "proxy", formerly
 * middleware; always on the Node.js runtime).
 *
 * 1. Accounts suspended by an admin lose their session: API calls get a
 *    403, private pages redirect to the login page, public pages load as a
 *    logged-out visitor. Status is cached ~1 minute per account.
 * 2. Locale routing (Bangla default, /en prefix for English).
 */
export async function proxy(request: NextRequest) {
  const pathname = stripLocalePrefix(request.nextUrl.pathname)
  const suspendedCookies = await findSuspendedSessionCookies(request)
  const blocked = suspendedSessionResponse(
    request,
    pathname,
    suspendedCookies,
    () => localeRouting(request),
  )
  if (blocked) return blocked
  return localeRouting(request)
}

export const config = {
  matcher: [
    /*
     * Match all pathnames except static assets and Next internals.
     * Locale rewrite + auth no-store + suspension check run here.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
}
