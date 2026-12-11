import { validateStudyMaterialBatches } from '@/lib/db/validateStudyMaterialBatches'
import { taughtByFilter } from '@/lib/auth/staffScope'
import { parsePaymentPlans } from '@/lib/subscriptions/plans'
import { isRecurringBillingType } from '@/lib/subscriptions/billing'
import { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Course } from '@/lib/db/models/Course'
import { User } from '@/lib/db/models/User'
import { verifyToken } from '@/lib/auth/auth'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { canAccessArea } from '@/lib/auth/adminAreas'

/**
 * GET /api/admin/courses
 * Fetch all courses (admin: all, instructor: own)
 * Returns standardized response format
 */
export async function GET() {
  try {
    await connectToDatabase()

    const cookieStore = await cookies()
    const payloadToken = cookieStore.get('payload-token')?.value

    if (!payloadToken) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized',
          code: 'AUTH_REQUIRED',
          message: 'Session authentication token is missing.',
        },
        { status: 401 }
      )
    }

    const decoded = verifyToken(payloadToken)
    if (!decoded || !decoded.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized',
          code: 'INVALID_TOKEN',
          message: 'Session authentication token is invalid.',
        },
        { status: 401 }
      )
    }

    const user = await User.findById(decoded.id).lean()
    if (!user || !['admin', 'staff', 'instructor'].includes(user.role)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden',
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'You do not have permission to access this resource.',
        },
        { status: 403 }
      )
    }

    let query = {}
    if (user.role === 'instructor') {
      query = taughtByFilter(user._id.toString())
    }

    const courses = await Course.find(query).select('title _id').sort({ title: 1 }).lean()

    return NextResponse.json({
      success: true,
      data: { courses },
    })
  } catch (error: any) {
    console.error('GET /api/admin/courses error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch courses',
        code: 'INTERNAL_ERROR',
        message: error.message || 'An unexpected error occurred while fetching courses.',
      },
      { status: 500 }
    )
  }
}

/**
 * POST /api/admin/courses
 * Create a new course with validation
 * TASK 6: Validates duration (0-10000 mins) and price (valid positive number)
 * Returns standardized response format
 */
