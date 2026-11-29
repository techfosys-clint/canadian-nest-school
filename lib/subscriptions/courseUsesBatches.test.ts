import { describe, expect, it } from 'vitest'
import { courseUsesBatches } from './billing'

describe('courseUsesBatches', () => {
  it('one-time courses never use batches', () => {
    expect(courseUsesBatches({ billingType: 'one_time' })).toBe(false)
    expect(courseUsesBatches({ billingType: 'one_time', paymentPlans: [{ type: 'one_time', price: 4500 }] })).toBe(false)
    expect(courseUsesBatches({})).toBe(false)
  })

  it('monthly, 2-month and 3-month courses use batches', () => {
    expect(courseUsesBatches({ billingType: 'monthly' })).toBe(true)
    expect(courseUsesBatches({ paymentPlans: [{ type: 'quarterly', price: 4000 }] })).toBe(true)
    expect(courseUsesBatches({ paymentPlans: [{ type: 'one_time', price: 9000 }, { type: 'monthly', price: 1500 }] })).toBe(true)
  })
})
