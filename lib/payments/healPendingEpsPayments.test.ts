import { beforeEach, describe, expect, it, vi } from 'vitest'
import { healPaymentByMerchantTransactionId } from './healPendingEpsPayments'

const fixtures = vi.hoisted(() => ({
  findEnrollment: vi.fn(),
  findOrder: vi.fn(),
  findRenewal: vi.fn(),
  completeRenewal: vi.fn(),
}))

vi.mock('@/lib/db/models/Enrollment', () => ({ Enrollment: { findOne: fixtures.findEnrollment } }))
vi.mock('@/lib/db/models/Order', () => ({ Order: { findOne: fixtures.findOrder } }))
vi.mock('@/lib/db/models/SubscriptionPayment', () => ({
  SubscriptionPayment: { findOne: fixtures.findRenewal },
}))
vi.mock('@/lib/payments/completePaidEnrollment', () => ({ completePaidEnrollment: vi.fn() }))
vi.mock('@/lib/orders/completePaidOrder', () => ({ completePaidOrder: vi.fn() }))
vi.mock('@/lib/payments/completeSubscriptionPayment', () => ({
  completeSubscriptionPayment: fixtures.completeRenewal,
}))

beforeEach(() => vi.resetAllMocks())

describe('healPaymentByMerchantTransactionId (used by the EPS IPN)', () => {
  it('completes a monthly fee renewal, not only enrollments and orders', async () => {
    const renewal = { _id: { toString: () => 'renewal-id' }, merchantTransactionId: 'SUBABC123' }
    fixtures.findEnrollment.mockResolvedValue(null)
    fixtures.findOrder.mockResolvedValue(null)
    fixtures.findRenewal.mockResolvedValue(renewal)
    fixtures.completeRenewal.mockResolvedValue('completed')

    const result = await healPaymentByMerchantTransactionId('SUBABC123')

    expect(fixtures.findRenewal).toHaveBeenCalledWith({ merchantTransactionId: 'SUBABC123' })
    expect(fixtures.completeRenewal).toHaveBeenCalledWith(renewal)
    expect(result).toEqual({ type: 'subscription', result: 'completed', id: 'renewal-id' })
  })

  it('still reports none when no record has that transaction id', async () => {
    fixtures.findEnrollment.mockResolvedValue(null)
    fixtures.findOrder.mockResolvedValue(null)
    fixtures.findRenewal.mockResolvedValue(null)

    expect(await healPaymentByMerchantTransactionId('SUBUNKNOWN')).toEqual({ type: 'none' })
    expect(fixtures.completeRenewal).not.toHaveBeenCalled()
  })
})

describe('healStudentPendingEnrollments (runs on each dashboard load)', () => {
  it('only re-checks checkouts from the last 3 days, so old abandoned ones never slow the dashboard', async () => {
    const { healStudentPendingEnrollments } = await import('./healPendingEpsPayments')
    const { Enrollment } = await import('@/lib/db/models/Enrollment')
    const find = vi.fn(() => ({ sort: () => ({ limit: async () => [] }) }))
    ;(Enrollment as any).find = find

    await healStudentPendingEnrollments('student-id')

    const query = (find.mock.calls[0] as any)[0]
    expect(query.student).toBe('student-id')
    expect(query.paymentStatus).toEqual({ $in: ['pending', 'failed'] })
    const ageHours = (Date.now() - query.createdAt.$gte.getTime()) / 3_600_000
    expect(ageHours).toBeCloseTo(72, 0)
    expect(query.$or).toBeUndefined()
  })
})
