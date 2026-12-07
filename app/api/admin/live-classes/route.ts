import { listLiveDeliveries, liveLessonQuery } from '@/lib/lessons/delivery'
import { taughtByFilter } from '@/lib/auth/staffScope'
import { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Lesson } from '@/lib/db/models/Lesson'
import { Course } from '@/lib/db/models/Course'
import { Batch } from '@/lib/db/models/Batch'
import { getAuthorizedUser } from '@/lib/auth/auth'

export async function GET() {
  try {
    await connectToDatabase()

    const user = await getAuthorizedUser(['admin', 'staff', 'instructor'], 'live-classes')
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
    }

    const lessonsQuery: any = { ...liveLessonQuery }

    if (user.role === 'instructor') {
      // Instructors only see live classes in their assigned courses (regardless of who created the lesson)
      const instructorCourses = await Course.find(taughtByFilter(user._id.toString())).select('_id').lean()
      const courseIds = instructorCourses.map((c) => c._id)
      lessonsQuery.course = { $in: courseIds }
    }

    const liveLessons = await Lesson.find(lessonsQuery)
      .populate({ path: 'course', select: 'title' })
      .sort({ liveDate: 1 })
      .lean()

    const deliveries = (liveLessons as any[]).flatMap(listLiveDeliveries)
    const batchIds = [...new Set(deliveries.map((d: any) => d.deliveryBatchId).filter(Boolean))]
    const batches = batchIds.length
      ? await Batch.find({ _id: { $in: batchIds } }).select('name').lean()
      : []
    const batchNames = new Map((batches as any[]).map((b) => [String(b._id), b.name as string]))

    const serializedLessons = deliveries.sort((a, b) => Number(a.liveDate) - Number(b.liveDate)).map((l: any) => ({
      id: l.deliveryBatchId ? `${l._id}-${l.deliveryBatchId}` : l._id.toString(),
      courseId: String(l.course?._id ?? l.course),
      batchId: l.deliveryBatchId ? String(l.deliveryBatchId) : null,
      batchName: l.deliveryBatchId ? batchNames.get(String(l.deliveryBatchId)) || 'Batch' : null,
      order: typeof l.order === 'number' ? l.order : null,
      title: l.title,
      slug: l.slug,
      courseTitle: l.course?.title || 'Unknown Course',
      livePlatform: l.livePlatform || 'zoom',
      liveUrl: l.liveUrl || '',
      liveDate: l.liveDate ? l.liveDate.toISOString() : null,
      duration: l.duration || 60,
      autoGenerateZoom: l.autoGenerateZoom || false,
    }))

    return NextResponse.json({ success: true, liveLessons: serializedLessons })
  } catch (error: any) {
    console.error('Fetch Live Classes API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to fetch live classes.' }, { status: 500 })
  }
}
