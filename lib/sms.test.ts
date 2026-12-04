import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resendSms, sendSms } from './sms'

const ok = (data: object) => new Response(JSON.stringify(data), { status: 200 })
const fail = (status: number, code: string) =>
  new Response(JSON.stringify({ success: false, error: { code, message: code } }), { status })

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  process.env.FOXSES_API_KEY = 'fxc_live_test'
  delete process.env.FOXSES_SENDER_ID
  delete process.env.FOXSES_BASE_URL
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('sending SMS through Foxses Cloud', () => {
  it('posts to /send with the bearer key, a local number and the message', async () => {
    fetchMock.mockResolvedValue(ok({ success: true, status: 'submitted', message_id: 'fxm_1' }))

    expect(await sendSms('+8801711111111', 'Your code is 123456')).toBe(true)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://cloud.foxses.com/api/v1/sms/send')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer fxc_live_test')
    expect(JSON.parse(init.body)).toEqual({ recipient: '01711111111', message: 'Your code is 123456' })
  })

  it('adds the approved sender name when one is configured', async () => {
    process.env.FOXSES_SENDER_ID = 'CNSchool'
    fetchMock.mockResolvedValue(ok({ success: true, status: 'submitted' }))

    await sendSms('01711111111', 'hello')

    expect(JSON.parse(fetchMock.mock.calls[0][1].body).sender_id).toBe('CNSchool')
  })

  it('uses a custom base address without a trailing slash problem', async () => {
    process.env.FOXSES_BASE_URL = 'https://sms.example.test/api/v1/sms/'
    fetchMock.mockResolvedValue(ok({ success: true }))

    await sendSms('01711111111', 'hello')

    expect(fetchMock.mock.calls[0][0]).toBe('https://sms.example.test/api/v1/sms/send')
  })

  it('counts an "unknown" status as sent, since the message may still arrive', async () => {
    fetchMock.mockResolvedValue(ok({ success: true, status: 'unknown' }))
    expect(await sendSms('01711111111', 'hello')).toBe(true)
  })

  it.each([
    [402, 'INSUFFICIENT_BALANCE'],
    [403, 'IP_NOT_ALLOWED'],
    [401, 'INVALID_API_KEY'],
    [422, 'INVALID_RECIPIENT'],
  ])('reports %s %s as not sent and logs the code', async (status, code) => {
    fetchMock.mockResolvedValue(fail(status, code))

    expect(await sendSms('01711111111', 'hello')).toBe(false)
    expect(String(vi.mocked(console.error).mock.calls[0][0])).toContain(code)
  })

  it('retries once when the route is busy', async () => {
    vi.useFakeTimers()
    fetchMock
      .mockResolvedValueOnce(fail(503, 'ROUTE_BUSY'))
      .mockResolvedValueOnce(ok({ success: true, status: 'submitted' }))

    const result = sendSms('01711111111', 'hello')
    await vi.advanceTimersByTimeAsync(1_000)

    expect(await result).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not send at all without an API key', async () => {
    delete process.env.FOXSES_API_KEY

    expect(await sendSms('01711111111', 'hello')).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('gives up on a provider that does not answer instead of waiting forever', async () => {
    const controller = new AbortController()
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
    fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError')))
    }))

    const result = sendSms('01711111111', 'hello')
    controller.abort() // what AbortSignal.timeout does after 15 seconds

    expect(await result).toBe(false)
    expect(timeoutSpy).toHaveBeenCalledWith(15_000)
  })

  it('sends a resent verification code as a normal message (it carries a new code)', async () => {
    fetchMock.mockResolvedValue(ok({ success: true }))

    expect(await resendSms('01711111111', 'Your new code is 654321')).toBe(true)
    expect(fetchMock.mock.calls[0][0]).toBe('https://cloud.foxses.com/api/v1/sms/send')
  })
})
