/**
 * One access map for the admin console, shared by the sidebar, the page
 * guards and the staff permission pickers, so all three agree.
 *
 * - admin: every area.
 * - staff: only the areas whose permission key is in their `permissions[]`.
 * - instructor: the areas listed for instructors; the APIs then limit them
 *   to their own courses and batches.
 *
 * Pure data and functions: safe to import from client and server code.
 */

export type ConsoleRole = 'admin' | 'staff' | 'instructor'

export type ConsoleUser = {
  role: string
  permissions?: string[] | null
}

/** Permission keys an admin can grant to a staff account. */
export const STAFF_PERMISSIONS = [
  { key: 'courses', label: 'Courses & Batches' },
  { key: 'lessons', label: 'Lessons & Submissions' },
  { key: 'live-classes', label: 'Live Classes' },
  { key: 'enrollments', label: 'Enrollments' },
  { key: 'certificates', label: 'Certificates' },
  { key: 'reviews', label: 'Reviews Moderation' },
  { key: 'messages', label: 'Contact Messages' },
  { key: 'categories', label: 'Categories' },
  { key: 'blogs', label: 'Blog Posts' },
  { key: 'faqs', label: 'FAQs' },
  { key: 'media', label: 'Media Library' },
  { key: 'coupons', label: 'Coupons' },
  { key: 'products', label: 'Shop Products' },
  { key: 'orders', label: 'Shop Orders' },
] as const

/** Permission keys an admin can grant to an instructor account. */
export const INSTRUCTOR_PERMISSIONS = [
  { key: 'reviews-own', label: 'Moderate My Reviews' },
] as const

/** The permission choices shown for a role in the staff forms. */
export function permissionOptionsFor(role: string) {
  if (role === 'staff') return STAFF_PERMISSIONS
  if (role === 'instructor') return INSTRUCTOR_PERMISSIONS
  return []
}

/** Drops unknown keys and keys that do not apply to the role. */
export function sanitizePermissions(role: string, permissions: unknown): string[] {
  if (!Array.isArray(permissions)) return []
  const allowed = new Set<string>(permissionOptionsFor(role).map((p) => p.key))
  return [...new Set(permissions.filter((p): p is string => typeof p === 'string' && allowed.has(p)))]
}

type Area = {
  /** Roles that may open the area. Admin is always allowed. */
  roles: ConsoleRole[]
  /** For staff: the permission key that unlocks the area. */
  permission?: string
}

export const ADMIN_AREAS = {
  overview: { roles: ['admin', 'staff', 'instructor'] },
  'my-profile': { roles: ['admin', 'staff', 'instructor'] },
  courses: { roles: ['admin', 'staff', 'instructor'], permission: 'courses' },
  lessons: { roles: ['admin', 'staff', 'instructor'], permission: 'lessons' },
  submissions: { roles: ['admin', 'staff', 'instructor'], permission: 'lessons' },
  'live-classes': { roles: ['admin', 'staff', 'instructor'], permission: 'live-classes' },
  attendance: { roles: ['admin', 'instructor'] },
  'my-reviews': { roles: ['admin', 'instructor'] },
  certificates: { roles: ['admin', 'staff'], permission: 'certificates' },
  reviews: { roles: ['admin', 'staff'], permission: 'reviews' },
  messages: { roles: ['admin', 'staff'], permission: 'messages' },
  categories: { roles: ['admin', 'staff'], permission: 'categories' },
  blogs: { roles: ['admin', 'staff'], permission: 'blogs' },
  faqs: { roles: ['admin', 'staff'], permission: 'faqs' },
  media: { roles: ['admin', 'staff'], permission: 'media' },
  coupons: { roles: ['admin', 'staff'], permission: 'coupons' },
  'sms-reminders': { roles: ['admin'] },
  products: { roles: ['admin', 'staff'], permission: 'products' },
  orders: { roles: ['admin', 'staff'], permission: 'orders' },
  // Instructors only get the students of their own courses and batches
  // (see /api/admin/enrollments).
  enrollments: { roles: ['admin', 'staff', 'instructor'], permission: 'enrollments' },
  'staff-register': { roles: ['admin'] },
  'users-db': { roles: ['admin'] },
} satisfies Record<string, Area>

export type AdminArea = keyof typeof ADMIN_AREAS

export function canAccessArea(user: ConsoleUser | null | undefined, area: AdminArea): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  const rule: Area = ADMIN_AREAS[area]
  if (!rule.roles.includes(user.role as ConsoleRole)) return false
  if (user.role === 'staff') {
    // Staff areas without a permission key are open to every staff account.
    return !rule.permission || (user.permissions || []).includes(rule.permission)
  }
  return true
}

/** Which area an /admin/... path belongs to, or null for unknown paths. */
export function areaForPath(pathname: string): AdminArea | null {
  const segment = pathname.replace(/^\/admin\/?/, '').split('/')[0]
  if (!segment) return 'overview'
  return segment in ADMIN_AREAS ? (segment as AdminArea) : null
}
