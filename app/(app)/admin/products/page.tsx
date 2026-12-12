import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Product } from '@/lib/db/models/Product'
import ProductsPageClient from './ProductsPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Shop Products - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function ProductsPage() {
  await connectToDatabase()

  await requireAdminPage('products')

  const productDocs = await Product.find().sort({ createdAt: -1 }).lean()
  const products = productDocs.map((p: any) => ({
    id: p._id.toString(),
    title: p.title,
    slug: p.slug,
    price: p.price,
    comparePrice: p.comparePrice,
    thumbnail: p.thumbnail || '',
    productType: p.productType,
    stock: p.stock === undefined ? null : p.stock,
    status: p.status,
  }))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <ProductsPageClient initialProducts={products} />
    </div>
  )
}
