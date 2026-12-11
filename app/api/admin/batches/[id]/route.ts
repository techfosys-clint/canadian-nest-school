import { parseBdDate } from '@/lib/bdTime'
import { addCalendarMonths } from '@/lib/subscriptions/plans'
import { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Batch } from '@/lib/db/models/Batch'
import { Enrollment } from '@/lib/db/models/Enrollment'
import { isBatchInstructor, parseInstructorIds } from '@/lib/batches/instructors'
import { User } from '@/lib/db/models/User'
import { verifyToken } from '@/lib/auth/auth'
import { cookies } from 'next/headers'
import {
  canStudentJoinBatch,
  isBatchAcceptingStudents,
  isBatchJoinWindowOpen,
} from '@/lib/batchCapacity'
import { canAccessArea } from '@/lib/auth/adminAreas'

type Props = {
  params: Promise<{ id: string }>
}

export async function GET(request: Request, { params }: Props) {
  try {
    await connectToDatabase()
    const { id } = await params

    const cookieStore = await cookies()
    const payloadToken = cookieStore.get('payload-token')?.value

    if (!payloadToken) {
      return NextResponse.json({ error: 'Unauthorized: Session missing.' }, { status: 401 })
    }

    const decoded = verifyToken(payloadToken)
    if (!decoded || !decoded.id) {
      return NextResponse.json({ error: 'Unauthorized: Session invalid.' }, { status: 401 })
    }

    const user = await User.findById(decoded.id).lean()
    if (!user || !['admin', 'staff', 'instructor'].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 })
    }

    const batch = await Batch.findById(id)
      .populate('course', 'title slug')
      .populate('instructor', 'name email')
      .populate('instructors', 'name email')
      .populate('students', 'name email')
      .lean()

    if (!batch) {
      return NextResponse.json({ error: 'Batch not found.' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      batch: {
        ...batch,
        isAcceptingStudents: isBatchAcceptingStudents(batch as any),
        isJoinWindowOpen: isBatchJoinWindowOpen(batch as any),
        isOpenForEnrollment: canStudentJoinBatch(batch as any),
      },
    })

  } catch (error: any) {
    console.error('Get Batch API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to fetch batch.' }, { status: 500 })
  }
}

