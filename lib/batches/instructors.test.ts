import { describe, expect, it } from 'vitest'
import { batchInstructorIds, batchesTaughtBy, isBatchInstructor, parseInstructorIds } from './instructors'

const A = '64b000000000000000000001'
const B = '64b000000000000000000002'
const C = '64b000000000000000000003'

describe('batch instructors', () => {
  it('reads older batches that only have one instructor', () => {
    expect(batchInstructorIds({ instructor: A })).toEqual([A])
  })

  it('lists the main instructor first, without duplicates, populated or not', () => {
    expect(batchInstructorIds({ instructor: { _id: A }, instructors: [{ _id: A }, B] })).toEqual([A, B])
  })

  it('treats co-instructors as teaching the batch', () => {
    const batch = { instructor: A, instructors: [A, B] }
    expect(isBatchInstructor(batch, B)).toBe(true)
    expect(isBatchInstructor(batch, A)).toBe(true)
    expect(isBatchInstructor(batch, C)).toBe(false)
  })

  it('finds batches by main or co-instructor', () => {
    expect(batchesTaughtBy(B)).toEqual({ $or: [{ instructor: B }, { instructors: B }] })
  })

  it('accepts a list of distinct ids and rejects bad input', () => {
    expect(parseInstructorIds([A, B, A])).toEqual([A, B])
    expect(parseInstructorIds([])).toBeNull()
    expect(parseInstructorIds('not-a-list')).toBeNull()
    expect(parseInstructorIds([A, 'nope'])).toBeNull()
  })
})
