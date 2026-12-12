'use client'

/**
 * Tells the server the student opened a live class, for auto attendance.
 * Fire-and-forget: `keepalive` lets it finish while the Zoom tab opens, and
 * a failure never blocks joining the class.
 */
export function recordLiveJoin(lessonId: string | undefined | null) {
  if (!lessonId) return
  try {
    void fetch('/api/attendance/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonId }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // ignore
  }
}
