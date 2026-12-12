import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { ContactMessage } from '@/lib/db/models/ContactMessage'
import { formatBdDateTime } from '@/lib/bdTime'
import { getContactInboxEmail } from '@/lib/email'
import MessagesPageClient from './MessagesPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Contact Messages - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function MessagesPage() {
  await connectToDatabase()

  await requireAdminPage('messages')

  const docs = await ContactMessage.find().sort({ createdAt: -1 }).limit(500).lean()
  const messages = docs.map((m: any) => ({
    id: m._id.toString(),
    name: m.name,
    email: m.email,
    phone: m.phone || '',
    subject: m.subject,
    message: m.message,
    locale: m.locale === 'en' ? 'en' : 'bn',
    emailSent: !!m.emailSent,
    handled: !!m.handled,
    receivedAt: formatBdDateTime(m.createdAt, { month: 'short' }),
  })) as Array<{
    id: string
    name: string
    email: string
    phone: string
    subject: string
    message: string
    locale: 'bn' | 'en'
    emailSent: boolean
    handled: boolean
    receivedAt: string
  }>

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <MessagesPageClient initialMessages={messages} inboxEmail={getContactInboxEmail()} />
    </div>
  )
}
