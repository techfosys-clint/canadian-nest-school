import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import CertificatesPageClient from './CertificatesPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Certificate Requests - Canadian Nest School Admin',
  description: 'Manage student certificate requests and uploads.',
}

export const dynamic = 'force-dynamic'

export default async function CertificatesPage() {
  await connectToDatabase()

  // Session verification
  await requireAdminPage('certificates')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <CertificatesPageClient />
    </div>
  )
}
