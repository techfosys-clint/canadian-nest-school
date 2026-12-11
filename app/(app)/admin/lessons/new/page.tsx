import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Course } from '@/lib/db/models/Course'
import LessonFormClient from '../LessonFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Add Lesson - Canadian Nest School Admin',
  description: 'Add a new syllabus lesson document.',
}

export const dynamic = 'force-dynamic'

export default async function NewLessonPage() {
  await connectToDatabase()

  // Session verification
  await requireAdminPage('lessons')

  // Fetch all courses (visible/published/draft) so they can select
  const coursesDocs = await Course.find().select('title status').lean()
  const courses = coursesDocs.map((c: any) => ({
    id: c._id.toString(),
    title: `${c.title} ${c.status === 'draft' ? '(Draft)' : ''}`,
  }))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <LessonFormClient courses={courses} />
    </div>
  )
}
