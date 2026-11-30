import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const ok = () => new Response(JSON.stringify({ authenticated: true, user: { id: 'u1' } }), { status: 200 })
const loggedOut = () => new Response(JSON.stringify({ authenticated: false }), { status: 401 })

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.resetModules()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

it('shares one /api/auth/me request between the layout and the page', async () => {
  fetchMock.mockImplementation(async () => ok())
  const { fetchSession } = await import('./sessionUser')

  const [a, b] = await Promise.all([fetchSession(), fetchSession()])
  const c = await fetchSession()

  expect(fetchMock).toHaveBeenCalledOnce()
  for (const res of [a, b, c]) {
    expect(res.ok).toBe(true)
    expect((await res.json()).user.id).toBe('u1')
  }
})

it('never reuses a logged-out answer', async () => {
  fetchMock.mockImplementationOnce(async () => loggedOut()).mockImplementationOnce(async () => ok())
  const { fetchSession } = await import('./sessionUser')

  expect((await fetchSession()).status).toBe(401)
  expect((await fetchSession()).ok).toBe(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('asks again after clearSessionCache (e.g. profile edited)', async () => {
  fetchMock.mockImplementation(async () => ok())
  const { fetchSession, clearSessionCache } = await import('./sessionUser')

  await fetchSession()
  clearSessionCache()
  await fetchSession()

  expect(fetchMock).toHaveBeenCalledTimes(2)
})
