import type { NextRequest } from 'next/server'
import { localeRouting } from '@/lib/proxy/localeRouting'
import {
  checkSessionCookies,
  endedSessionResponse,
  suspendedSessionResponse,
} from '@/lib/proxy/suspendedSession'
import { stripLocalePrefix } from '@/lib/i18n/path'

/**
 * Runs before every page and API request (Next.js 16 "proxy", formerly
 * middleware; always on the Node.js runtime).
 *
 * 1. Accounts suspended by an admin lose their session: API calls get a
 *    403, private pages redirect to the login page, public pages load as a
 *    logged-out visitor.
 * 2. Logged-out tokens and tokens from before a password change stop
 *    working: the request continues as logged out (private pages go to the
 *    login page).
 * 3. Locale routing (Bangla default, /en prefix for English).
 *
 * Account status is cached ~1 minute per account.
 */
export async function proxy(request: NextRequest) {
  const pathname = stripLocalePrefix(request.nextUrl.pathname)
  const sessions = await checkSessionCookies(request)

  const suspended = suspendedSessionResponse(
    request,
    pathname,
    sessions.suspended,
    () => localeRouting(request),
  )
  if (suspended) return suspended

  const ended = endedSessionResponse(request, pathname, sessions.ended, localeRouting)
  if (ended) return ended

  return localeRouting(request)
}

export const config = {
  matcher: [
    /*
     * Match all pathnames except static assets and Next internals.
     * Locale rewrite + auth no-store + session checks run here.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
}
