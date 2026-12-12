import { NextResponse } from 'next/server'
import mongoose from 'mongoose'
import { connectToDatabase } from '@/lib/db/mongodb'
import { getLearningSession } from '@/lib/auth/learningSession'
import { Attendance } from '@/lib/db/models/Attendance'
import { Batch } from '@/lib/db/models/Batch'
import { Enrollment } from '@/lib/db/models/Enrollment'
import { Lesson } from '@/lib/db/models/Lesson'
import { resolveLessonDelivery } from '@/lib/lessons/delivery'

/** How early before the start, and how long after the end, a join still counts. */
const EARLY_MS = 15 * 60 * 1000
const LATE_MS = 30 * 60 * 1000

/**
 * POST /api/attendance/join  { lessonId }
 *
 * Called when a student presses "Join" on a live class. Marks them present
 * in their batch's attendance log for that class day. Teachers can still
 * change it on the Attendance page. It only proves the student opened the
 * link, not how long they stayed.
 */
export async function POST(request: Request) {
  try {
    await connectToDatabase()
    const session = await getLearningSession()
    if (!session || session.role !== 'student') {
      // Staff previewing a class: nothing to record.
      return NextResponse.json({ success: true, recorded: false })
    }

    const body = await request.json().catch(() => ({}))
    const lessonId = typeof body.lessonId === 'string' ? body.lessonId : ''
    if (!mongoose.isValidObjectId(lessonId)) {
      return NextResponse.json({ success: false, error: 'lessonId is required.' }, { status: 400 })
    }

    const studentId = session.account._id
    const lesson = await Lesson.findById(lessonId).lean<any>()
    if (!lesson) {
      return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 })
    }

    const enrollment = await Enrollment.findOne({
      student: studentId,
      course: lesson.course,
      paymentStatus: 'completed',
    })
      .select('batch')
      .lean<{ batch?: mongoose.Types.ObjectId }>()
    if (!enrollment?.batch) {
      return NextResponse.json({ success: true, recorded: false, reason: 'no_batch' })
    }

    const batchId = String(enrollment.batch)
    const delivery = resolveLessonDelivery(lesson, batchId)
    if (!delivery || delivery.lessonType !== 'live' || !delivery.liveDate) {
      return NextResponse.json({ success: true, recorded: false, reason: 'not_live' })
    }

    // Opening a recording days later is not attendance.
    const start = new Date(delivery.liveDate).getTime()
    const end = start + Number(delivery.duration || 60) * 60 * 1000
    const now = Date.now()
    if (now < start - EARLY_MS || now > end + LATE_MS) {
      return NextResponse.json({ success: true, recorded: false, reason: 'outside_class_time' })
    }

    const batch = await Batch.findById(batchId).select('instructor instructors').lean<any>()
    const instructor = batch?.instructor ?? batch?.instructors?.[0]
    if (!instructor) {
      return NextResponse.json({ success: true, recorded: false, reason: 'no_instructor' })
    }

    // Same day key the Attendance page uses.
    const day = new Date(delivery.liveDate)
    day.setHours(0, 0, 0, 0)
    const nextDay = new Date(day)
    nextDay.setDate(nextDay.getDate() + 1)
    const dayRange = { $gte: day, $lt: nextDay }

    const markPresent = async () => {
      const updated = await Attendance.updateOne(
        { batch: batchId, date: dayRange, 'records.student': studentId },
        { $set: { 'records.$.status': 'present' } },
      )
      if (updated.matchedCount > 0) return true
      const pushed = await Attendance.updateOne(
        { batch: batchId, date: dayRange, 'records.student': { $ne: studentId } },
        { $push: { records: { student: studentId, status: 'present' } } },
      )
      return pushed.matchedCount > 0
    }

    if (!(await markPresent())) {
      try {
        await Attendance.create({
          batch: batchId,
          date: day,
          instructor,
          records: [{ student: studentId, status: 'present' }],
          remarks: '',
        })
      } catch (err: any) {
        // Another join created the day's log first; add to it instead.
        if (err?.code !== 11000 || !(await markPresent())) throw err
      }
    }

    return NextResponse.json({ success: true, recorded: true })
  } catch (error: any) {
    console.error('POST /api/attendance/join error:', error)
    return NextResponse.json({ success: false, error: 'Could not record attendance.' }, { status: 500 })
  }
}
