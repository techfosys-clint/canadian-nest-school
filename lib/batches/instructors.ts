import mongoose from 'mongoose'

type BatchInstructorFields = {
  instructor?: unknown
  instructors?: unknown[] | null
}

function idOf(value: unknown): string | null {
  if (!value) return null
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value && '_id' in value) {
    return String((value as { _id: unknown })._id)
  }
  return String(value)
}

/**
 * Everyone teaching a batch, main instructor first, without duplicates.
 * Works for batches saved before the `instructors` list existed (they only
 * have `instructor`) and for populated or plain id values.
 */
export function batchInstructorIds(batch: BatchInstructorFields): string[] {
  const ids = [batch.instructor, ...(batch.instructors ?? [])]
    .map(idOf)
    .filter((id): id is string => Boolean(id))
  return [...new Set(ids)]
}

/** Whether this user teaches the batch (main or co-instructor). */
export function isBatchInstructor(batch: BatchInstructorFields, userId: unknown): boolean {
  const id = idOf(userId)
  return Boolean(id) && batchInstructorIds(batch).includes(id!)
}

/** Mongo filter for the batches a user teaches. */
export function batchesTaughtBy(userId: unknown) {
  return { $or: [{ instructor: userId }, { instructors: userId }] }
}

/**
 * Validates an instructor list from a request: a non-empty array of
 * distinct ids. Returns null when it is not valid.
 */
export function parseInstructorIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) return null
  const ids = value.map((id) => (typeof id === 'string' ? id.trim() : ''))
  if (ids.some((id) => !mongoose.isValidObjectId(id))) return null
  return [...new Set(ids)]
}
