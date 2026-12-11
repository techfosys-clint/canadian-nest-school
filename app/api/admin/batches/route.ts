import { parseBdDate } from '@/lib/bdTime'
import { addCalendarMonths } from '@/lib/subscriptions/plans'
import { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Batch } from '@/lib/db/models/Batch'
import { User } from '@/lib/db/models/User'
import { verifyToken } from '@/lib/auth/auth'
import { cookies } from 'next/headers'
import { batchesTaughtBy, parseInstructorIds } from '@/lib/batches/instructors'
import { canAccessArea } from '@/lib/auth/adminAreas'

export async function GET(request: Request) {
  try {
    await connectToDatabase()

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

    // Build filter based on role (instructors only see batches they teach,
    // as main or co-instructor)
    const filter: any = user.role === 'instructor' ? batchesTaughtBy(user._id) : {}

    const { searchParams } = new URL(request.url)
    const courseId = searchParams.get('course')
    if (courseId) {
      filter.course = courseId
    }

    const batches = await Batch.find(filter)
      .populate('course', 'title slug')
      .populate('instructor', 'name email')
      .populate('instructors', 'name email')
      .populate('students', 'name email phone')
      .sort({ createdAt: -1 })
      .lean()

    // Students who bought the course and picked this batch are enrolled via
    // Enrollment, not always pushed into batch.students. Merge both so the
    // attendance sheet and batch views show everyone.
    const { Enrollment } = await import('@/lib/db/models/Enrollment')
    const enrolled = await Enrollment.find({
      batch: { $in: batches.map((b: any) => b._id) },
      paymentStatus: 'completed',
    })
      .select('batch student')
      .populate('student', 'name email phone')
      .lean()
    const enrolledByBatch = new Map<string, any[]>()
    for (const e of enrolled as any[]) {
      if (!e.student) continue
      const key = String(e.batch)
      enrolledByBatch.set(key, [...(enrolledByBatch.get(key) ?? []), e.student])
    }
    for (const b of batches as any[]) {
      const seen = new Set((b.students ?? []).map((st: any) => String(st?._id ?? st)))
      for (const st of enrolledByBatch.get(String(b._id)) ?? []) {
        if (!seen.has(String(st._id))) {
          seen.add(String(st._id))
          b.students = [...(b.students ?? []), st]
        }
      }
    }

    const {
      canStudentJoinBatch,
      isBatchAcceptingStudents,
      isBatchJoinWindowOpen,
    } = await import('@/lib/batchCapacity')
    const batchesWithStatus = batches.map((b: any) => ({
      ...b,
      isAcceptingStudents: isBatchAcceptingStudents(b),
      isJoinWindowOpen: isBatchJoinWindowOpen(b),
      isOpenForEnrollment: canStudentJoinBatch(b),
    }))

    return NextResponse.json({ success: true, batches: batchesWithStatus })

  } catch (error: any) {
    console.error('Get Batches API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to fetch batches.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase()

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
      course,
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

    if (!name || !course || !startDate || (!endDate && !durationMonths)) {
      return NextResponse.json({ error: 'Missing required batch parameters.' }, { status: 400 })
    }

    if (!joinOpensAt || !joinClosesAt) {
      return NextResponse.json(
        { error: 'Join window is required (join opens and join closes).' },
        { status: 400 },
      )
    }

    const start = parseBdDate(startDate)
    const end = durationMonths ? addCalendarMonths(start, durationMonths) : parseBdDate(endDate)
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      return NextResponse.json({ error: 'Enter a valid start date and end date.' }, { status: 400 })
    }
    if (end.getTime() <= start.getTime()) {
      return NextResponse.json({ error: 'The end date must be after the start date.' }, { status: 400 })
    }

    const opens = new Date(joinOpensAt)
    const closes = new Date(joinClosesAt)
    if (!(opens.getTime() < closes.getTime())) {
      return NextResponse.json(
        { error: 'Join opens must be before join closes.' },
        { status: 400 },
      )
    }

    // Instructors always create batches for themselves. Admins pick one or
    // more instructors (the first is the main one).
    let teamIds: string[]
    if (user.role === 'instructor') {
      teamIds = [user._id.toString()]
    } else {
      const parsed = instructors !== undefined
        ? parseInstructorIds(instructors)
        : [instructor || user._id.toString()]
      if (!parsed) {
        return NextResponse.json({ error: 'Choose at least one instructor.' }, { status: 400 })
      }
      if ((await User.countDocuments({ _id: { $in: parsed } })) !== parsed.length) {
        return NextResponse.json({ error: 'One of the chosen instructors no longer exists.' }, { status: 400 })
      }
      teamIds = parsed
    }

    const newBatch = new Batch({
      name,
      course,
      instructor: teamIds[0],
      instructors: teamIds,
      startDate: parseBdDate(startDate),
      endDate: durationMonths ? addCalendarMonths(parseBdDate(startDate), durationMonths) : parseBdDate(endDate),
      firstClassAt: firstClassAt ? parseBdDate(firstClassAt) : undefined,
      classSchedule: typeof classSchedule === 'string' ? classSchedule.trim() : undefined,
      orientationDate: orientationDate ? parseBdDate(orientationDate) : undefined,
      joinOpensAt: opens,
      joinClosesAt: closes,
      status: status || 'upcoming',
      students: [],
      maxStudents: Number(maxStudents) || 0,
    })

    await newBatch.save()

    return NextResponse.json({
      success: true,
      message: 'Batch successfully created.',
      batch: newBatch,
    })

  } catch (error: any) {
    console.error('Create Batch API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to create batch.' }, { status: 500 })
  }
}
