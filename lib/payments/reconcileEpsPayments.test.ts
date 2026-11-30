import { beforeEach, expect, it, vi } from 'vitest'
import { reconcileEpsPayments } from './reconcileEpsPayments'

const fixtures = vi.hoisted(() => ({
  findEnrollments: vi.fn(),
  findOrders: vi.fn(),
  findRenewals: vi.fn(),
  completeRenewal: vi.fn(),
  completeEnrollment: vi.fn(),
  completeOrder: vi.fn(),
  closeEnrollment: vi.fn(),
  closeOrder: vi.fn(),
  releaseCoupon: vi.fn(),
}))

vi.mock('@/lib/db/models/Enrollment', () => ({
  Enrollment: { find: fixtures.findEnrollments, findOneAndUpdate: fixtures.closeEnrollment },
}))
vi.mock('@/lib/db/models/Order', () => ({ Order: { find: fixtures.findOrders, updateOne: fixtures.closeOrder } }))
vi.mock('@/lib/db/models/Coupon', () => ({ Coupon: { updateOne: fixtures.releaseCoupon } }))
vi.mock('@/lib/db/models/SubscriptionPayment', () => ({
  SubscriptionPayment: { find: fixtures.findRenewals },
}))
vi.mock('@/lib/payments/completePaidEnrollment', () => ({ completePaidEnrollment: fixtures.completeEnrollment }))
vi.mock('@/lib/orders/completePaidOrder', () => ({ completePaidOrder: fixtures.completeOrder }))
vi.mock('@/lib/payments/completeSubscriptionPayment', () => ({
  completeSubscriptionPayment: fixtures.completeRenewal,
}))

function rows(list: object[]) {
  return { sort: () => ({ limit: async () => list }) }
}

beforeEach(() => vi.resetAllMocks())

it('re-checks pending monthly fee renewals with EPS', async () => {
  const paid = { _id: 'paid-renewal' }
  const abandoned = { _id: 'abandoned-renewal' }
  const broken = { _id: 'eps-error-renewal' }
  fixtures.findEnrollments.mockReturnValue(rows([]))
  fixtures.findOrders.mockReturnValue(rows([]))
  fixtures.findRenewals.mockReturnValue(rows([paid, abandoned, broken]))
  fixtures.completeRenewal
    .mockResolvedValueOnce('completed')
    .mockResolvedValueOnce('not_found')
    .mockRejectedValueOnce(new Error('EPS payment gateway did not respond in time.'))

  const summary = await reconcileEpsPayments()

  expect(fixtures.completeRenewal).toHaveBeenCalledTimes(3)
  expect(summary).toMatchObject({
    subscriptionsChecked: 3,
    subscriptionsCompleted: 1,
    subscriptionsFailed: 0,
    subscriptionsPending: 1,
  })
  expect(summary.errors).toEqual([
    'subscription payment eps-error-renewal: EPS payment gateway did not respond in time.',
  ])
})

it('closes checkouts still unpaid after a day and releases their coupon, but leaves recent ones open', async () => {
  const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000)
  const oldCheckout = { _id: 'old', paymentStatus: 'pending', createdAt: hoursAgo(30) }
  const recentCheckout = { _id: 'recent', paymentStatus: 'pending', createdAt: hoursAgo(2) }
  const oldOrder = { _id: 'old-order', paymentStatus: 'pending', createdAt: hoursAgo(48) }
  fixtures.findEnrollments.mockReturnValue(rows([oldCheckout, recentCheckout]))
  fixtures.findOrders.mockReturnValue(rows([oldOrder]))
  fixtures.findRenewals.mockReturnValue(rows([]))
  fixtures.completeEnrollment.mockResolvedValue('not_found')
  fixtures.completeOrder.mockResolvedValue('pending')
  fixtures.closeEnrollment.mockResolvedValue({ _id: 'old', couponCode: 'SAVE20' })
  fixtures.closeOrder.mockResolvedValue({ modifiedCount: 1 })

  const summary = await reconcileEpsPayments()

  expect(fixtures.closeEnrollment).toHaveBeenCalledOnce()
  expect(fixtures.closeEnrollment).toHaveBeenCalledWith(
    { _id: 'old', paymentStatus: 'pending' },
    { $set: { paymentStatus: 'failed' } },
  )
  expect(fixtures.releaseCoupon).toHaveBeenCalledWith({ code: 'SAVE20' }, { $inc: { usedCount: -1 } })
  expect(fixtures.closeOrder).toHaveBeenCalledOnce()
  expect(summary).toMatchObject({ abandonedClosed: 2, enrollmentsPending: 1 })
})

it('never closes a checkout that EPS reports as paid', async () => {
  const old = { _id: 'old-paid', paymentStatus: 'pending', createdAt: new Date('2020-01-01') }
  fixtures.findEnrollments.mockReturnValue(rows([old]))
  fixtures.findOrders.mockReturnValue(rows([]))
  fixtures.findRenewals.mockReturnValue(rows([]))
  fixtures.completeEnrollment.mockResolvedValue('completed')

  const summary = await reconcileEpsPayments()

  expect(fixtures.closeEnrollment).not.toHaveBeenCalled()
  expect(summary).toMatchObject({ enrollmentsCompleted: 1, abandonedClosed: 0 })
})
