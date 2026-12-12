'use client'

import { usePathname } from 'next/navigation'
import { publicSkeletonFor } from '@/components/skeletons/public'

/** Shows the skeleton of the page being opened, under the fixed navbar. */
export default function Loading() {
  return publicSkeletonFor(usePathname() || '/')
}
