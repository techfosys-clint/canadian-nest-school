/**
 * Sign-up asks only for mobile, name and password. Anything a certificate
 * needs is collected later, the first time the student wants one.
 */

export type CertificateProfileField = 'certificateName' | 'photo'

type ProfileLike = {
  certificateName?: string | null
  profilePic?: unknown
}

/** English letters, spaces and . ' - only — what the certificate font can print. */
export const CERTIFICATE_NAME_PATTERN = /^[A-Za-z][A-Za-z .'-]{1,79}$/

export function isValidCertificateName(value: string): boolean {
  return CERTIFICATE_NAME_PATTERN.test(value.trim())
}

/** Fields still missing before a certificate can be issued. Empty = ready. */
export function missingForCertificate(profile: ProfileLike): CertificateProfileField[] {
  const missing: CertificateProfileField[] = []
  const certName = profile.certificateName?.trim() || ''
  if (!certName || !isValidCertificateName(certName)) missing.push('certificateName')
  if (!profile.profilePic) missing.push('photo')
  return missing
}

/** Where the student goes to fill in what's missing. */
export const PROFILE_FOR_CERTIFICATE_URL = '/dashboard/profile?for=certificate'
