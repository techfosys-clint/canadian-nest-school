import { NextResponse, type NextRequest } from 'next/server'
import { verifyToken } from '@/lib/auth/auth'
import {
  isAccountSuspended,
  SUSPENDED_MESSAGE,
  type AccountKind,
} from '@/lib/auth/accountStatus'

const SESSION_COOKIES: Array<{ name: string; kind: AccountKind }> = [
  { name: 'student-token', kind: 'student' },
  { name: 'payload-token', kind: 'user' },
]

/** Pages that need a logged-in account. */
function isProtectedPage(pathname: string) {
  if (pathname === '/admin/login' || pathname.startsWith('/admin/super-admin')) return false
  if (pathname.startsWith('/courses/') && pathname.endsWith('/watch')) return true
  return ['/dashboard', '/admin', '/checkout', '/shop-checkout'].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
}

/**
 * Returns the names of session cookies on this request that belong to a
 * suspended account. Fails open on errors (e.g. database down) so a hiccup
 * never locks everyone out; the routes still check access themselves.
 */
export async function findSuspendedSessionCookies(
  request: NextRequest,
): Promise<string[]> {
  const suspended: string[] = []
  for (const { name, kind } of SESSION_COOKIES) {
    const token = request.cookies.get(name)?.value
    if (!token) continue
    const decoded = verifyToken(token)
    if (!decoded?.id) continue
    try {
      if (await isAccountSuspended(kind, String(decoded.id))) suspended.push(name)
    } catch (error) {
      console.error('Suspension check failed:', error)
    }
  }
  return suspended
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

  for (const name of suspendedCookies) {
    response.cookies.set({ name, value: '', path: '/', maxAge: 0 })
  }
  return response
}
