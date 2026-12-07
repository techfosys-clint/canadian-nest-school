import { NextResponse } from 'next/server'
import { getAuthorizedUser } from '@/lib/auth/auth'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Course } from '@/lib/db/models/Course'
import { InstructorReview } from '@/lib/db/models/InstructorReview'
import { Review } from '@/lib/db/models/Review'
import { revalidatePath } from 'next/cache'
import {
  computeJointPackStatus,
  deleteReviewPack,
  getCourseInstructorIds,
  moderateReviewPack,
} from '@/lib/reviews/reviewPack'
import mongoose from 'mongoose'
import '@/lib/db/models/Student'
import '@/lib/db/models/User'
import { getPackModerator } from '@/lib/reviews/moderationAccess'

export const dynamic = 'force-dynamic'

/** Admin/staff: list course reviews packed with teacher reviews */
export async function GET() {
  try {
    await connectToDatabase()

    const user = await getAuthorizedUser(['admin', 'staff'], 'reviews')
    if (!user) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
    }

    const courseReviews = await Review.find()
      .populate({ path: 'course', select: 'title slug' })
      .populate({ path: 'student', select: 'name email' })
      .sort({ createdAt: -1 })
      .lean()

    const studentCoursePairs = courseReviews.map((r: any) => ({
      studentId: r.student?._id?.toString() || r.student?.toString(),
      courseId: r.course?._id?.toString() || r.course?.toString(),
      reviewId: r._id.toString(),
    }))

    const pairFilters = studentCoursePairs
      .filter((p) => p.studentId && p.courseId)
      .map((p) => ({ student: p.studentId, course: p.courseId }))

    const instructorReviews =
      pairFilters.length === 0
        ? []
        : await InstructorReview.find({ $or: pairFilters })
            .populate({ path: 'instructor', select: 'name designation' })
            .lean()

    const teacherMap = new Map<string, any[]>()
    for (const ir of instructorReviews as any[]) {
      const key = `${ir.student.toString()}:${ir.course.toString()}`
      const list = teacherMap.get(key) || []
      list.push({
        id: ir._id.toString(),
        instructorId: ir.instructor?._id?.toString() || ir.instructor?.toString() || '',
        instructor: ir.instructor?._id?.toString() || ir.instructor?.toString() || '',
        teacherName: ir.instructor?.name || 'Instructor',
        rating: Number(ir.rating) || 0,
        comment: ir.comment,
        status: ir.status,
      })
      teacherMap.set(key, list)
    }

    const courseIds = [
      ...new Set(
        courseReviews
          .map((r: any) => r.course?._id?.toString())
          .filter(Boolean) as string[],
      ),
    ]
    const coursesLean = await Course.find({ _id: { $in: courseIds } })
      .select('instructor instructors')
      .lean()
    const courseInstructorIds = new Map<string, string[]>()
    for (const c of coursesLean as any[]) {
      courseInstructorIds.set(c._id.toString(), getCourseInstructorIds(c))
    }

    const packs = courseReviews.map((r: any) => {
      const studentId = r.student?._id?.toString() || ''
      const courseId = r.course?._id?.toString() || ''
      const teacherReviews = teacherMap.get(`${studentId}:${courseId}`) || []
      const expectedInstructorIds = courseInstructorIds.get(courseId) || []

      const addedByAdmin = Boolean(r.addedByAdmin)
      const jointStatus = computeJointPackStatus({
        courseStatus: r.status,
        teacherReviews,
        expectedInstructorIds,
        addedByAdmin,
      })

      return {
        id: r._id.toString(),
        jointStatus,
        addedByAdmin,
        expectedInstructorCount: expectedInstructorIds.length,
        teachersIncomplete:
          !addedByAdmin &&
          expectedInstructorIds.length > 0 &&
          jointStatus !== 'approved' &&
          !teacherReviews.some((t: any) => t.status === 'rejected') &&
          (teacherReviews.length < expectedInstructorIds.length ||
            expectedInstructorIds.some(
              (id) => !teacherReviews.some((t: any) => t.instructorId === id),
            )),
        courseReview: {
          _id: r._id.toString(),
          rating: r.rating,
          comment: r.comment,
          status: r.status,
          createdAt: r.createdAt,
          course: r.course
            ? { title: r.course.title, slug: r.course.slug }
            : undefined,
          student: r.student
            ? { name: r.student.name, email: r.student.email }
            : undefined,
        },
        teacherReviews,
      }
    })

    return NextResponse.json({ success: true, packs })
  } catch (error: any) {
    console.error('GET /api/admin/reviews/packs error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to load review packs.' },
      { status: 500 },
    )
  }
}

/** Admin/staff: approve/reject course + teacher reviews together */
export async function POST(request: Request) {
  try {
    await connectToDatabase()

    const user = await getAuthorizedUser(['admin', 'staff'], 'reviews')
    if (!user) {
      return NextResponse.json(
        { error: 'Forbidden: Insufficient permissions.' },
        { status: 403 },
      )
    }

    const body = await request.json()
    const { reviewId, status } = body

    if (!reviewId || !['approved', 'rejected', 'pending'].includes(status)) {
      return NextResponse.json({ error: 'Invalid parameters provided.' }, { status: 400 })
    }

    const { courseId } = await moderateReviewPack(reviewId, status)

    const course = await Course.findById(courseId).lean()
    const slug = (course as any)?.slug

    if (slug) {
      try {
        revalidatePath('/')
        revalidatePath('/courses')
        revalidatePath('/instructors')
        revalidatePath(`/courses/${slug}`)
      } catch (cacheError) {
        console.error('Failed to revalidate paths during pack moderation:', cacheError)
      }
    }

    return NextResponse.json({
      success: true,
      message:
        status === 'approved'
          ? 'Course and teacher reviews approved together.'
          : `Review pack updated to ${status}.`,
      review: { id: reviewId, status },
    })
  } catch (error: any) {
    console.error('POST /api/admin/reviews/packs error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to moderate review pack.' },
      { status: error?.status || 500 },
    )
  }
}

/**
 * Admin/staff: permanently delete a review pack (course review + the
 * student's teacher reviews for that course).
 * DELETE /api/admin/reviews/packs?reviewId=…
 */
export async function DELETE(request: Request) {
  try {
    await connectToDatabase()

    const reviewId = new URL(request.url).searchParams.get('reviewId') || ''
    if (!mongoose.isValidObjectId(reviewId)) {
      return NextResponse.json({ error: 'A valid reviewId is required.' }, { status: 400 })
    }

    const user = await getPackModerator(reviewId)
    if (!user) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 })
    }

    const { courseId, teacherReviewsDeleted } = await deleteReviewPack(reviewId)

    const course = await Course.findById(courseId).select('slug').lean<{ slug?: string } | null>()
    try {
      revalidatePath('/')
      revalidatePath('/courses')
      revalidatePath('/instructors')
      if (course?.slug) revalidatePath(`/courses/${course.slug}`)
    } catch (cacheError) {
      console.error('Failed to revalidate paths after deleting reviews:', cacheError)
    }

    return NextResponse.json({
      success: true,
      message: 'Review deleted permanently.',
      teacherReviewsDeleted,
    })
  } catch (error: any) {
    console.error('DELETE /api/admin/reviews/packs error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to delete review.' },
      { status: error?.status || 500 },
    )
  }
}
