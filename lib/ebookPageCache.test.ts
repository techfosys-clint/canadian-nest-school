import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearPageCache, getCachedPage, setCachedPage } from './ebookPageCache'

describe('eBook page cache', () => {
  afterEach(() => {
    clearPageCache()
    vi.useRealTimers()
  })

  it('returns a stored page for the same student and page', () => {
    setCachedPage('student1:page.webp', new Uint8Array([1, 2, 3]))
    expect(getCachedPage('student1:page.webp')).toEqual(new Uint8Array([1, 2, 3]))
    expect(getCachedPage('student2:page.webp')).toBeNull()
  })

  it('forgets pages after 10 minutes', () => {
    vi.useFakeTimers()
    setCachedPage('k', new Uint8Array([1]))
    vi.advanceTimersByTime(10 * 60 * 1000 + 1)
    expect(getCachedPage('k')).toBeNull()
  })

  it('drops the oldest pages when it gets too big', () => {
    const big = new Uint8Array(30 * 1024 * 1024)
    setCachedPage('a', big)
    setCachedPage('b', big)
    setCachedPage('c', big) // 90 MB > 80 MB limit, so "a" goes
    expect(getCachedPage('a')).toBeNull()
    expect(getCachedPage('b')).not.toBeNull()
    expect(getCachedPage('c')).not.toBeNull()
  })
})
