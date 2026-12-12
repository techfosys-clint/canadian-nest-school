import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { FAQ } from '@/lib/db/models/FAQ'
import FAQsPageClient from './FAQsPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'FAQs Management - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function FAQsPage() {
  await connectToDatabase()

  await requireAdminPage('faqs')

  const faqsDocs = await FAQ.find().sort({ order: 1, createdAt: 1 }).lean()
  const faqs = faqsDocs.map((f: any) => ({
    id: f._id.toString(), question: f.question, answer: f.answer, order: f.order, isActive: f.isActive,
  }))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <FAQsPageClient initialFaqs={faqs} />
    </div>
  )
}
