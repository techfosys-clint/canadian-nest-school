import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Blog } from '@/lib/db/models/Blog'
import BlogsPageClient from './BlogsPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Blog Management - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function BlogsPage() {
  await connectToDatabase()

  await requireAdminPage('blogs')

  const blogsDocs = await Blog.find()
    .populate({ path: 'author', select: 'name' })
    .populate({ path: 'coverImage', select: 'url alt' })
    .sort({ createdAt: -1 })
    .lean()

  const blogs = JSON.parse(JSON.stringify(
    (blogsDocs as any[]).map(b => ({
      id: b._id.toString(),
      title: b.title || '',
      content: typeof b.content === 'string' ? b.content : JSON.stringify(b.content || {}),
      authorName: b.author?.name || 'Unknown',
      coverImageUrl: b.coverImage?.url || '',
      publishedDate: b.publishedDate ? b.publishedDate.toISOString() : '',
      tags: (b.tags || []).map((t: any) => ({
        tag: typeof t === 'string' ? t : (t?.tag || '')
      })),
    }))
  ))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <BlogsPageClient initialBlogs={blogs} />
    </div>
  )
}
