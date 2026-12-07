import {
  batchPaymentSchedule,
  firstBatchPaymentDue,
  type PaymentPlan,
} from './plans'

export type BatchDates = { startDate: string | Date; endDate: string | Date }

export type PlanQuote = {
  /** Every expected payment, today's first. One entry for one-time plans. */
  payments: Date[]
  /** What the whole batch costs on this plan. */
  total: number
  /** The months today's payment covers. */
  coversFrom: Date
  coversTo: Date
}

/**
 * What a payment plan means for one batch: how many payments, when they
 * fall, the total, and the period today's payment covers. Mirrors the
 * billing rules in plans.ts, so the numbers match what checkout charges.
 */
export function quotePlan(plan: PaymentPlan, batch: BatchDates, now = new Date()): PlanQuote {
  const start = new Date(batch.startDate)
  const end = new Date(batch.endDate)
  const coversFrom = start > now ? start : now

  if (plan.type === 'one_time') {
    return { payments: [now], total: plan.price, coversFrom, coversTo: end }
  }

  const payments = batchPaymentSchedule(start, end, plan.type, now)
  const nextDue = firstBatchPaymentDue(start, plan.type, now)
  return {
    payments,
    total: plan.price * payments.length,
    coversFrom,
    coversTo: nextDue < end ? nextDue : end,
  }
}
