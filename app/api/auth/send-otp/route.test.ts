import { beforeEach, expect, it, vi } from 'vitest'
import { POST } from './route'

const fixtures = vi.hoisted(() => ({ sendSms: vi.fn(), resendSms: vi.fn() }))

vi.mock('@/lib/db/mongodb', () => ({ connectToDatabase: vi.fn() }))
vi.mock('@/lib/db/models/Student', () => ({ Student: { findOne: async () => null } }))
vi.mock('@/lib/db/models/OtpVerification', () => ({
  OtpVerification: { exists: async () => null, findOneAndUpdate: vi.fn() },
}))
vi.mock('@/lib/rateLimit', () => ({ rateLimit: () => ({ allowed: true, resetIn: 0 }) }))
vi.mock('@/lib/sms', () => ({
  generateOtp: () => '123456',
  hashOtp: () => 'hash',
  buildOtpMessage: () => 'message',
  sendSms: fixtures.sendSms,
  resendSms: fixtures.resendSms,
}))

const send = () =>
  POST(new Request('http://localhost/api/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone: '01711111111' }),
  }))

beforeEach(() => vi.resetAllMocks())

it('answers with a JSON error that is not a 5xx when the SMS gateway fails', async () => {
  fixtures.sendSms.mockResolvedValue(false)

  const res = await send()

  // 502/504 from the site get replaced by Cloudflare's HTML error page.
  expect(res.status).toBe(424)
  expect(await res.json()).toEqual({ success: false, error: 'Failed to send OTP. Please try again.' })
})

it('confirms when the SMS was sent', async () => {
  fixtures.sendSms.mockResolvedValue(true)

  const res = await send()

  expect(res.status).toBe(200)
  expect((await res.json()).success).toBe(true)
})
