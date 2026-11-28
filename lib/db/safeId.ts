import { isValidObjectId } from 'mongoose'

/**
 * Returns the id when it's a valid MongoDB id, otherwise null.
 *
 * `Model.findById('undefined')` throws a CastError (a 500 page), while
 * `Model.findById(null)` simply finds nothing, so pages wrap URL ids with
 * this and their usual "not found" handling takes over.
 */
export function safeId(id: unknown): string | null {
  return typeof id === 'string' && isValidObjectId(id) && /^[a-f0-9]{24}$/i.test(id)
    ? id
    : null
}
