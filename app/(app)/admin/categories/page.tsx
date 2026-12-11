import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Category } from '@/lib/db/models/Category'
import CategoriesPageClient from './CategoriesPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Categories Management - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function CategoriesPage() {
  await connectToDatabase()

  await requireAdminPage('categories')

  const cats = await Category.find().sort({ name: 1 }).lean()
  const categories = cats.map((c: any) => ({ id: c._id.toString(), name: c.name, nameBn: c.nameBn || '', slug: c.slug }))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <CategoriesPageClient initialCategories={categories} />
    </div>
  )
}
