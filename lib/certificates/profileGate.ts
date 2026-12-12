'use client'

import Swal from 'sweetalert2'
import { PROFILE_FOR_CERTIFICATE_URL } from '@/lib/students/profileCompletion'

type DownloadError = { code?: string; missing?: string[]; redirectTo?: string }

/**
 * Handles the download API's PROFILE_INCOMPLETE answer: explains what is
 * missing and offers to open the profile page. Returns true when handled.
 */
export async function handleProfileIncomplete(data: DownloadError): Promise<boolean> {
  if (data.code !== 'PROFILE_INCOMPLETE') return false

  const missing = data.missing ?? []
  const parts = [
    missing.includes('certificateName') && 'the name to print on it (in English)',
    missing.includes('photo') && 'a student photo',
  ].filter(Boolean)

  const result = await Swal.fire({
    icon: 'info',
    title: 'Complete Your Profile',
    text: `Your certificate is ready. Before we print it, please add ${parts.join(' and ') || 'a few profile details'}.`,
    showCancelButton: true,
    confirmButtonText: 'Complete Profile',
    cancelButtonText: 'Later',
    confirmButtonColor: '#E61C24',
    background: '#ffffff',
    color: '#1e293b',
  })
  if (result.isConfirmed && typeof window !== 'undefined') {
    window.location.href = data.redirectTo || PROFILE_FOR_CERTIFICATE_URL
  }
  return true
}
