import React from 'react'
import { notFound } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { FAQ } from '@/lib/db/models/FAQ'
import FAQFormClient from '../../FAQFormClient'
import { safeId } from '@/lib/db/safeId'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Edit FAQ - Canadian Nest School Admin',
  description: 'Edit a landing page FAQ answer.',
}

type Props = {
  params: Promise<{ id: string }>
}

export const dynamic = 'force-dynamic'

export default async function EditFAQPage({ params }: Props) {
  await connectToDatabase()
  const { id } = await params

  // Session verification
  await requireAdminPage('faqs')

  // Fetch FAQ document
  const faqDoc = await FAQ.findById(safeId(id)).lean()
  if (!faqDoc) notFound()

  const serializedFAQ = {
    id: faqDoc._id.toString(),
    question: faqDoc.question,
    answer: faqDoc.answer,
    questionBn: (faqDoc as any).questionBn || '',
    answerBn: (faqDoc as any).answerBn || '',
    order: faqDoc.order || 0,
    isActive: faqDoc.isActive ?? true,
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <FAQFormClient initialData={serializedFAQ} />
    </div>
  )
}
