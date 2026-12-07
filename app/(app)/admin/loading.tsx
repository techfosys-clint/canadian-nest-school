'use client'

import { usePathname } from 'next/navigation'
import { adminSkeletonFor } from '@/components/skeletons/admin'

/** Shows the skeleton of the console page being opened. */
export default function Loading() {
  return adminSkeletonFor(usePathname() || '/admin')
}
