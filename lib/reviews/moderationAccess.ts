import { getAuthorizedUser } from '@/lib/auth/auth'
import { InstructorReview } from '@/lib/db/models/InstructorReview'
import { Review } from '@/lib/db/models/Review'

/**
 * Staff-register permission that lets an instructor approve, reject or
 * delete the reviews about themselves on the My Reviews page.
 * The full Reviews page stays behind the separate 'reviews' permission.
 */
export const OWN_REVIEWS_PERMISSION = 'reviews-own'

type ModeratorUser = { _id: unknown; role: string; permissions?: string[] }

/** True when this account may use moderation buttons at all. */
export function canModerateReviews(user: ModeratorUser | null | undefined): boolean {
  if (!user) return false
  if (user.role === 'admin') return true
  const permissions = user.permissions ?? []
  if (user.role === 'staff') return permissions.includes('reviews')
  if (user.role === 'instructor') return permissions.includes(OWN_REVIEWS_PERMISSION)
  return false
}

/**
 * Who may moderate this review pack (course review + the student's teacher
 * reviews). Admin and staff with 'reviews': any pack. Instructors with
 * OWN_REVIEWS_PERMISSION: only packs that include a review about them.
 */
export async function getPackModerator(courseReviewId: string) {
  const user = await getAuthorizedUser(['admin', 'staff', 'instructor'], 'reviews')
  if (!user || !canModerateReviews(user as ModeratorUser)) return null
  if (user.role !== 'instructor') return user

  const pack = await Review.findById(courseReviewId).select('student course').lean<{ student: unknown; course: unknown } | null>()
  if (!pack) return null
  const aboutThem = await InstructorReview.exists({
    instructor: user._id,
    student: pack.student,
    course: pack.course,
  })
  return aboutThem ? user : null
}
