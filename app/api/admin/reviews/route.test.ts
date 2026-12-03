import { beforeEach, expect, it, vi } from 'vitest'
import { POST } from './route'

const fixtures = vi.hoisted(() => ({
  createReview: vi.fn(),
  upsertTeacherReview: vi.fn(),
  course: null as any,
}))

vi.mock('@/lib/db/mongodb', () => ({ connectToDatabase: vi.fn() }))
vi.mock('@/lib/auth/auth', () => ({ getAuthorizedUser: async () => ({ _id: 'admin-id', role: 'admin' }) }))
vi.mock('@/lib/db/models/Review', () => ({ Review: { create: fixtures.createReview } }))
vi.mock('@/lib/db/models/Student', () => ({ Student: { findOne: vi.fn(), create: vi.fn() } }))
vi.mock('@/lib/db/models/Course', () => ({
  Course: { findById: () => ({ select: () => ({ lean: async () => fixtures.course }) }) },
}))
vi.mock('@/lib/db/models/InstructorReview', () => ({
  InstructorReview: { findOneAndUpdate: fixtures.upsertTeacherReview },
}))

const post = (body: object) =>
  POST(new Request('http://localhost/api/admin/reviews', { method: 'POST', body: JSON.stringify(body) }))

const base = { course: 'course-id', studentId: 'student-id', rating: 5, comment: 'Great course', status: 'approved' }

beforeEach(() => {
  vi.resetAllMocks()
  fixtures.course = { instructors: ['teacher-1', 'teacher-2'] }
  fixtures.createReview.mockImplementation(async (doc: object) => doc)
})

it('saves a teacher review for each teacher with a comment, with the same status', async () => {
  const res = await post({
    ...base,
    teacherReviews: [
      { instructor: 'teacher-1', rating: 4, comment: '  Very patient  ' },
      { instructor: 'teacher-2', rating: 5, comment: '' }, // skipped
    ],
  })

  expect(res.status).toBe(201)
  expect(fixtures.createReview).toHaveBeenCalledWith(expect.objectContaining({ status: 'approved', addedByAdmin: true }))
  expect(fixtures.upsertTeacherReview).toHaveBeenCalledOnce()
  expect(fixtures.upsertTeacherReview).toHaveBeenCalledWith(
    { student: 'student-id', course: 'course-id', instructor: 'teacher-1' },
    { $set: { rating: '4', comment: 'Very patient', status: 'approved' } },
    { upsert: true, setDefaultsOnInsert: true },
  )
  expect((await res.json()).teacherReviewsSaved).toBe(1)
})

it('works without any teacher reviews', async () => {
  const res = await post(base)

  expect(res.status).toBe(201)
  expect(fixtures.upsertTeacherReview).not.toHaveBeenCalled()
})

it('refuses a teacher review for someone who does not teach the course, saving nothing', async () => {
  const res = await post({ ...base, teacherReviews: [{ instructor: 'stranger', rating: 5, comment: 'Hi' }] })

  expect(res.status).toBe(400)
  expect(fixtures.createReview).not.toHaveBeenCalled()
})

it('refuses an invalid teacher rating', async () => {
  const res = await post({ ...base, teacherReviews: [{ instructor: 'teacher-1', rating: 9, comment: 'Hi' }] })

  expect(res.status).toBe(400)
  expect(fixtures.createReview).not.toHaveBeenCalled()
})
