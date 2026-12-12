import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import BlogFormClient from '../BlogFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Compose Article - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function NewBlogPage() {
  await connectToDatabase()

  await requireAdminPage('blogs')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <BlogFormClient />
    </div>
  )
}
