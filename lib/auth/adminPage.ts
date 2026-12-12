import { redirect } from 'next/navigation'
import { connectToDatabase } from '@/lib/db/mongodb'
import { getStaffUser, type StaffUser } from '@/lib/auth/staffScope'
import { canAccessArea, type AdminArea } from '@/lib/auth/adminAreas'

/**
 * Guard for server-rendered admin pages. Runs before any data is loaded, so
 * a page never renders (or sends) data the account may not see.
 * - not signed in as console staff → /admin/login
 * - signed in but the area is not theirs → /admin
 */
export async function requireAdminPage(area: AdminArea): Promise<StaffUser> {
  await connectToDatabase()
  const user = await getStaffUser()
  if (!user) redirect('/admin/login')
  if (!canAccessArea(user, area)) redirect('/admin')
  return user
}
