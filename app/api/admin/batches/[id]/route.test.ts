import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PUT } from './route'

const fixtures = vi.hoisted(() => ({
  batch: null as any,
  enrollmentExists: vi.fn(),
  role: 'admin',
  userCount: vi.fn(),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'admin-token' }) }),
}))
vi.mock('@/lib/auth/auth', () => ({ verifyToken: () => ({ id: 'user-id' }) }))
vi.mock('@/lib/db/mongodb', () => ({ connectToDatabase: vi.fn() }))
vi.mock('@/lib/db/models/User', () => ({
  User: {
    findById: () => ({ lean: async () => ({ _id: 'user-id', role: fixtures.role }) }),
    countDocuments: fixtures.userCount,
  },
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
  fixtures.role = 'admin'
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

describe('batch instructors', () => {
  const MAIN = '64b000000000000000000001'
  const CO = '64b000000000000000000002'

  it('lets an admin set several instructors, the first being the main one', async () => {
    fixtures.batch = makeBatch()
    fixtures.userCount.mockResolvedValue(2)

    const res = await put({ instructors: [MAIN, CO] })

    expect(res.status).toBe(200)
    expect(fixtures.batch.instructor).toBe(MAIN)
    expect(fixtures.batch.instructors).toEqual([MAIN, CO])
  })

  it('refuses an empty instructor list or an instructor that does not exist', async () => {
    fixtures.batch = makeBatch()
    expect((await put({ instructors: [] })).status).toBe(400)

    fixtures.userCount.mockResolvedValue(1)
    expect((await put({ instructors: [MAIN, CO] })).status).toBe(400)
    expect(fixtures.batch.save).not.toHaveBeenCalled()
  })

  it('lets a co-instructor edit the batch, but not someone who does not teach it', async () => {
    fixtures.role = 'instructor'
    fixtures.batch = { ...makeBatch(), instructor: MAIN, instructors: [MAIN, 'user-id'] }
    expect((await put({ name: 'Batch-3 (evening)' })).status).toBe(200)

    fixtures.batch = { ...makeBatch(), instructor: MAIN, instructors: [MAIN, CO] }
    expect((await put({ name: 'x' })).status).toBe(403)
  })
})
