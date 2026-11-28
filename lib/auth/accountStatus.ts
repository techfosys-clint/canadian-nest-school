import { connectToDatabase } from '@/lib/db/mongodb'
import { Student } from '@/lib/db/models/Student'
import { User } from '@/lib/db/models/User'

export type AccountKind = 'student' | 'user'

export const SUSPENDED_MESSAGE =
  'Your account has been suspended. Please contact support.'

/**
 * Remembers each account's suspended flag for a short time so the request
 * gate (proxy.ts) doesn't hit the database on every request. Suspending or
 * deleting an account clears its entry right away (same server process).
 */
const CACHE_MS = 60 * 1000
const cache = new Map<string, { suspended: boolean; at: number }>()

function key(kind: AccountKind, id: string) {
  return `${kind}:${id}`
}

export function isSuspendedStatus(status: unknown): boolean {
  return status === 'suspended'
}

export async function isAccountSuspended(
  kind: AccountKind,
  id: string,
): Promise<boolean> {
  const k = key(kind, id)
  const hit = cache.get(k)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.suspended

  await connectToDatabase()
  const Model: any = kind === 'student' ? Student : User
  const doc = await Model.findById(id).select('status').lean()
  // A deleted account is treated as not suspended here; the routes
  // themselves already refuse sessions for accounts that no longer exist.
  const suspended = isSuspendedStatus(doc?.status)
  cache.set(k, { suspended, at: Date.now() })
  if (cache.size > 5000) {
    // Simple bound: drop the oldest entries.
    for (const oldKey of [...cache.keys()].slice(0, 1000)) cache.delete(oldKey)
  }
  return suspended
}

/** Forget a cached status (call after suspending, reactivating or deleting). */
export function clearAccountStatus(id: string) {
  cache.delete(key('student', id))
  cache.delete(key('user', id))
}
