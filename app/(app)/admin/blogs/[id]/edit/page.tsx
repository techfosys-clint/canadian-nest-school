import React from 'react'
import { notFound } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Blog } from '@/lib/db/models/Blog'
import BlogFormClient from '../../BlogFormClient'
import { safeId } from '@/lib/db/safeId'
import { requireAdminPage } from '@/lib/auth/adminPage'

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params
  await connectToDatabase()
  const blog = await Blog.findById(safeId(id)).select('title').lean()
  if (!blog) return { title: 'Edit Blog - Canadian Nest School' }
  return {
    title: `Edit: ${blog.title} - Canadian Nest School Admin`,
  }
}

export const dynamic = 'force-dynamic'

export default async function EditBlogPage({ params }: Props) {
  const { id } = await params
  await connectToDatabase()

  await requireAdminPage('blogs')

  // Fetch blog post
  const blogDoc = await Blog.findById(safeId(id))
    .populate({ path: 'coverImage', select: 'url' })
    .lean() as any

  if (!blogDoc) notFound()

  // Serialize blog data
  const serializedBlog = {
    id: blogDoc._id.toString(),
    title: blogDoc.title,
    content: typeof blogDoc.content === 'string' ? blogDoc.content : JSON.stringify(blogDoc.content),
    coverImageUrl: blogDoc.coverImage?.url || '',
    tags: blogDoc.tags || [],
    seo: {
      metaTitle: blogDoc.seo?.metaTitle || '',
      metaDescription: blogDoc.seo?.metaDescription || '',
      keywords: blogDoc.seo?.keywords || '',
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <BlogFormClient initialBlog={serializedBlog} />
    </div>
  )
}
