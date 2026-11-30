import { SubscriptionPayment } from '@/lib/db/models/SubscriptionPayment'
import { completeSubscriptionPayment } from '@/lib/payments/completeSubscriptionPayment'

/** How far back an unconfirmed renewal is still re-checked with EPS. */
const RENEWAL_RECHECK_DAYS = 7

function openRenewalsSince() {
  return new Date(Date.now() - RENEWAL_RECHECK_DAYS * 24 * 60 * 60 * 1000)
}

/**
 * Re-check a student's pending/recently-failed subscription EPS payments.
 */
export async function healStudentPendingSubscriptionPayments(
  studentId: string,
): Promise<number> {
  const pending = await SubscriptionPayment.find({
    student: studentId,
    paymentStatus: { $in: ['pending', 'failed'] },
    merchantTransactionId: { $exists: true, $ne: null },
    createdAt: { $gte: openRenewalsSince() },
  }).limit(20)

  let healed = 0
  for (const payment of pending) {
    try {
      const result = await completeSubscriptionPayment(payment)
      if (result === 'completed' || result === 'already_completed') {
        healed += 1
      }
    } catch (err) {
      console.error(
        'healStudentPendingSubscriptionPayments failed for',
        payment._id?.toString?.(),
        err,
      )
    }
  }
  return healed
}

/**
 * Re-check one enrollment's unconfirmed renewal payments with EPS and apply
 * any that were actually paid. Used by the daily fee job right before it
 * blocks a student or sends a fee reminder, so a renewal whose browser
 * redirect was lost isn't treated as unpaid.
 *
 * Returns how many renewals were newly completed. EPS errors are logged and
 * skipped, so an EPS outage never stops fees from being enforced.
 */
export async function healEnrollmentPendingRenewals(
  enrollmentId: string,
): Promise<number> {
  const open = await SubscriptionPayment.find({
    enrollment: enrollmentId,
    paymentStatus: { $in: ['pending', 'failed'] },
    merchantTransactionId: { $exists: true, $nin: [null, ''] },
    createdAt: { $gte: openRenewalsSince() },
  })
    .sort({ createdAt: -1 })
    .limit(5)

  let completed = 0
  for (const payment of open) {
    try {
      if ((await completeSubscriptionPayment(payment)) === 'completed') {
        completed += 1
      }
    } catch (err) {
      console.error(
        'healEnrollmentPendingRenewals failed for',
        payment._id?.toString?.(),
        err,
      )
    }
  }
  return completed
}
