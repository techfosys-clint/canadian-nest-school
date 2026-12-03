/**
 * The one rule for the order students go through a course:
 *
 * 1. Modules in the order of the course's "Course Modules" list.
 * 2. Inside a module, lessons by their "Display Order (within module)".
 *
 * Lessons whose module is not in that list (e.g. "General Module", or a
 * module that was removed) come after the listed modules, grouped by module.
 * Older lessons without a module position fall back to their course-wide
 * serial number.
 */

type SequencedLesson = {
  moduleName?: string | null
  moduleOrder?: number | null
  order?: number | null
  id?: string
  _id?: unknown
}

export function normalizeModuleName(name?: string | null): string {
  return (name || 'General Module').trim().replace(/\s+/g, ' ').toLowerCase()
}

function lessonKey(lesson: SequencedLesson): string {
  return String(lesson.id ?? lesson._id ?? '')
}

function positionInModule(lesson: SequencedLesson): number {
  return Number(lesson.moduleOrder ?? lesson.order ?? 0) || 0
}

/** Lessons sorted in the order students take them. Does not change them. */
export function sortByCurriculum<T extends SequencedLesson>(
  lessons: readonly T[],
  courseModules: readonly string[] = [],
): T[] {
  const declared = new Map(courseModules.map((name, index) => [normalizeModuleName(name), index]))

  // Unlisted modules keep their previous relative order: by their earliest
  // course-wide serial, then by name.
  const earliestSerial = new Map<string, number>()
  for (const lesson of lessons) {
    const key = normalizeModuleName(lesson.moduleName)
    const serial = Number(lesson.order ?? Number.MAX_SAFE_INTEGER)
    earliestSerial.set(key, Math.min(earliestSerial.get(key) ?? Number.MAX_SAFE_INTEGER, serial))
  }

  return [...lessons].sort((a, b) => {
    const moduleA = normalizeModuleName(a.moduleName)
    const moduleB = normalizeModuleName(b.moduleName)
    if (moduleA !== moduleB) {
      const posA = declared.get(moduleA) ?? Number.MAX_SAFE_INTEGER
      const posB = declared.get(moduleB) ?? Number.MAX_SAFE_INTEGER
      if (posA !== posB) return posA - posB
      const serialA = earliestSerial.get(moduleA)!
      const serialB = earliestSerial.get(moduleB)!
      if (serialA !== serialB) return serialA - serialB
      return moduleA.localeCompare(moduleB)
    }
    return (
      positionInModule(a) - positionInModule(b) ||
      Number(a.order ?? 0) - Number(b.order ?? 0) ||
      lessonKey(a).localeCompare(lessonKey(b))
    )
  })
}

/**
 * Sorted lessons with `order` replaced by their step in the course (1, 2,
 * 3, …). Screens that sort modules or "next lesson" by `order` then follow
 * the curriculum rule above.
 */
export function withCurriculumSequence<T extends SequencedLesson>(
  lessons: readonly T[],
  courseModules: readonly string[] = [],
): (T & { order: number })[] {
  return sortByCurriculum(lessons, courseModules).map((lesson, index) => ({
    ...lesson,
    order: index + 1,
  }))
}