export async function POST(request: Request) {
  try {
    await connectToDatabase()

    // 1. Session verification
    const cookieStore = await cookies()
    const payloadToken = cookieStore.get('payload-token')?.value

    if (!payloadToken) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized',
          code: 'AUTH_REQUIRED',
          message: 'Session authentication token is missing.',
        },
        { status: 401 }
      )
    }

    const decoded = verifyToken(payloadToken)
    if (!decoded || !decoded.id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized',
          code: 'INVALID_TOKEN',
          message: 'Session authentication token is invalid.',
        },
        { status: 401 }
      )
    }

    const user = await User.findById(decoded.id).lean()
    if (!user || !canAccessArea(user, 'courses')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden',
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'You do not have permission to create courses.',
        },
        { status: 403 }
      )
    }

    // 2. Parse and validate parameters
    const body = await request.json()
    const {
      title,
      titleBn,
      slug,
      summary,
      summaryBn,
      description,
      descriptionBn,
      price,
      billingType,
      monthlyFee,
      twoMonthFee,
      quarterlyFee,
      lateFeeEnabled,
      lateFeeAmount,
      noticeStartOffsetDays,
      noticeEndOffsetDays,
      blockOffsetDays,
      smsReminderEnabled,
      smsOffsetDaysBeforeEnd,
      smsMaxMessagesPerPeriod,
      thumbnail,
      trailerVideoUrl,
      faqSource,
      courseFaqs,
      categories,
      instructors,
      status,
      duration,
      level,
      whatYouWillLearn,
      whatYouWillLearnBn,
      requirements,
      requirementsBn,
      seo,
      studyMaterials,
      modules,
    } = body

    const resolvedTitleBn =
      typeof titleBn === 'string' ? titleBn.trim() : ''
    const resolvedTitle =
      (typeof title === 'string' ? title.trim() : '') || resolvedTitleBn

    if (!resolvedTitleBn || !slug) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required parameters',
          code: 'VALIDATION_ERROR',
          message: 'Required fields: titleBn (Bangla title), slug. English title is optional.',
        },
        { status: 400 }
      )
    }

    // TASK 6: Validate duration
    if (duration !== undefined && (duration < 0 || duration > 10000)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid duration value',
          code: 'VALIDATION_ERROR',
          message: 'Duration must be between 0 and 10000 minutes.',
        },
        { status: 400 }
      )
    }

    // TASK 6: Validate price
    if (price !== undefined && (price < 0 || !Number.isFinite(price))) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid price value',
          code: 'VALIDATION_ERROR',
          message: 'Price must be a valid positive number.',
        },
        { status: 400 }
      )
    }

    // Check slug uniqueness
    const existingCourse = await Course.findOne({ slug }).lean()
    if (existingCourse) {
      return NextResponse.json(
        {
          success: false,
          error: 'Duplicate slug',
          code: 'VALIDATION_ERROR',
          message: 'Slug must be unique. A course with this slug already exists.',
        },
        { status: 400 }
      )
    }

    // Force instructor ID for instructor role
    const finalInstructors = user.role === 'instructor' ? [user._id.toString()] : (instructors?.length ? instructors : [user._id.toString()])

    // 3. Create course document
    const finalCategories = categories || []
    const paymentPlans = body.paymentPlans === undefined ? undefined : parsePaymentPlans(body.paymentPlans)
    if (paymentPlans === null) return NextResponse.json({ success: false, error: 'Invalid payment options.' }, { status: 400 })
    const resolvedBillingType = isRecurringBillingType(billingType) ? billingType : 'one_time'
    const isRecurring = resolvedBillingType !== 'one_time' || !!paymentPlans?.some(plan => plan.type !== 'one_time')

    const newCourse = new Course({
      title: resolvedTitle,
      titleBn: resolvedTitleBn,
      slug,
      summary,
      summaryBn: typeof summaryBn === 'string' ? summaryBn.trim() : '',
      description,
      descriptionBn: descriptionBn ?? '',
      price: price ? Number(price) : undefined,
      billingType: resolvedBillingType,
      paymentPlans,
      monthlyFee:
        resolvedBillingType === 'monthly'
          ? Number(monthlyFee) || 0
          : undefined,
      twoMonthFee: resolvedBillingType === 'two_month' ? Number(twoMonthFee) || 0 : undefined,
      quarterlyFee:
        resolvedBillingType === 'quarterly'
          ? Number(quarterlyFee) || 0
          : undefined,
      lateFeeEnabled: isRecurring ? !!lateFeeEnabled : false,
      lateFeeAmount: isRecurring ? Number(lateFeeAmount) || 0 : 0,
      noticeStartOffsetDays: isRecurring
        ? Number(noticeStartOffsetDays ?? 5)
        : 5,
      noticeEndOffsetDays: isRecurring
        ? Number(noticeEndOffsetDays ?? 2)
        : 2,
      blockOffsetDays: isRecurring ? Number(blockOffsetDays ?? 2) : 2,
      smsReminderEnabled: isRecurring ? smsReminderEnabled !== false : false,
      smsOffsetDaysBeforeEnd: isRecurring
        ? Array.isArray(smsOffsetDaysBeforeEnd)
          ? smsOffsetDaysBeforeEnd
              .map((n: any) => Number(n))
              .filter((n: number) => Number.isFinite(n) && n >= 0)
          : [5, 3, 1]
        : [],
      smsMaxMessagesPerPeriod: isRecurring
        ? Number(smsMaxMessagesPerPeriod ?? 3)
        : 0,
      trailerVideoUrl:
        typeof trailerVideoUrl === 'string' ? trailerVideoUrl.trim() : '',
      faqSource: faqSource === 'course' ? 'course' : 'global',
      courseFaqs: Array.isArray(courseFaqs)
        ? courseFaqs
            .filter(
              (f: any) =>
                f?.question &&
                String(f.question).trim() &&
                f?.answer &&
                String(f.answer).trim(),
            )
            .map((f: any) => ({
              question: String(f.question).trim(),
              answer: String(f.answer).trim(),
              questionBn: String(f.questionBn || '').trim(),
              answerBn: String(f.answerBn || '').trim(),
            }))
        : [],
      thumbnail,
      categories: finalCategories,
      category: finalCategories[0] || undefined,
      instructors: finalInstructors,
      instructor: finalInstructors[0] || undefined,
      status: status || 'draft',
      duration,
      level: level || 'all',
      whatYouWillLearn: whatYouWillLearn || [],
      whatYouWillLearnBn: whatYouWillLearnBn || [],
      requirements: requirements || [],
      requirementsBn: requirementsBn || [],
      seo: seo || {},
      studyMaterials: studyMaterials || [],
      modules: modules || [],
    })

    if (!await validateStudyMaterialBatches(newCourse.studyMaterials, String(newCourse._id))) {
      return NextResponse.json({ success: false, error: 'Study materials must be assigned to a batch belonging to this course.' }, { status: 400 })
    }
    await newCourse.save()

    // Revalidate paths for the public frontend to ensure changes are immediately visible
    try {
      revalidatePath('/')
      revalidatePath('/courses')
      revalidatePath('/instructors')
      revalidatePath(`/courses/${slug}`)
    } catch (cacheError) {
      console.error('Failed to revalidate paths:', cacheError)
    }

    return NextResponse.json(
      {
        success: true,
        data: { course: newCourse },
        message: 'Course successfully created.',
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error('POST /api/admin/courses error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to create course',
        code: 'INTERNAL_ERROR',
        message: error.message || 'An unexpected error occurred while creating the course.',
      },
      { status: 500 }
    )
  }
}
