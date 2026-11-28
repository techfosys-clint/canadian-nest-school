import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/auth/auth'
import {
  getAccountSessionInfo,
  isTokenRevoked,
  SUSPENDED_MESSAGE,
  type AccountKind,
} from '@/lib/auth/accountStatus'

const SESSION_COOKIES: Array<{ name: string; kind: AccountKind }> = [
  { name: 'student-token', kind: 'student' },
  { name: 'payload-token', kind: 'user' },
]

/** Pages that need a logged-in account. */
export function isProtectedPage(pathname: string) {
  if (pathname === '/admin/login' || pathname.startsWith('/admin/super-admin')) return false
  if (pathname.startsWith('/courses/') && pathname.endsWith('/watch')) return true
  return ['/dashboard', '/admin', '/checkout', '/shop-checkout'].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
}

export type SessionCheck = {
  /** Cookies of suspended accounts. */
  suspended: string[]
  /** Cookies that were logged out, or predate a password change. */
  ended: string[]
}

/**
 * Checks the login cookies on this request. Fails open on errors (e.g.
 * database down) so a hiccup never locks everyone out; the routes still
 * check access themselves.
 */
export async function checkSessionCookies(request: NextRequest): Promise<SessionCheck> {
  const result: SessionCheck = { suspended: [], ended: [] }
  for (const { name, kind } of SESSION_COOKIES) {
    const token = request.cookies.get(name)?.value
    if (!token) continue
    const decoded = verifyToken(token)
    if (!decoded?.id) continue
    try {
      const info = await getAccountSessionInfo(kind, String(decoded.id))
      if (info.suspended) {
        result.suspended.push(name)
      } else if (
        Number(decoded.sv || 0) !== info.sessionVersion ||
        (await isTokenRevoked(token))
      ) {
        result.ended.push(name)
      }
    } catch (error) {
      console.error('Session check failed:', error)
    }
  }
  return result
}

/** Old name kept for callers that only care about suspension. */
export async function findSuspendedSessionCookies(request: NextRequest): Promise<string[]> {
  return (await checkSessionCookies(request)).suspended
}

function clearCookies(response: NextResponse, names: string[]) {
  for (const name of names) {
    response.cookies.set({ name, value: '', path: '/', maxAge: 0 })
  }
}

/** A copy of the request without the given cookies, so routes see "logged out". */
export function withoutCookies(request: NextRequest, names: string[]): NextRequest {
  if (names.length === 0) return request
  const headers = new Headers(request.headers)
  const kept = request.cookies
    .getAll()
    .filter((c) => !names.includes(c.name))
    .map((c) => `${c.name}=${c.value}`)
    .join('; ')
  if (kept) headers.set('cookie', kept)
  else headers.delete('cookie')
  return new NextRequest(request, { headers })
}

/**
 * Response for a request made with a suspended account's session, or null
 * when the request should continue. `continueResponse` builds the normal
 * response for public pages (the cookies are cleared on it).
 */
export function suspendedSessionResponse(
  request: NextRequest,
  pathname: string,
  suspendedCookies: string[],
  continueResponse: () => NextResponse,
): NextResponse | null {
  if (suspendedCookies.length === 0) return null
  // Logging out must always work.
  if (pathname === '/api/auth/logout') return null

  let response: NextResponse
  if (pathname.startsWith('/api/')) {
    response = NextResponse.json(
      { success: false, error: SUSPENDED_MESSAGE, code: 'ACCOUNT_SUSPENDED' },
      { status: 403 },
    )
  } else if (isProtectedPage(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = pathname.startsWith('/admin') ? '/admin/login' : '/login'
    url.search = '?suspended=1'
    response = NextResponse.redirect(url)
  } else {
    // Public page: let it load, just as a logged-out visitor.
    response = continueResponse()
  }

  clearCookies(response, suspendedCookies)
  return response
}

/**
 * Response for a request carrying a session that was logged out or ended by
 * a password change. Private pages go to the login page; everything else
 * continues as a logged-out request (the stale cookie is removed from the
 * request and cleared in the browser), so routes simply see no login.
 */
export function endedSessionResponse(
  request: NextRequest,
  pathname: string,
  endedCookies: string[],
  continueWith: (req: NextRequest) => NextResponse,
): NextResponse | null {
  if (endedCookies.length === 0) return null

  let response: NextResponse
  if (isProtectedPage(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = pathname.startsWith('/admin') ? '/admin/login' : '/login'
    url.search = ''
    response = NextResponse.redirect(url)
  } else {
    response = continueWith(withoutCookies(request, endedCookies))
  }
  clearCookies(response, endedCookies)
  return response
}