export async function PUT(request: Request, { params }: Props) {
  try {
    await connectToDatabase()
    const { id } = await params

    const cookieStore = await cookies()
    const payloadToken = cookieStore.get('payload-token')?.value

    if (!payloadToken) {
      return NextResponse.json({ error: 'Unauthorized: Session missing.' }, { status: 401 })
    }

    const decoded = verifyToken(payloadToken)
    if (!decoded || !decoded.id) {
      return NextResponse.json({ error: 'Unauthorized: Session invalid.' }, { status: 401 })
    }

    const user = await User.findById(decoded.id).lean()
    if (!user || !canAccessArea(user, 'courses')) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 })
    }

    const body = await request.json()
    const {
      name,
      instructor,
      instructors,
      classSchedule,
      firstClassAt,
      orientationDate,
      durationMonths,
      startDate,
      endDate,
      joinOpensAt,
      joinClosesAt,
      status,
      students,
      maxStudents,
    } = body
    if (durationMonths !== undefined && (!Number.isSafeInteger(durationMonths) || durationMonths < 1 || durationMonths > 120)) {
      return NextResponse.json({ error: 'Duration must be 1 to 120 calendar months.' }, { status: 400 })
    }
    if (firstClassAt && (typeof firstClassAt !== 'string' || !Number.isFinite(parseBdDate(firstClassAt).getTime()))) {
      return NextResponse.json({ error: 'Enter a valid first class date and time.' }, { status: 400 })
    }
    if (orientationDate && !Number.isFinite(parseBdDate(orientationDate).getTime())) {
      return NextResponse.json({ error: 'Enter a valid orientation date.' }, { status: 400 })
    }

    const batch = await Batch.findById(id)
    if (!batch) {
      return NextResponse.json({ error: 'Batch not found.' }, { status: 404 })
    }

    // Instructors can only edit batches they teach (main or co-instructor)
    if (user.role === 'instructor' && !isBatchInstructor(batch, user._id)) {
      return NextResponse.json({ error: 'Forbidden: You can only edit your own batches.' }, { status: 403 })
    }

    if (startDate) {
      const newStart = parseBdDate(startDate)
      if (!Number.isFinite(newStart.getTime())) {
        return NextResponse.json({ error: 'Enter a valid start date.' }, { status: 400 })
      }
      // Each student's monthly fee dates are copied from the start date when
      // they enroll, so it can't move once anyone has joined.
      if (newStart.getTime() !== new Date(batch.startDate).getTime()) {
        const hasStudents =
          batch.students.length > 0 ||
          (await Enrollment.exists({ batch: batch._id, paymentStatus: 'completed' }))
        if (hasStudents) {
          return NextResponse.json(
            { error: 'Students have already joined this batch, so its start date can no longer change. Create a new batch instead.' },
            { status: 400 },
          )
        }
      }
      batch.startDate = newStart
    }
    if (endDate && !Number.isFinite(parseBdDate(endDate).getTime())) {
      return NextResponse.json({ error: 'Enter a valid end date.' }, { status: 400 })
    }

    if (name) batch.name = name
    // Instructors cannot change who teaches their batch; admins and staff can.
    if (user.role !== 'instructor' && (instructors !== undefined || instructor)) {
      const team = instructors !== undefined ? parseInstructorIds(instructors) : parseInstructorIds([instructor])
      if (!team) {
        return NextResponse.json({ error: 'Choose at least one instructor.' }, { status: 400 })
      }
      if ((await User.countDocuments({ _id: { $in: team } })) !== team.length) {
        return NextResponse.json({ error: 'One of the chosen instructors no longer exists.' }, { status: 400 })
      }
      batch.instructor = team[0]
      batch.instructors = team
    }
    if (durationMonths) batch.endDate = addCalendarMonths(batch.startDate, durationMonths)
    else if (endDate) batch.endDate = parseBdDate(endDate)
    if (new Date(batch.endDate).getTime() <= new Date(batch.startDate).getTime()) {
      return NextResponse.json({ error: 'The end date must be after the start date.' }, { status: 400 })
    }
    if (firstClassAt !== undefined) batch.firstClassAt = firstClassAt ? parseBdDate(firstClassAt) : undefined
    if (classSchedule !== undefined) batch.classSchedule = String(classSchedule).trim()
    if (orientationDate !== undefined) batch.orientationDate = orientationDate ? parseBdDate(orientationDate) : undefined
    if (joinOpensAt !== undefined) {
      batch.joinOpensAt = joinOpensAt ? new Date(joinOpensAt) : null
    }
    if (joinClosesAt !== undefined) {
      batch.joinClosesAt = joinClosesAt ? new Date(joinClosesAt) : null
    }
    if (
      batch.joinOpensAt &&
      batch.joinClosesAt &&
      !(batch.joinOpensAt.getTime() < batch.joinClosesAt.getTime())
    ) {
      return NextResponse.json(
        { error: 'Join opens must be before join closes.' },
        { status: 400 },
      )
    }
    if (status) batch.status = status
    if (maxStudents !== undefined) batch.maxStudents = Number(maxStudents) || 0

    if (students) {
      // Only enforce the capacity gate when the roster is growing — removing
      // students should always be allowed regardless of capacity.
      if (students.length > batch.students.length && !isBatchAcceptingStudents(batch)) {
        return NextResponse.json(
          { error: `This batch is full (max ${batch.maxStudents} students). Raise the limit to allow more joins.` },
          { status: 400 }
        )
      }
      batch.students = students
    }

    await batch.save()

    return NextResponse.json({
      success: true,
      message: 'Batch successfully updated.',
      batch,
    })

  } catch (error: any) {
    console.error('Update Batch API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to update batch.' }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: Props) {
  try {
    await connectToDatabase()
    const { id } = await params

    const cookieStore = await cookies()
    const payloadToken = cookieStore.get('payload-token')?.value

    if (!payloadToken) {
      return NextResponse.json({ error: 'Unauthorized: Session missing.' }, { status: 401 })
    }

    const decoded = verifyToken(payloadToken)
    if (!decoded || !decoded.id) {
      return NextResponse.json({ error: 'Unauthorized: Session invalid.' }, { status: 401 })
    }

    const user = await User.findById(decoded.id).lean()
    if (!user || !['admin'].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 })
    }

    const batch = await Batch.findByIdAndDelete(id)
    if (!batch) {
      return NextResponse.json({ error: 'Batch not found.' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      message: 'Batch successfully deleted.',
    })

  } catch (error: any) {
    console.error('Delete Batch API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to delete batch.' }, { status: 500 })
  }
}
