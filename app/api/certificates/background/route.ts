import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * Reads the certificate background. Each path is written out in full (not
 * picked from a list at runtime) so the build can tell exactly which file
 * is meant; a runtime-chosen path made Turbopack trace the whole project on
 * every build.
 */
async function readCertificateBackground(): Promise<Buffer | null> {
  try {
    return await fs.promises.readFile(
      path.join(process.cwd(), 'assets', 'certificates', 'certificate-background.webp'),
    )
  } catch {
    /* try the next location */
  }
  try {
    return await fs.promises.readFile(
      path.join(process.cwd(), 'public', 'media', 'certificate-background.webp'),
    )
  } catch {
    return null
  }
}

/**
 * Serves the certificate background image used by the real PDF generator,
 * so the public course-page sample matches production certificates.
 */
export async function GET() {
  const image = await readCertificateBackground()
  if (!image) {
    return NextResponse.json(
      { error: 'Certificate background not found.' },
      { status: 404 },
    )
  }
  return new NextResponse(new Uint8Array(image), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
    },
  })
}
