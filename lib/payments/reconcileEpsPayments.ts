import { Coupon } from '@/lib/db/models/Coupon'
import { Enrollment } from '@/lib/db/models/Enrollment'
import { Order } from '@/lib/db/models/Order'
import { SubscriptionPayment } from '@/lib/db/models/SubscriptionPayment'
import { completePaidEnrollment } from '@/lib/payments/completePaidEnrollment'
import { completePaidOrder } from '@/lib/orders/completePaidOrder'
import { completeSubscriptionPayment } from '@/lib/payments/completeSubscriptionPayment'

export type ReconcileSummary = {
  enrollmentsChecked: number
  enrollmentsCompleted: number
  enrollmentsFailed: number
  enrollmentsPending: number
  ordersChecked: number
  ordersCompleted: number
  ordersFailed: number
  ordersPending: number
  subscriptionsChecked: number
  subscriptionsCompleted: number
  subscriptionsFailed: number
  subscriptionsPending: number
  /** Unpaid checkouts older than ABANDONED_AFTER_HOURS closed as failed. */
  abandonedClosed: number
  errors: string[]
}

/**
 * A checkout still unpaid this long after it started is treated as abandoned
 * and closed as failed, so it stops being re-checked with EPS on every run and
 * every dashboard load, and its coupon slot is released. Closing is safe:
 * failed records are still re-checked for `recoverFailedWithinHours`, and a
 * later EPS "success" always completes them.
 */
export const ABANDONED_AFTER_HOURS = 24

type OpenResult = 'completed' | 'already_completed' | 'failed' | 'pending' | 'not_found'

function isAbandoned(result: OpenResult, record: { paymentStatus?: string; createdAt?: Date }) {
  if (result !== 'pending' && result !== 'not_found') return false
  if (record.paymentStatus !== 'pending' || !record.createdAt) return false
  return Date.now() - new Date(record.createdAt).getTime() > ABANDONED_AFTER_HOURS * 60 * 60 * 1000
}

/** Unconfirmed renewals older than this are no longer re-checked. */
const RENEWAL_RECHECK_DAYS = 7

/**
 * Re-check EPS for open payments so Success emails that never returned to
 * the site still get written into the database.
 *
 * Includes:
 * - pending enrollments/orders/fee renewals with a merchantTransactionId
 *   (renewals: only from the last RENEWAL_RECHECK_DAYS days)
 * - recently failed ones (recovery for the old "non-success = failed" bug)
 *
 * Checkouts still unpaid after ABANDONED_AFTER_HOURS are closed as failed.
 */
