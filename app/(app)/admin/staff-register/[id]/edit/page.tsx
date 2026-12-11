import React from 'react'
import { notFound } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { User } from '@/lib/db/models/User'
import { requireAdminPage } from '@/lib/auth/adminPage'
import StaffEditFormClient from './StaffEditFormClient'
import { safeId } from '@/lib/db/safeId'

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params
  await connectToDatabase()
  const member = await User.findById(safeId(id)).select('name').lean()
  if (!member) return { title: 'Edit Faculty - Canadian Nest School' }
  return {
    title: `Edit: ${member.name} - Canadian Nest School Admin`,
  }
}

export const dynamic = 'force-dynamic'

export default async function EditStaffPage({ params }: Props) {
  const { id } = await params
  await connectToDatabase()

  await requireAdminPage('staff-register')

  // Fetch the faculty member
  const staffDoc = await User.findById(safeId(id))
    .populate('profilePic')
    .lean() as any

  if (!staffDoc) notFound()

  // Serialize staff data for the client form
  const serializedStaff = {
    id: staffDoc._id.toString(),
    name: staffDoc.name,
    email: staffDoc.email,
    phone: staffDoc.phone || '',
    role: staffDoc.role,
    designation: staffDoc.designation || '',
    bio: staffDoc.bio || '',
    showOnInstructorsPage:
      staffDoc.showOnInstructorsPage === true ||
      staffDoc.role === 'instructor',
    permissions: staffDoc.permissions || [],
    profilePicId: staffDoc.profilePic?._id?.toString() || '',
    profilePicUrl: staffDoc.profilePic?.url || '',
  }

  return (
    <div className="container mx-auto px-6 py-8">
      <StaffEditFormClient initialStaff={serializedStaff} />
    </div>
  )
}
