import React from 'react'
import CategoryFormClient from '../CategoryFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Create Category - Canadian Nest School Admin',
  description: 'Create a new course catalog category.',
}

export default async function NewCategoryPage() {
  // Session verification
  await requireAdminPage('categories')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <CategoryFormClient />
    </div>
  )
}
