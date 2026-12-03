import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PUT } from './route'

const fixtures = vi.hoisted(() => ({
  batch: null as any,
  enrollmentExists: vi.fn(),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'admin-token' }) }),
}))
vi.mock('@/lib/auth/auth', () => ({ verifyToken: () => ({ id: 'admin-id' }) }))
vi.mock('@/lib/db/mongodb', () => ({ connectToDatabase: vi.fn() }))
vi.mock('@/lib/db/models/User', () => ({
  User: { findById: () => ({ lean: async () => ({ _id: 'admin-id', role: 'admin' }) }) },
}))
vi.mock('@/lib/db/models/Batch', () => ({
  Batch: { findById: async () => fixtures.batch },
}))
vi.mock('@/lib/db/models/Enrollment', () => ({
  Enrollment: { exists: fixtures.enrollmentExists },
}))

function makeBatch(students: string[] = []) {
  return {
    _id: 'batch-id',
    name: 'Batch-3',
    instructor: 'admin-id',
    startDate: new Date('2026-12-03T00:00:00+06:00'),
    endDate: new Date('2027-04-03T00:00:00+06:00'),
    joinOpensAt: new Date('2026-12-01T00:00:00+06:00'),
    joinClosesAt: new Date('2026-12-01T23:59:59+06:00'),
    students,
    maxStudents: 25,
    save: vi.fn(),
  }
}

function put(body: object) {
  return PUT(
    new Request('http://localhost/api/admin/batches/batch-id', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'batch-id' }) } as any,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  fixtures.enrollmentExists.mockResolvedValue(null)
})

describe('editing a batch', () => {
  it('changes the dates and join window of a batch nobody has joined', async () => {
    fixtures.batch = makeBatch()

    const res = await put({
      startDate: '2026-12-10',
      endDate: '2027-05-10',
      joinOpensAt: new Date('2026-12-01T00:00:00+06:00').toISOString(),
      joinClosesAt: new Date('2026-12-15T23:59:59+06:00').toISOString(),
    })

    expect(res.status).toBe(200)
    expect(fixtures.batch.startDate).toEqual(new Date('2026-12-10T00:00:00+06:00'))
    expect(fixtures.batch.endDate).toEqual(new Date('2027-05-10T00:00:00+06:00'))
    expect(fixtures.batch.joinClosesAt).toEqual(new Date('2026-12-15T23:59:59+06:00'))
    expect(fixtures.batch.save).toHaveBeenCalledOnce()
  })

  it('refuses to move the start date once students have joined', async () => {
    fixtures.batch = makeBatch(['student-1'])

    const res = await put({ startDate: '2026-12-10' })

    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/start date can no longer change/)
    expect(fixtures.batch.save).not.toHaveBeenCalled()
  })

  it('also refuses when a paid enrollment points at the batch', async () => {
    fixtures.batch = makeBatch()
    fixtures.enrollmentExists.mockResolvedValue({ _id: 'enrollment' })

    const res = await put({ startDate: '2026-12-10' })

    expect(res.status).toBe(400)
    expect(fixtures.batch.save).not.toHaveBeenCalled()
  })

  it('still lets the end date and join window change after students joined', async () => {
    fixtures.batch = makeBatch(['student-1'])

    const res = await put({
      endDate: '2027-06-03',
      joinClosesAt: new Date('2026-12-20T23:59:59+06:00').toISOString(),
    })

    expect(res.status).toBe(200)
    expect(fixtures.batch.endDate).toEqual(new Date('2027-06-03T00:00:00+06:00'))
    expect(fixtures.batch.save).toHaveBeenCalledOnce()
  })

  it('rejects an end date on or before the start date', async () => {
    fixtures.batch = makeBatch()

    const res = await put({ endDate: '2026-11-01' })

    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/end date must be after the start date/)
    expect(fixtures.batch.save).not.toHaveBeenCalled()
  })

  it('answers 404 for a batch that does not exist', async () => {
    fixtures.batch = null

    const res = await put({ name: 'x' })

    expect(res.status).toBe(404)
  })
})
