import React from 'react'
import { notFound } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Category } from '@/lib/db/models/Category'
import CategoryFormClient from '../../CategoryFormClient'
import { safeId } from '@/lib/db/safeId'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Edit Category - Canadian Nest School Admin',
  description: 'Edit a course catalog category.',
}

type Props = {
  params: Promise<{ id: string }>
}

export const dynamic = 'force-dynamic'

export default async function EditCategoryPage({ params }: Props) {
  await connectToDatabase()
  const { id } = await params

  // Session verification
  await requireAdminPage('categories')

  // Fetch category
  const catDoc = await Category.findById(safeId(id)).lean()
  if (!catDoc) notFound()

  const serializedCategory = {
    id: catDoc._id.toString(),
    name: catDoc.name,
    nameBn: catDoc.nameBn || '',
    slug: catDoc.slug,
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <CategoryFormClient initialData={serializedCategory} />
    </div>
  )
}
