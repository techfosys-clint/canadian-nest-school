import React from 'react'
import { notFound } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Product } from '@/lib/db/models/Product'
import ProductFormClient from '../../ProductFormClient'
import { safeId } from '@/lib/db/safeId'
import { requireAdminPage } from '@/lib/auth/adminPage'

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params
  await connectToDatabase()
  const product = await Product.findById(safeId(id)).select('title').lean()
  if (!product) return { title: 'Edit Product - Canadian Nest School' }
  return {
    title: `Edit Product: ${(product as any).title} - Canadian Nest School Admin`,
  }
}

export const dynamic = 'force-dynamic'

export default async function EditProductPage({ params }: Props) {
  const { id } = await params
  await connectToDatabase()

  await requireAdminPage('products')

  const productDoc = await Product.findById(safeId(id)).select('+ebookPages').lean() as any
  if (!productDoc) notFound()

  const serializedProduct = {
    id: productDoc._id.toString(),
    title: productDoc.title,
    slug: productDoc.slug,
    shortDescription: productDoc.shortDescription || '',
    description: typeof productDoc.description === 'string' ? productDoc.description : '',
    price: productDoc.price,
    comparePrice: productDoc.comparePrice,
    thumbnail: productDoc.thumbnail || '',
    images: productDoc.images || [],
    productType: productDoc.productType,
    introVideo: productDoc.introVideo,
    ebookPages: productDoc.ebookPages,
    author: productDoc.author || '',
    sku: productDoc.sku || '',
    category: productDoc.category || '',
    stock: productDoc.stock === undefined ? null : productDoc.stock,
    status: productDoc.status,
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <ProductFormClient initialData={serializedProduct} />
    </div>
  )
}
