import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { verifyToken } from '@/lib/auth/auth'
import { revokeToken } from '@/lib/auth/accountStatus'

const SESSION_COOKIES = ['student-token', 'payload-token']

export async function POST() {
  try {
    const cookieStore = await cookies()

    // Record the current login tokens as ended, so a copy of the cookie
    // (another tab's leftover, or a stolen one) stops working too — not just
    // the cookie in this browser. Failure here must not block logging out.
    for (const name of SESSION_COOKIES) {
      const token = cookieStore.get(name)?.value
      if (!token) continue
      const decoded = verifyToken(token)
      if (!decoded) continue
      try {
        await revokeToken(token, typeof decoded.exp === 'number' ? decoded.exp : undefined)
      } catch (err) {
        console.error('Failed to record logged-out token:', err)
      }
    }

    // Clear the httpOnly session token cookies from the server side
    for (const name of SESSION_COOKIES) {
      cookieStore.set({
        name,
        value: '',
        httpOnly: true,
        path: '/',
        expires: new Date(0), // Instantly expire cookie
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Logged out successfully on server.',
    })
  } catch (error: any) {
    console.error('Logout Server Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to process logout.' },
      { status: 500 }
    )
  }
}
