import { beforeEach, describe, expect, it, vi } from 'vitest'

const fixtures = vi.hoisted(() => ({
  findReview: vi.fn(),
  deleteReview: vi.fn(),
  deleteTeacherReviews: vi.fn(),
}))

vi.mock('@/lib/db/models/Review', () => ({
  Review: { findById: fixtures.findReview, deleteOne: fixtures.deleteReview },
}))
vi.mock('@/lib/db/models/InstructorReview', () => ({
  InstructorReview: { deleteMany: fixtures.deleteTeacherReviews },
}))
vi.mock('@/lib/db/models/CertificateRequest', () => ({ CertificateRequest: {} }))
vi.mock('@/lib/db/models/Course', () => ({ Course: {} }))
vi.mock('@/lib/db/models/Enrollment', () => ({ Enrollment: {} }))
vi.mock('@/lib/progress/getCourseProgress', () => ({ getCourseProgressPercent: vi.fn() }))

import { computeJointPackStatus, deleteReviewPack } from './reviewPack'

beforeEach(() => vi.resetAllMocks())

describe('admin-added reviews', () => {
  const teachers = ['teacher-1', 'teacher-2']

  it('are approved on their own, without teacher reviews', () => {
    expect(computeJointPackStatus({
      courseStatus: 'approved', teacherReviews: [], expectedInstructorIds: teachers, addedByAdmin: true,
    })).toBe('approved')
  })

  it('follow their own rejected or pending status', () => {
    expect(computeJointPackStatus({
      courseStatus: 'rejected', teacherReviews: [], expectedInstructorIds: teachers, addedByAdmin: true,
    })).toBe('rejected')
    expect(computeJointPackStatus({
      courseStatus: 'pending', teacherReviews: [], expectedInstructorIds: teachers, addedByAdmin: true,
    })).toBe('pending')
  })

  it('student reviews are approved without waiting for missing teacher reviews', () => {
    expect(computeJointPackStatus({
      courseStatus: 'approved', teacherReviews: [], expectedInstructorIds: teachers,
    })).toBe('approved')
  })

  it('a written teacher review still counts: pending holds the pack, rejected rejects it', () => {
    expect(computeJointPackStatus({
      courseStatus: 'approved', teacherReviews: [{ instructor: 'teacher-1', status: 'pending' }], expectedInstructorIds: teachers,
    })).toBe('pending')
    expect(computeJointPackStatus({
      courseStatus: 'approved', teacherReviews: [{ instructor: 'teacher-1', status: 'rejected' }], expectedInstructorIds: teachers,
    })).toBe('rejected')
  })

  it('ignores reviews of teachers no longer on the course', () => {
    expect(computeJointPackStatus({
      courseStatus: 'approved', teacherReviews: [{ instructor: 'old-teacher', status: 'pending' }], expectedInstructorIds: teachers,
    })).toBe('approved')
  })
})

describe('deleteReviewPack', () => {
  it("deletes the course review and that student's teacher reviews for the course", async () => {
    fixtures.findReview.mockResolvedValue({ _id: 'review-id', student: 'student-id', course: 'course-id' })
    fixtures.deleteTeacherReviews.mockResolvedValue({ deletedCount: 2 })

    const result = await deleteReviewPack('review-id')

    expect(fixtures.deleteReview).toHaveBeenCalledWith({ _id: 'review-id' })
    expect(fixtures.deleteTeacherReviews).toHaveBeenCalledWith({ student: 'student-id', course: 'course-id' })
    expect(result).toEqual({ courseId: 'course-id', teacherReviewsDeleted: 2 })
  })

  it('reports not found for a missing review and deletes nothing', async () => {
    fixtures.findReview.mockResolvedValue(null)

    await expect(deleteReviewPack('missing')).rejects.toMatchObject({ status: 404 })
    expect(fixtures.deleteReview).not.toHaveBeenCalled()
    expect(fixtures.deleteTeacherReviews).not.toHaveBeenCalled()
  })
})
