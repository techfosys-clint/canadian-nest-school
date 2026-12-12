import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Category } from '@/lib/db/models/Category'
import { User } from '@/lib/db/models/User'
import CourseFormClient from '../CourseFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const dynamic = 'force-dynamic'

export default async function NewCoursePage() {
  await connectToDatabase()

  // 1. Session verification
  const sessionUser = await requireAdminPage('courses')

  // 2. Fetch dependencies
  const [categoriesDocs, instructorsDocs] = await Promise.all([
    Category.find().lean(),
    User.find({ role: { $in: ['admin', 'staff', 'instructor'] } }).lean(),
  ])

  // 3. Serialize options for client components
  const categories = categoriesDocs.map((cat: any) => ({
    id: cat._id.toString(),
    name: cat.name,
  }))

  const instructors = instructorsDocs.map((ins: any) => ({
    id: ins._id.toString(),
    name: ins.name,
    email: ins.email,
  }))

  const serializedUser = {
    id: sessionUser._id.toString(),
    role: sessionUser.role as 'admin' | 'staff' | 'instructor',
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <CourseFormClient
        categories={categories}
        instructors={instructors}
        user={serializedUser}
      />
    </div>
  )
}
