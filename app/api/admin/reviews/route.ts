import { NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Review } from '@/lib/db/models/Review'
import { Course } from '@/lib/db/models/Course'
import { InstructorReview } from '@/lib/db/models/InstructorReview'
import { getCourseInstructorIds } from '@/lib/reviews/reviewPack'
import { Student } from '@/lib/db/models/Student'
import { getAuthorizedUser } from '@/lib/auth/auth'

export async function POST(request: Request) {
  try {
    await connectToDatabase()

    const user = await getAuthorizedUser(['admin', 'staff'], 'reviews')
    if (!user) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 })
    }

    // 2. Parse request body
    const body = await request.json()
    const { course, studentId, studentName, studentEmail, studentProfilePic, rating, comment, status } = body

    if (!course || !rating || !comment?.trim()) {
      return NextResponse.json({ error: 'Missing required fields: course, rating, comment.' }, { status: 400 })
    }

    const reviewStatus: 'approved' | 'pending' = status === 'pending' ? 'pending' : 'approved'

    // Optional reviews of the course's teachers, written alongside.
    const courseDoc = await Course.findById(course).select('instructor instructors').lean()
    if (!courseDoc) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 })
    }
    const courseTeacherIds = new Set(getCourseInstructorIds(courseDoc as any))
    const rawTeacherReviews: unknown[] = Array.isArray(body.teacherReviews) ? body.teacherReviews : []
    const teacherReviews: { instructor: string; rating: string; comment: string }[] = []
    for (const raw of rawTeacherReviews) {
      const item = (raw ?? {}) as { instructor?: unknown; rating?: unknown; comment?: unknown }
      const instructor = String(item.instructor ?? '')
      const teacherComment = typeof item.comment === 'string' ? item.comment.trim() : ''
      const teacherRating = Number(item.rating)
      if (!teacherComment) continue // left empty = no review for this teacher
      if (!courseTeacherIds.has(instructor)) {
        return NextResponse.json({ error: 'A teacher review is for someone who does not teach this course.' }, { status: 400 })
      }
      if (!Number.isInteger(teacherRating) || teacherRating < 1 || teacherRating > 5) {
        return NextResponse.json({ error: 'Teacher ratings must be 1 to 5 stars.' }, { status: 400 })
      }
      teacherReviews.push({ instructor, rating: String(teacherRating), comment: teacherComment })
    }

    // 3. Resolve student ID
    let finalStudentId = studentId
    if (!finalStudentId) {
      if (!studentName?.trim() || !studentEmail?.trim()) {
        return NextResponse.json({ error: 'Please select a student, or provide student name and email.' }, { status: 400 })
      }

      // Check if student already exists
      const existingStudent = await Student.findOne({ email: studentEmail.trim().toLowerCase() })
      if (existingStudent) {
        finalStudentId = existingStudent._id.toString()
      } else {
        // Create new student profile
        const { allocateStudentId } = await import('@/lib/students/studentId')
        const studentId = await allocateStudentId()
        const newStudent = await Student.create({
          name: studentName.trim(),
          email: studentEmail.trim().toLowerCase(),
          phone: '01700000000',
          studentId,
          profilePic: studentProfilePic || undefined,
          status: 'active',
        })
        finalStudentId = newStudent._id.toString()
      }
    }

    // 4. Create review in Mongoose
    const review = await Review.create({
      course,
      student: finalStudentId,
      rating: String(rating) as '1' | '2' | '3' | '4' | '5',
      comment: comment.trim(),
      status: reviewStatus,
      addedByAdmin: true,
    })

    // One review per student, course and teacher (unique index): update an
    // existing one instead of failing.
    await Promise.all(
      teacherReviews.map((teacher) =>
        InstructorReview.findOneAndUpdate(
          { student: finalStudentId, course, instructor: teacher.instructor },
          { $set: { rating: teacher.rating, comment: teacher.comment, status: reviewStatus } },
          { upsert: true, setDefaultsOnInsert: true },
        ),
      ),
    )

    return NextResponse.json({
      success: true,
      message: 'Review successfully created.',
      review,
      teacherReviewsSaved: teacherReviews.length,
    }, { status: 201 })

  } catch (error: any) {
    console.error('Create Review API Error:', error)
    return NextResponse.json({ error: error.message || 'Failed to create review.' }, { status: 500 })
  }
}
