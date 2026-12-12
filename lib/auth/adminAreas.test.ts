import { describe, expect, it } from 'vitest'
import { areaForPath, canAccessArea, sanitizePermissions } from './adminAreas'

const admin = { role: 'admin', permissions: [] }
const instructor = { role: 'instructor', permissions: ['reviews-own'] }
const blogStaff = { role: 'staff', permissions: ['blogs'] }

describe('canAccessArea', () => {
  it('lets admins into every area', () => {
    expect(canAccessArea(admin, 'enrollments')).toBe(true)
    expect(canAccessArea(admin, 'coupons')).toBe(true)
  })

  it('keeps instructor areas when the instructor has extra permissions', () => {
    // Regression: any permission used to hide Live Classes and Attendance.
    expect(canAccessArea(instructor, 'live-classes')).toBe(true)
    expect(canAccessArea(instructor, 'attendance')).toBe(true)
    expect(canAccessArea(instructor, 'courses')).toBe(true)
    expect(canAccessArea(instructor, 'coupons')).toBe(false)
  })

  it('limits staff to the areas they were given', () => {
    expect(canAccessArea(blogStaff, 'blogs')).toBe(true)
    expect(canAccessArea(blogStaff, 'coupons')).toBe(false)
    expect(canAccessArea(blogStaff, 'my-profile')).toBe(true)
  })

  it('never opens admin-only areas to staff, whatever they hold', () => {
    const everything = { role: 'staff', permissions: ['overview', 'users-db', 'staff-register'] }
    expect(canAccessArea(everything, 'users-db')).toBe(false)
    expect(canAccessArea(everything, 'staff-register')).toBe(false)
    expect(canAccessArea(everything, 'my-reviews')).toBe(false)
  })

  it('opens Enrollments to staff with the permission and to instructors', () => {
    expect(canAccessArea({ role: 'staff', permissions: ['enrollments'] }, 'enrollments')).toBe(true)
    expect(canAccessArea(blogStaff, 'enrollments')).toBe(false)
    expect(canAccessArea({ role: 'instructor', permissions: [] }, 'enrollments')).toBe(true)
  })

  it('refuses unknown roles and missing users', () => {
    expect(canAccessArea({ role: 'student' }, 'overview')).toBe(false)
    expect(canAccessArea(null, 'overview')).toBe(false)
  })
})

describe('sanitizePermissions', () => {
  it('keeps only keys that fit the role', () => {
    expect(sanitizePermissions('staff', ['blogs', 'reviews-own', 'blogs', 'nope', 7])).toEqual(['blogs'])
    expect(sanitizePermissions('instructor', ['courses', 'reviews-own'])).toEqual(['reviews-own'])
    expect(sanitizePermissions('admin', ['courses'])).toEqual([])
    expect(sanitizePermissions('staff', 'blogs')).toEqual([])
  })
})

describe('areaForPath', () => {
  it('maps console paths to areas', () => {
    expect(areaForPath('/admin')).toBe('overview')
    expect(areaForPath('/admin/courses/abc/edit')).toBe('courses')
    expect(areaForPath('/admin/staff-register/new')).toBe('staff-register')
    expect(areaForPath('/admin/login')).toBeNull()
  })
})
