/**
 * One ordering for every live class list (admin and student):
 *   1. upcoming / in progress — soonest first
 *   2. ended — most recent first
 *   3. no date yet — at the bottom, in syllabus order
 */

type Orderable = { liveDate: string | null; duration?: number; order?: number | null }

export type LiveClassPhase = 'upcoming' | 'ended' | 'unscheduled'

export function liveClassPhase(item: Orderable, now: number): LiveClassPhase {
  if (!item.liveDate) return 'unscheduled'
  const start = new Date(item.liveDate).getTime()
  if (Number.isNaN(start)) return 'unscheduled'
  return start + (item.duration || 60) * 60 * 1000 < now ? 'ended' : 'upcoming'
}

export function orderLiveClasses<T extends Orderable>(items: T[], now: number): T[] {
  const time = (item: T) => new Date(item.liveDate as string).getTime()
  const upcoming = items.filter((i) => liveClassPhase(i, now) === 'upcoming').sort((a, b) => time(a) - time(b))
  const ended = items.filter((i) => liveClassPhase(i, now) === 'ended').sort((a, b) => time(b) - time(a))
  const unscheduled = items
    .filter((i) => liveClassPhase(i, now) === 'unscheduled')
    .sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER))
  return [...upcoming, ...ended, ...unscheduled]
}
