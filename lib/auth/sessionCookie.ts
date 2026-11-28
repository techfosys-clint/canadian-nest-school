import type { NextResponse } from 'next/server'

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/** Sets the login cookie the same way login does (365 days, httpOnly). */
export function setSessionCookie(
  response: NextResponse,
  kind: 'student' | 'user',
  token: string,
) {
  response.cookies.set({
    name: kind === 'student' ? 'student-token' : 'payload-token',
    value: token,
    httpOnly: true,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: ONE_YEAR_SECONDS,
  })
}
