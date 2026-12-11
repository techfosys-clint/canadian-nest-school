import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import MediaUploadClient from './MediaUploadClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Upload Media - Canadian Nest School Admin',
  description: 'Upload images, videos, and files to the media library.',
}

export const dynamic = 'force-dynamic'

export default async function MediaUploadPage() {
  await connectToDatabase()

  await requireAdminPage('media')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <MediaUploadClient />
    </div>
  )
}
