import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import LiveClassesPageClient from './LiveClassesPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Scheduled Live Classes - Canadian Nest School Admin',
  description: 'Manage and coordinate all active interactive live lectures.',
}

export const dynamic = 'force-dynamic'

export default async function LiveClassesPage() {
  await connectToDatabase()

  await requireAdminPage('live-classes')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <LiveClassesPageClient />
    </div>
  )
}
