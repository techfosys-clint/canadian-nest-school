import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { sendSms } from './sms'

beforeEach(() => {
  process.env.SMS_GATEWAY_BASE_URL = 'https://sms.example.test'
  process.env.SMS_GATEWAY_CLIENT_ID = 'client'
  process.env.SMS_GATEWAY_API_KEY = 'key'
})
afterEach(() => vi.unstubAllGlobals())

it('gives up on a gateway that does not answer instead of waiting forever', async () => {
  const controller = new AbortController()
  const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
  const fetchMock = vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError')))
  }))
  vi.stubGlobal('fetch', fetchMock)

  const result = sendSms('01711111111', 'hello')
  controller.abort() // what AbortSignal.timeout does after 15 seconds

  expect(await result).toBe(false)
  expect(timeoutSpy).toHaveBeenCalledWith(15_000)
  expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)
  timeoutSpy.mockRestore()
})

it('reports success only when the gateway confirms', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ response_code: 200 }), { status: 200 })))
  expect(await sendSms('01711111111', 'hello')).toBe(true)

  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ response_code: 401, message: 'IP not whitelisted' }), { status: 200 })))
  expect(await sendSms('01711111111', 'hello')).toBe(false)
})
