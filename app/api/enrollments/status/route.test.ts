import { beforeEach, expect, it, vi } from 'vitest'
import { GET } from './route'

const fixtures = vi.hoisted(() => ({ session: null as any, findOne: vi.fn() }))

vi.mock('@/lib/db/mongodb', () => ({ connectToDatabase: vi.fn() }))
vi.mock('@/lib/auth/learningSession', () => ({ getLearningSession: async () => fixtures.session }))
vi.mock('@/lib/db/models/Enrollment', () => ({ Enrollment: { findOne: fixtures.findOne } }))

const COURSE = '6b0c355013fbb78dcfd75989'
const get = (courseId = COURSE) => GET(new Request(`http://localhost/api/enrollments/status?courseId=${courseId}`))
const found = (doc: object | null) => ({ select: () => ({ lean: async () => doc }) })

beforeEach(() => {
  vi.resetAllMocks()
  fixtures.session = { account: { _id: 'student-id' }, role: 'student' }
})

it('reports an existing completed enrollment', async () => {
  fixtures.findOne.mockReturnValue(found({ _id: 'enrollment-id' }))

  const body = await (await get()).json()

  expect(fixtures.findOne).toHaveBeenCalledWith({ student: 'student-id', course: COURSE, paymentStatus: 'completed' })
  expect(body).toEqual({ success: true, enrolled: true, enrollmentId: 'enrollment-id' })
})

it('reports not enrolled when there is no completed enrollment', async () => {
  fixtures.findOne.mockReturnValue(found(null))

  expect(await (await get()).json()).toEqual({ success: true, enrolled: false })
})

it('needs a signed-in student and a valid course id', async () => {
  expect((await get('not-an-id')).status).toBe(400)
  fixtures.session = null
  expect((await get()).status).toBe(401)
})
