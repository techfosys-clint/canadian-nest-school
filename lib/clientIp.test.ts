import { afterEach, describe, expect, it, vi } from 'vitest'
import { getClientIp } from './clientIp'
import { clearFailures, isRateLimited, recordFailure } from './rateLimit'

describe('getClientIp', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('uses the address our proxy appended, not the one the visitor sent', () => {
    const h = new Headers({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9' })
    expect(getClientIp(h)).toBe('203.0.113.9')
  })

  it('a faked header alone cannot change the counted address', () => {
    const a = new Headers({ 'x-forwarded-for': 'fake-1, 198.51.100.7' })
    const b = new Headers({ 'x-forwarded-for': 'fake-2, 198.51.100.7' })
    expect(getClientIp(a)).toBe(getClientIp(b))
  })

  it('falls back to x-real-ip, then unknown', () => {
    expect(getClientIp(new Headers({ 'x-real-ip': '192.0.2.1' }))).toBe('192.0.2.1')
    expect(getClientIp(new Headers())).toBe('unknown')
  })

  it('uses a configured CDN header when CLIENT_IP_HEADER is set', () => {
    vi.stubEnv('CLIENT_IP_HEADER', 'cf-connecting-ip')
    const h = new Headers({ 'cf-connecting-ip': '192.0.2.50', 'x-forwarded-for': '172.70.0.1' })
    expect(getClientIp(h)).toBe('192.0.2.50')
  })
})

describe('failure-only rate limit', () => {
  it('limits after N failures and resets on success', () => {
    const key = 'test_login_acct_01700000000'
    clearFailures(key)
    for (let i = 0; i < 9; i++) recordFailure(key, 900)
    expect(isRateLimited(key, 10).limited).toBe(false)
    recordFailure(key, 900)
    expect(isRateLimited(key, 10).limited).toBe(true)
    expect(isRateLimited(key, 10).resetIn).toBeGreaterThan(0)
    clearFailures(key)
    expect(isRateLimited(key, 10).limited).toBe(false)
  })
})
