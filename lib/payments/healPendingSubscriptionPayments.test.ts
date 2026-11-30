import { beforeEach, expect, it, vi } from 'vitest'
import { healEnrollmentPendingRenewals } from './healPendingSubscriptionPayments'

const fixtures = vi.hoisted(() => ({
  findRenewals: vi.fn(),
  completeRenewal: vi.fn(),
}))

vi.mock('@/lib/db/models/SubscriptionPayment', () => ({
  SubscriptionPayment: { find: fixtures.findRenewals },
}))
vi.mock('@/lib/payments/completeSubscriptionPayment', () => ({
  completeSubscriptionPayment: fixtures.completeRenewal,
}))

beforeEach(() => vi.resetAllMocks())

it('completes paid renewals for one enrollment and survives an EPS error on another', async () => {
  const query = { sort: () => ({ limit: async () => [{ _id: 'a' }, { _id: 'b' }, { _id: 'c' }] }) }
  fixtures.findRenewals.mockReturnValue(query)
  fixtures.completeRenewal
    .mockRejectedValueOnce(new Error('EPS down'))
    .mockResolvedValueOnce('completed')
    .mockResolvedValueOnce('not_found')

  expect(await healEnrollmentPendingRenewals('enrollment-id')).toBe(1)
  expect(fixtures.findRenewals.mock.calls[0][0]).toMatchObject({ enrollment: 'enrollment-id' })
  expect(fixtures.completeRenewal).toHaveBeenCalledTimes(3)
})

it('does nothing when the enrollment has no pending renewal', async () => {
  fixtures.findRenewals.mockReturnValue({ sort: () => ({ limit: async () => [] }) })

  expect(await healEnrollmentPendingRenewals('enrollment-id')).toBe(0)
  expect(fixtures.completeRenewal).not.toHaveBeenCalled()
})
