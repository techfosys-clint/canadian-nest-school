'use client'

import { usePathname } from 'next/navigation'
import { studentSkeletonFor } from '@/components/skeletons/student'

/** Shows the skeleton of the portal page being opened. */
export default function Loading() {
  return studentSkeletonFor(usePathname() || '/dashboard')
}
