import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import ProductFormClient from '../ProductFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Add New Product - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function NewProductPage() {
  await connectToDatabase()

  await requireAdminPage('products')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <ProductFormClient />
    </div>
  )
}
