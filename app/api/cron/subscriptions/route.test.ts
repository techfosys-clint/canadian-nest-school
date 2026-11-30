import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, bdStartOfToday } from '@/lib/subscriptions/billing'
import { GET } from './route'

const fixtures = vi.hoisted(() => ({
  findEnrollments: vi.fn(),
  findEnrollmentById: vi.fn(),
  updateEnrollment: vi.fn(),
  snapshot: vi.fn(),
  healRenewals: vi.fn(),
  sendSms: vi.fn(),
}))

vi.mock('@/lib/db/mongodb', () => ({ connectToDatabase: vi.fn() }))
vi.mock('@/lib/db/models/Enrollment', () => ({
  Enrollment: {
    find: fixtures.findEnrollments,
    findById: fixtures.findEnrollmentById,
    updateOne: fixtures.updateEnrollment,
  },
}))
vi.mock('@/lib/db/models/Course', () => ({
  Course: { findById: () => ({ select: () => ({ lean: async () => ({ _id: 'course', title: 'Spoken English' }) }) }) },
}))
vi.mock('@/lib/db/models/SmsReminderSettings', () => ({
  SmsReminderSettings: { findOne: () => ({ lean: async () => ({ enabled: true }) }) },
}))
vi.mock('@/lib/db/models/SubscriptionSmsLog', () => ({
  SubscriptionSmsLog: {
    countDocuments: async () => 0,
    findOne: () => ({ lean: async () => null }),
    create: vi.fn(),
  },
}))
vi.mock('@/lib/db/models/Student', () => ({
  Student: { findById: () => ({ select: () => ({ lean: async () => ({ name: 'Demo', phone: '01711111111' }) }) }) },
}))
vi.mock('@/lib/db/models/User', () => ({ User: { findById: vi.fn() } }))
vi.mock('@/lib/sms', () => ({ sendSms: fixtures.sendSms }))
vi.mock('@/lib/subscriptions/billing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/subscriptions/billing')>()),
  getSubscriptionAccessSnapshot: fixtures.snapshot,
}))
vi.mock('@/lib/payments/healPendingSubscriptionPayments', () => ({
  healEnrollmentPendingRenewals: fixtures.healRenewals,
}))

process.env.CRON_SECRET = 'test-secret'

function query(list: object[]) {
  const chain = {
    select: () => chain,
    populate: () => chain,
    lean: async () => list,
  }
  return chain
}

function runCron() {
  return GET(new Request('http://localhost/api/cron/subscriptions', {
    headers: { authorization: 'Bearer test-secret' },
  }))
}

const overdue = {
  _id: 'enrollment',
  course: 'course',
  billingType: 'monthly',
  paidUntil: new Date('2026-01-01T00:00:00Z'),
}

beforeEach(() => {
  vi.resetAllMocks()
  fixtures.sendSms.mockResolvedValue(true)
})

describe('daily fee job: blocking', () => {
  it('does not block a student whose pending renewal EPS confirms as paid', async () => {
    fixtures.findEnrollments.mockReturnValueOnce(query([overdue])).mockReturnValueOnce(query([]))
    fixtures.snapshot.mockReturnValueOnce({ isBlocked: true }).mockReturnValueOnce({ isBlocked: false })
    fixtures.healRenewals.mockResolvedValue(1)
    fixtures.findEnrollmentById.mockReturnValue({
      select: () => ({ lean: async () => ({ ...overdue, paidUntil: new Date('2026-02-01T00:00:00Z') }) }),
    })

    const { summary } = await (await runCron()).json()

    expect(fixtures.healRenewals).toHaveBeenCalledWith('enrollment')
    expect(fixtures.updateEnrollment).not.toHaveBeenCalled()
    expect(summary.blocked).toBe(0)
  })

  it('still blocks when there is no paid renewal', async () => {
    fixtures.findEnrollments.mockReturnValueOnce(query([overdue])).mockReturnValueOnce(query([]))
    fixtures.snapshot.mockReturnValue({ isBlocked: true })
    fixtures.healRenewals.mockResolvedValue(0)

    const { summary } = await (await runCron()).json()

    expect(fixtures.updateEnrollment).toHaveBeenCalledWith(
      { _id: 'enrollment' },
      { $set: { accessStatus: 'blocked' } },
    )
    expect(summary.blocked).toBe(1)
  })

  it('still blocks when the EPS check itself fails', async () => {
    fixtures.findEnrollments.mockReturnValueOnce(query([overdue])).mockReturnValueOnce(query([]))
    fixtures.snapshot.mockReturnValue({ isBlocked: true })
    fixtures.healRenewals.mockRejectedValue(new Error('EPS down'))

    const { summary } = await (await runCron()).json()

    expect(summary.blocked).toBe(1)
  })
})

describe('daily fee job: reminder SMS', () => {
  function dueInTwoDays() {
    return {
      _id: 'enrollment',
      student: 'student',
      billingType: 'monthly',
      paidUntil: addDays(bdStartOfToday(new Date()), 2),
      course: {
        title: 'Spoken English',
        smsReminderEnabled: true,
        smsOffsetDaysBeforeEnd: [2],
        smsMaxMessagesPerPeriod: 3,
        paymentPlans: [{ type: 'monthly', price: 1500 }],
      },
    }
  }

  it('does not send a fee reminder when a pending renewal turns out to be paid', async () => {
    fixtures.findEnrollments.mockReturnValueOnce(query([])).mockReturnValueOnce(query([dueInTwoDays()]))
    fixtures.healRenewals.mockResolvedValue(1)

    const { summary } = await (await runCron()).json()

    expect(fixtures.healRenewals).toHaveBeenCalledWith('enrollment')
    expect(fixtures.sendSms).not.toHaveBeenCalled()
    expect(summary.smsSent).toBe(0)
  })

  it('sends the reminder when nothing was paid', async () => {
    fixtures.findEnrollments.mockReturnValueOnce(query([])).mockReturnValueOnce(query([dueInTwoDays()]))
    fixtures.healRenewals.mockResolvedValue(0)

    const { summary } = await (await runCron()).json()

    expect(fixtures.sendSms).toHaveBeenCalledOnce()
    expect(summary.smsSent).toBe(1)
  })
})
