import crypto from 'crypto'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Student } from '@/lib/db/models/Student'
import { User } from '@/lib/db/models/User'
import { RevokedToken } from '@/lib/db/models/RevokedToken'

export type AccountKind = 'student' | 'user'

export const SUSPENDED_MESSAGE =
  'Your account has been suspended. Please contact support.'

/**
 * Remembers each account's suspended flag and session version for a short
 * time so the request gate (proxy.ts) doesn't hit the database on every
 * request. Suspending, deleting or changing a password clears the entry
 * right away (same server process).
 */
const CACHE_MS = 60 * 1000
type AccountInfo = { suspended: boolean; sessionVersion: number; exists: boolean }
const cache = new Map<string, { info: AccountInfo; at: number }>()
const revokedCache = new Map<string, { revoked: boolean; at: number }>()

function key(kind: AccountKind, id: string) {
  return `${kind}:${id}`
}

function trim<T>(map: Map<string, T>) {
  if (map.size > 5000) {
    for (const oldKey of [...map.keys()].slice(0, 1000)) map.delete(oldKey)
  }
}

export function isSuspendedStatus(status: unknown): boolean {
  return status === 'suspended'
}

export async function getAccountSessionInfo(
  kind: AccountKind,
  id: string,
): Promise<AccountInfo> {
  const k = key(kind, id)
  const hit = cache.get(k)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.info

  await connectToDatabase()
  const Model: any = kind === 'student' ? Student : User
  const doc = await Model.findById(id).select('status sessionVersion').lean()
  const info: AccountInfo = {
    exists: Boolean(doc),
    suspended: isSuspendedStatus(doc?.status),
    sessionVersion: Number(doc?.sessionVersion || 0),
  }
  cache.set(k, { info, at: Date.now() })
  trim(cache)
  return info
}

export async function isAccountSuspended(kind: AccountKind, id: string): Promise<boolean> {
  return (await getAccountSessionInfo(kind, id)).suspended
}

/** Forget a cached status (call after suspending, reactivating, deleting or a password change). */
export function clearAccountStatus(id: string) {
  cache.delete(key('student', id))
  cache.delete(key('user', id))
}

// ── Logged-out tokens ─────────────────────────────────────────

export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function isTokenRevoked(token: string): Promise<boolean> {
  const h = hashToken(token)
  const hit = revokedCache.get(h)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.revoked
  await connectToDatabase()
  const revoked = Boolean(await RevokedToken.exists({ tokenHash: h }))
  revokedCache.set(h, { revoked, at: Date.now() })
  trim(revokedCache)
  return revoked
}

/** Records a token as logged out until it would have expired anyway. */
export async function revokeToken(token: string, expiresAtSeconds?: number) {
  const h = hashToken(token)
  const expiresAt = expiresAtSeconds
    ? new Date(expiresAtSeconds * 1000)
    : new Date(Date.now() + 366 * 24 * 60 * 60 * 1000)
  if (expiresAt.getTime() <= Date.now()) return
  await connectToDatabase()
  await RevokedToken.updateOne(
    { tokenHash: h },
    { $setOnInsert: { tokenHash: h, expiresAt } },
    { upsert: true },
  )
  revokedCache.set(h, { revoked: true, at: Date.now() })
}

/**
 * Ends every session of an account (other devices included) by bumping its
 * session version. Returns the new version, to put in a fresh token for the
 * device that made the change.
 */
export async function endAllSessions(kind: AccountKind, id: string): Promise<number> {
  await connectToDatabase()
  const Model: any = kind === 'student' ? Student : User
  const updated = await Model.findByIdAndUpdate(
    id,
    { $inc: { sessionVersion: 1 } },
    { new: true, projection: { sessionVersion: 1 } },
  ).lean()
  clearAccountStatus(id)
  return Number(updated?.sessionVersion || 0)
}
