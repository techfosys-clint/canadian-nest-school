import { describe, expect, it } from 'vitest'
import { sortByCurriculum, withCurriculumSequence } from './sequence'

const modules = ['Speaking Foundations', 'Everyday Conversations', 'Fluency Practice']

describe('course curriculum order', () => {
  it('follows the Course Modules list, then the position inside each module', () => {
    const lessons = [
      // Serial numbers deliberately disagree with the module positions.
      { id: 'fluency-1', moduleName: 'Fluency Practice', moduleOrder: 1, order: 1 },
      { id: 'everyday-2', moduleName: 'Everyday Conversations', moduleOrder: 2, order: 2 },
      { id: 'speaking-2', moduleName: 'Speaking Foundations', moduleOrder: 2, order: 3 },
      { id: 'everyday-1', moduleName: 'Everyday Conversations', moduleOrder: 1, order: 9 },
      { id: 'speaking-1', moduleName: 'Speaking Foundations', moduleOrder: 1, order: 7 },
    ]

    expect(sortByCurriculum(lessons, modules).map((l) => l.id)).toEqual([
      'speaking-1', 'speaking-2', 'everyday-1', 'everyday-2', 'fluency-1',
    ])
  })

  it('numbers the lessons 1, 2, 3… in that order', () => {
    const lessons = [
      { id: 'b', moduleName: 'Everyday Conversations', moduleOrder: 1, order: 40 },
      { id: 'a', moduleName: 'Speaking Foundations', moduleOrder: 1, order: 90 },
    ]
    expect(withCurriculumSequence(lessons, modules).map((l) => [l.id, l.order])).toEqual([
      ['a', 1],
      ['b', 2],
    ])
  })

  it('matches module names regardless of spacing or capital letters', () => {
    const lessons = [
      { id: 'second', moduleName: 'everyday  conversations', moduleOrder: 1, order: 1 },
      { id: 'first', moduleName: ' Speaking Foundations', moduleOrder: 1, order: 2 },
    ]
    expect(sortByCurriculum(lessons, modules).map((l) => l.id)).toEqual(['first', 'second'])
  })

  it('puts lessons from unlisted modules after the listed ones, in their old order', () => {
    const lessons = [
      { id: 'general', moduleName: 'General Module', order: 1 },
      { id: 'old-module', moduleName: 'Removed Module', moduleOrder: 1, order: 5 },
      { id: 'listed', moduleName: 'Fluency Practice', moduleOrder: 1, order: 9 },
    ]
    expect(sortByCurriculum(lessons, modules).map((l) => l.id)).toEqual(['listed', 'general', 'old-module'])
  })

  it('falls back to the course-wide serial for older lessons without a module position', () => {
    const lessons = [
      { id: 'later', moduleName: 'Speaking Foundations', order: 4 },
      { id: 'earlier', moduleName: 'Speaking Foundations', order: 2 },
    ]
    expect(sortByCurriculum(lessons, modules).map((l) => l.id)).toEqual(['earlier', 'later'])
  })

  it('with no modules defined, keeps lessons in their serial order', () => {
    const lessons = [
      { id: 'two', order: 2 },
      { id: 'one', order: 1 },
    ]
    expect(sortByCurriculum(lessons, []).map((l) => l.id)).toEqual(['one', 'two'])
  })
})
