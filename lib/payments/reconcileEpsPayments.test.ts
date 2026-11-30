import { beforeEach, expect, it, vi } from 'vitest'
import { reconcileEpsPayments } from './reconcileEpsPayments'

const fixtures = vi.hoisted(() => ({
  findEnrollments: vi.fn(),
  findOrders: vi.fn(),
  findRenewals: vi.fn(),
  completeRenewal: vi.fn(),
}))

vi.mock('@/lib/db/models/Enrollment', () => ({ Enrollment: { find: fixtures.findEnrollments } }))
vi.mock('@/lib/db/models/Order', () => ({ Order: { find: fixtures.findOrders } }))
vi.mock('@/lib/db/models/SubscriptionPayment', () => ({
  SubscriptionPayment: { find: fixtures.findRenewals },
}))
vi.mock('@/lib/payments/completePaidEnrollment', () => ({ completePaidEnrollment: vi.fn() }))
vi.mock('@/lib/orders/completePaidOrder', () => ({ completePaidOrder: vi.fn() }))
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
