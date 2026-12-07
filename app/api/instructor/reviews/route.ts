import { NextResponse } from 'next/server'
import { getAuthorizedUser } from '@/lib/auth/auth'
import { connectToDatabase } from '@/lib/db/mongodb'
import { InstructorReview } from '@/lib/db/models/InstructorReview'
import { Review } from '@/lib/db/models/Review'
import { canModerateReviews } from '@/lib/reviews/moderationAccess'
import '@/lib/db/models/Course'
import '@/lib/db/models/Student'
import '@/lib/db/models/User'

export const dynamic = 'force-dynamic'

/** Instructor (or admin) — view teacher reviews about themselves */
export async function GET() {
  try {
    await connectToDatabase()

    const user = await getAuthorizedUser(['admin', 'instructor'])
    if (!user) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
    }

    const instructorId = user._id.toString()

    // Instructors see feedback about themselves. Admins see every teacher's
    // feedback so they can moderate it from here too.
    const isAdmin = user.role === 'admin'
    const reviews = await InstructorReview.find(isAdmin ? {} : { instructor: instructorId })
      .populate({ path: 'course', select: 'title slug' })
      .populate({ path: 'student', select: 'name email' })
      .populate({ path: 'instructor', select: 'name' })
      .sort({ createdAt: -1 })
      .lean()

    // Moderation acts on the whole pack (course review + teacher reviews),
    // keyed by the student's course review.
    const canModerate = canModerateReviews(user as any)
    const packByKey = new Map<string, string>()
    if (canModerate && reviews.length) {
      const packs = await Review.find({
        $or: (reviews as any[]).map((r) => ({
          student: r.student?._id ?? r.student,
          course: r.course?._id ?? r.course,
        })),
      })
        .select('student course')
        .lean()
      for (const p of packs as any[]) packByKey.set(`${p.student}:${p.course}`, String(p._id))
    }

    return NextResponse.json({
      success: true,
      canModerate,
      scope: isAdmin ? 'all' : 'mine',
      docs: reviews.map((r: any) => ({
        packId: packByKey.get(`${r.student?._id ?? r.student}:${r.course?._id ?? r.course}`) || null,
        instructorName: r.instructor?.name || null,
        id: r._id.toString(),
        rating: Number(r.rating) || 0,
        comment: r.comment,
        status: r.status,
        createdAt: r.createdAt,
        studentName: r.student?.name || 'Anonymous',
        studentEmail: r.student?.email || null,
        courseTitle: r.course?.title || 'Course',
        courseSlug: r.course?.slug || null,
      })),
    })
  } catch (error: any) {
    console.error('GET /api/instructor/reviews error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to load instructor reviews.' },
      { status: 500 },
    )
  }
}
