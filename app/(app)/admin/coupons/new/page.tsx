import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Course } from '@/lib/db/models/Course'
import CouponFormClient from '../CouponFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Create Coupon - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function NewCouponPage() {
  await connectToDatabase()

  await requireAdminPage('coupons')

  const courseDocs = await Course.find().select('title').sort({ title: 1 }).lean() as any[]
  const courses = courseDocs.map((c) => ({ id: c._id.toString(), title: c.title }))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <CouponFormClient courses={courses} />
    </div>
  )
}