export async function reconcileEpsPayments(options?: {
  /** Also re-check records marked failed within this window (hours). Default 72. */
  recoverFailedWithinHours?: number
  /** Ignore brand-new checkouts still in the EPS UI (minutes). Default 2. */
  minAgeMinutes?: number
  /** Cap how many records we touch per run. Default 50. */
  limit?: number
}): Promise<ReconcileSummary> {
  const recoverFailedWithinHours = options?.recoverFailedWithinHours ?? 72
  const minAgeMinutes = options?.minAgeMinutes ?? 2
  const limit = options?.limit ?? 50

  const minCreatedAt = new Date(Date.now() - minAgeMinutes * 60 * 1000)
  const failedSince = new Date(
    Date.now() - recoverFailedWithinHours * 60 * 60 * 1000,
  )

  const summary: ReconcileSummary = {
    enrollmentsChecked: 0,
    enrollmentsCompleted: 0,
    enrollmentsFailed: 0,
    enrollmentsPending: 0,
    ordersChecked: 0,
    ordersCompleted: 0,
    ordersFailed: 0,
    ordersPending: 0,
    subscriptionsChecked: 0,
    subscriptionsCompleted: 0,
    subscriptionsFailed: 0,
    subscriptionsPending: 0,
    abandonedClosed: 0,
    errors: [],
  }

  const enrollmentQuery = {
    merchantTransactionId: { $exists: true, $nin: [null, ''] },
    createdAt: { $lt: minCreatedAt },
    $or: [
      { paymentStatus: 'pending' },
      { paymentStatus: 'failed', updatedAt: { $gte: failedSince } },
      { paymentStatus: 'failed', createdAt: { $gte: failedSince } },
    ],
  }

  const enrollments = await Enrollment.find(enrollmentQuery)
    .sort({ createdAt: -1 })
    .limit(limit)

  for (const enrollment of enrollments) {
    summary.enrollmentsChecked += 1
    try {
      const result = await completePaidEnrollment(enrollment)
      if (result === 'completed' || result === 'already_completed') {
        summary.enrollmentsCompleted += 1
      } else if (result === 'failed') {
        summary.enrollmentsFailed += 1
      } else if (isAbandoned(result, enrollment)) {
        const closed = await Enrollment.findOneAndUpdate(
          { _id: enrollment._id, paymentStatus: 'pending' },
          { $set: { paymentStatus: 'failed' } },
        )
        if (closed) {
          summary.abandonedClosed += 1
          if (closed.couponCode) {
            await Coupon.updateOne({ code: closed.couponCode }, { $inc: { usedCount: -1 } })
          }
        }
      } else {
        summary.enrollmentsPending += 1
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      summary.errors.push(`enrollment ${enrollment._id}: ${message}`)
    }
  }

  const orderQuery = {
    merchantTransactionId: { $exists: true, $nin: [null, ''] },
    createdAt: { $lt: minCreatedAt },
    $or: [
      { paymentStatus: 'pending' },
      { paymentStatus: 'failed', updatedAt: { $gte: failedSince } },
      { paymentStatus: 'failed', createdAt: { $gte: failedSince } },
    ],
  }

  const orders = await Order.find(orderQuery).sort({ createdAt: -1 }).limit(limit)

  for (const order of orders) {
    summary.ordersChecked += 1
    try {
      const result = await completePaidOrder(order)
      if (result === 'completed' || result === 'already_completed') {
        summary.ordersCompleted += 1
      } else if (result === 'failed') {
        summary.ordersFailed += 1
      } else if (isAbandoned(result, order)) {
        const closed = await Order.updateOne(
          { _id: order._id, paymentStatus: 'pending' },
          { $set: { paymentStatus: 'failed' } },
        )
        if (closed.modifiedCount > 0) summary.abandonedClosed += 1
      } else {
        summary.ordersPending += 1
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      summary.errors.push(`order ${order._id}: ${message}`)
    }
  }

  // Monthly / 2-month / quarterly fee renewals.
  const renewalsSince = new Date(
    Date.now() - RENEWAL_RECHECK_DAYS * 24 * 60 * 60 * 1000,
  )
  const renewalQuery = {
    merchantTransactionId: { $exists: true, $nin: [null, ''] },
    createdAt: { $lt: minCreatedAt, $gte: renewalsSince },
    $or: [
      { paymentStatus: 'pending' },
      { paymentStatus: 'failed', updatedAt: { $gte: failedSince } },
      { paymentStatus: 'failed', createdAt: { $gte: failedSince } },
    ],
  }

  const renewals = await SubscriptionPayment.find(renewalQuery)
    .sort({ createdAt: -1 })
    .limit(limit)

  for (const renewal of renewals) {
    summary.subscriptionsChecked += 1
    try {
      const result = await completeSubscriptionPayment(renewal)
      if (result === 'completed' || result === 'already_completed') {
        summary.subscriptionsCompleted += 1
      } else if (result === 'failed') {
        summary.subscriptionsFailed += 1
      } else if (isAbandoned(result, renewal)) {
        // Renewal coupons are only counted on completion, so nothing to release.
        const closed = await SubscriptionPayment.updateOne(
          { _id: renewal._id, paymentStatus: 'pending' },
          { $set: { paymentStatus: 'failed' } },
        )
        if (closed.modifiedCount > 0) summary.abandonedClosed += 1
      } else {
        summary.subscriptionsPending += 1
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      summary.errors.push(`subscription payment ${renewal._id}: ${message}`)
    }
  }

  return summary
}
