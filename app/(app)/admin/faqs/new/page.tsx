import React from 'react'
import FAQFormClient from '../FAQFormClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Create FAQ - Canadian Nest School Admin',
  description: 'Create a new landing page FAQ document.',
}

export default async function NewFAQPage() {
  // Session verification
  await requireAdminPage('faqs')

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <FAQFormClient />
    </div>
  )
}
