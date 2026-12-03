import { NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Enrollment } from '@/lib/db/models/Enrollment'
import { getLearningSession } from '@/lib/auth/learningSession'

export const dynamic = 'force-dynamic'

/**
 * GET /api/enrollments/status?courseId=…
 * Whether the signed-in student already has a completed enrollment in the
 * course. The checkout page uses it to send enrolled students to the course
 * instead of showing the batch and payment options again.
 */
export async function GET(request: Request) {
  try {
    const courseId = new URL(request.url).searchParams.get('courseId') || ''
    if (!mongoose.isValidObjectId(courseId)) {
      return NextResponse.json({ success: false, error: 'A valid courseId is required.' }, { status: 400 })
    }

    await connectToDatabase()
    const session = await getLearningSession()
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 })
    }

    const enrollment = await Enrollment.findOne({
      student: session.account._id,
      course: courseId,
      paymentStatus: 'completed',
    })
      .select('_id')
      .lean<{ _id: unknown } | null>()

    return NextResponse.json(
      {
        success: true,
        enrolled: Boolean(enrollment),
        enrollmentId: enrollment ? String(enrollment._id) : undefined,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    console.error('Enrollment status error:', error)
    return NextResponse.json({ success: false, error: 'Failed to check enrollment.' }, { status: 500 })
  }
}
