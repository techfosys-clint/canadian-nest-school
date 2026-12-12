import React from 'react'
import { requireAdminPage } from '@/lib/auth/adminPage'
import StaffRegisterFormClient from '../StaffRegisterFormClient'

export const metadata = {
  title: 'Register Faculty - Canadian Nest School Admin',
  description: 'Create new administrator, staff, or instructor profiles.',
}

export default async function RegisterFacultyPage() {
  await requireAdminPage('staff-register')

  return (
    <div className="container mx-auto px-6 py-8">
      <StaffRegisterFormClient />
    </div>
  )
}
