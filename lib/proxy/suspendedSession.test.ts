import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/auth/auth', () => ({ verifyToken: vi.fn() }))
vi.mock('@/lib/auth/accountStatus', () => ({
  isAccountSuspended: vi.fn(),
  SUSPENDED_MESSAGE: 'Your account has been suspended. Please contact support.',
}))

import { NextRequest, NextResponse } from 'next/server'
import { suspendedSessionResponse } from './suspendedSession'

const req = (path: string) => new NextRequest(new URL(`https://example.com${path}`))
const next = () => NextResponse.next()

function clearedCookie(res: NextResponse, name: string) {
  const header = res.headers.get('set-cookie') || ''
  return header.includes(`${name}=;`) || header.includes(`${name}=,`) || /Max-Age=0/i.test(header)
}

describe('suspendedSessionResponse', () => {
  it('does nothing when no session is suspended', () => {
    expect(suspendedSessionResponse(req('/dashboard'), '/dashboard', [], next)).toBeNull()
  })

  it('always lets logout through', () => {
    expect(
      suspendedSessionResponse(req('/api/auth/logout'), '/api/auth/logout', ['student-token'], next),
    ).toBeNull()
  })

  it('refuses API calls with 403 and clears the cookie', async () => {
    const res = suspendedSessionResponse(req('/api/progress'), '/api/progress', ['student-token'], next)!
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe('ACCOUNT_SUSPENDED')
    expect(clearedCookie(res, 'student-token')).toBe(true)
  })

  it('sends private student pages to /login?suspended=1', () => {
    const res = suspendedSessionResponse(req('/dashboard/courses'), '/dashboard/courses', ['student-token'], next)!
    expect(res.status).toBe(307)
    const location = new URL(res.headers.get('location')!)
    expect(location.pathname).toBe('/login')
    expect(location.search).toBe('?suspended=1')
  })

  it('sends admin pages to /admin/login?suspended=1', () => {
    const res = suspendedSessionResponse(req('/admin/courses'), '/admin/courses', ['payload-token'], next)!
    const location = new URL(res.headers.get('location')!)
    expect(location.pathname).toBe('/admin/login')
  })

  it('protects the course player and checkout pages', () => {
    for (const path of ['/courses/abc/watch', '/checkout/abc', '/shop-checkout']) {
      const res = suspendedSessionResponse(req(path), path, ['student-token'], next)!
      expect(new URL(res.headers.get('location')!).pathname).toBe('/login')
    }
  })

  it('lets public pages load as a logged-out visitor', () => {
    const res = suspendedSessionResponse(req('/courses'), '/courses', ['student-token'], next)!
    expect(res.headers.get('location')).toBeNull()
    expect(clearedCookie(res, 'student-token')).toBe(true)
  })

  it('does not redirect the admin login page to itself', () => {
    const res = suspendedSessionResponse(req('/admin/login'), '/admin/login', ['payload-token'], next)!
    expect(res.headers.get('location')).toBeNull()
  })
})
