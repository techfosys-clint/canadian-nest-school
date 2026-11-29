import type { ICourse } from '@/lib/db/models/Course'
import type { IEnrollment } from '@/lib/db/models/Enrollment'
import { nextBatchPaymentDue, type PaymentPlan } from './plans'
import { BD_TIME_ZONE } from '@/lib/bdTime'

export const BILLING_PERIOD_DAYS = 30

export type RecurringBillingType = 'monthly' | 'two_month' | 'quarterly'

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime())
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

/** Start of "today" in Asia/Dhaka as a Date (UTC instant). */
export function bdStartOfToday(now: Date = new Date()): Date {
  const ymd = now.toLocaleDateString('en-CA', { timeZone: BD_TIME_ZONE })
  return new Date(`${ymd}T00:00:00+06:00`)
}

export function daysBetweenBd(from: Date, to: Date): number {
  const a = bdStartOfToday(from).getTime()
  const b = bdStartOfToday(to).getTime()
  return Math.round((b - a) / (24 * 60 * 60 * 1000))
}

export function isMonthlyCourse(
  course: Pick<ICourse, 'billingType'> | null | undefined,
): boolean {
  return course?.billingType === 'monthly'
}

export function isQuarterlyCourse(
  course: Pick<ICourse, 'billingType'> | null | undefined,
): boolean {
  return course?.billingType === 'quarterly'
}

/** Monthly or quarterly courses use subscription access + batches. */
export function isRecurringCourse(
  course: Pick<ICourse, 'billingType' | 'paymentPlans'> | null | undefined,
): boolean {
  return course?.paymentPlans?.length ? course.paymentPlans.some(plan => isRecurringBillingType(plan.type)) : isRecurringBillingType(course?.billingType)
}

/**
 * Batches (intake groups with a join window) are only used by recurring
 * courses (monthly / 2-month / 3-month). One-time courses are bought any time
 * without a batch, even if old batches still exist for them.
 */
export function courseUsesBatches(
  course: Pick<ICourse, 'billingType' | 'paymentPlans'> | null | undefined,
): boolean {
  return isRecurringCourse(course)
}

export function isMonthlyEnrollment(
  enrollment: Pick<IEnrollment, 'billingType'> | null | undefined,
): boolean {
  return enrollment?.billingType === 'monthly'
}

export function isRecurringEnrollment(
  enrollment: Pick<IEnrollment, 'billingType'> | null | undefined,
): boolean {
  return isRecurringBillingType(enrollment?.billingType)
}

export function isRecurringBillingType(value: unknown): value is RecurringBillingType {
  return value === 'monthly' || value === 'two_month' || value === 'quarterly'
}

export function courseFee(
  course: Pick<ICourse, 'billingType' | 'price' | 'monthlyFee' | 'twoMonthFee' | 'quarterlyFee' | 'paymentPlans'>,
  type?: ICourse['billingType'],
): number {
  const plan = course.paymentPlans?.find(option => option.type === type)
  if (plan) return plan.price
  if (!type && course.paymentPlans?.length) return Math.min(...course.paymentPlans.map(option => option.price))
  const billingType = type ?? course.billingType
  if (billingType === 'monthly') return Number(course.monthlyFee || 0)
  if (billingType === 'two_month') return Number(course.twoMonthFee || 0)
  if (billingType === 'quarterly') return Number(course.quarterlyFee || 0)
  return Number(course.price || 0)
}

export function availablePaymentPlans(course: Parameters<typeof courseFee>[0]): PaymentPlan[] {
  return course.paymentPlans?.length ? course.paymentPlans : [{ type: course.billingType ?? 'one_time', price: courseFee(course) }]
}

export function enrollmentPlanFee(
  course: Parameters<typeof courseFee>[0],
  enrollment: Pick<IEnrollment, 'billingType' | 'paymentPlanSnapshot'>,
): number {
  return course.paymentPlans?.find(plan => plan.type === enrollment.billingType)?.price ??
    enrollment.paymentPlanSnapshot?.price ??
    courseFee(course, enrollment.billingType)
}

/** YYYY-MM-DD parts in Asia/Dhaka. */
function bdYmdParts(date: Date): { y: number; m: number; d: number } {
  const ymd = date.toLocaleDateString('en-CA', { timeZone: BD_TIME_ZONE })
  const [y, m, d] = ymd.split('-').map(Number)
  return { y, m, d }
}

function lastDayOfMonth(year: number, month1to12: number): number {
  // Day 0 of next month = last day of month1to12
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate()
}

/**
 * End of the calendar quarter containing `date` (Asia/Dhaka),
 * as 23:59:59.999 +06:00 on the last day of Mar/Jun/Sep/Dec.
 */
export function endOfCalendarQuarterContaining(date: Date): Date {
  const { y, m } = bdYmdParts(date)
  const qEndMonth = Math.ceil(m / 3) * 3 // 3, 6, 9, or 12
  const lastDay = lastDayOfMonth(y, qEndMonth)
  const endYmd = `${y}-${String(qEndMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return new Date(`${endYmd}T23:59:59.999+06:00`)
}

/** Next calendar-quarter end after the current paidUntil. */
export function nextCalendarQuarterEnd(afterPaidUntil: Date): Date {
  return endOfCalendarQuarterContaining(addDays(afterPaidUntil, 1))
}

/**
 * Next paidUntil after a successful renewal.
 * Monthly: previous period end + 30 days (+ extension).
 * Quarterly: next calendar quarter end (+ extension days after that).
 */
export function nextPaidUntil(
  previousPaidUntil: Date,
  extensionDays = 0,
  billingType: RecurringBillingType = 'monthly',
  calendarBillingAnchor?: Date,
): Date {
  const base = calendarBillingAnchor
    ? nextBatchPaymentDue(previousPaidUntil, billingType, calendarBillingAnchor)
    : billingType === 'quarterly'
      ? nextCalendarQuarterEnd(previousPaidUntil)
      : addDays(previousPaidUntil, billingType === 'two_month' ? 60 : BILLING_PERIOD_DAYS)
  return addDays(base, Math.max(0, extensionDays))
}

/** First monthly paidUntil: now + 30 days. */
export function initialPaidUntil(from: Date = new Date(), billingType: 'monthly' | 'two_month' = 'monthly'): Date {
  return addDays(from, billingType === 'two_month' ? 60 : BILLING_PERIOD_DAYS)
}

/**
 * First quarterly paidUntil: end of the calendar quarter the batch sits in
 * (uses batch endDate).
 */
export function initialQuarterlyPaidUntil(batchEndDate: Date): Date {
  return endOfCalendarQuarterContaining(batchEndDate)
}

export type SubscriptionAccessSnapshot = {
  isMonthly: boolean
  /** True for monthly or quarterly subscription enrollments. */
  isRecurring: boolean
  billingType: 'one_time' | 'monthly' | 'two_month' | 'quarterly' | null
  paidUntil: Date | null
  accessStatus: 'active' | 'blocked'
  /** True when live join / recordings must be denied. */
  isBlocked: boolean
  /** True when red dashboard notice should show. */
  showOverdueNotice: boolean
  daysPastDue: number
  daysUntilDue: number
  blockAt: Date | null
  noticeStartAt: Date | null
  noticeEndAt: Date | null
}

export function getSubscriptionAccessSnapshot(
  enrollment: Pick<
    IEnrollment,
    'billingType' | 'paidUntil' | 'accessStatus' | 'paymentStatus' | 'paymentPlanSnapshot'
  >,
  course: Pick<
    ICourse,
    | 'billingType'
    | 'paymentPlans'
    | 'noticeStartOffsetDays'
    | 'noticeEndOffsetDays'
    | 'blockOffsetDays'
  >,
  now: Date = new Date(),
): SubscriptionAccessSnapshot {
  const recurringType = enrollment.paymentStatus === 'completed'
    ? (enrollment.billingType === undefined ? course.billingType : enrollment.billingType) ?? null
    : null

  const isRecurring = isRecurringBillingType(recurringType)

  if (!isRecurring || !enrollment.paidUntil) {
    return {
      isMonthly: false,
      isRecurring: false,
      billingType: null,
      paidUntil: null,
      accessStatus: 'active',
      isBlocked: false,
      showOverdueNotice: false,
      daysPastDue: 0,
      daysUntilDue: 0,
      blockAt: null,
      noticeStartAt: null,
      noticeEndAt: null,
    }
  }

  const plan = course.paymentPlans?.find(option => option.type === recurringType) ?? enrollment.paymentPlanSnapshot
  const paidUntil = new Date(enrollment.paidUntil)
  const noticeStart = Math.max(0, plan?.noticeStartOffsetDays ?? course.noticeStartOffsetDays ?? 5)
  const noticeEnd = Math.max(0, plan?.noticeEndOffsetDays ?? course.noticeEndOffsetDays ?? 2)
  const blockOffset = Math.max(0, plan?.blockOffsetDays ?? course.blockOffsetDays ?? 2)

  const noticeStartAt = addDays(paidUntil, -noticeStart)
  const noticeEndAt = addDays(paidUntil, noticeEnd)
  const blockAt = addDays(paidUntil, blockOffset)

  const daysUntilDue = daysBetweenBd(now, paidUntil)
  const daysPastDue = Math.max(0, -daysUntilDue)

  const isBlocked =
    enrollment.accessStatus === 'blocked' || now.getTime() >= blockAt.getTime()

  const showOverdueNotice =
    !isBlocked &&
    now.getTime() >= noticeStartAt.getTime() &&
    now.getTime() < noticeEndAt.getTime()

  return {
    isMonthly: recurringType === 'monthly',
    isRecurring: true,
    billingType: recurringType,
    paidUntil,
    accessStatus: isBlocked ? 'blocked' : 'active',
    isBlocked,
    showOverdueNotice,
    daysPastDue,
    daysUntilDue,
    blockAt,
    noticeStartAt,
    noticeEndAt,
  }
}

export function computeRenewalAmount(
  course: Pick<
    ICourse,
    | 'billingType'
    | 'monthlyFee'
    | 'twoMonthFee'
    | 'quarterlyFee'
    | 'price'
    | 'paymentPlans'
    | 'lateFeeEnabled'
    | 'lateFeeAmount'
  >,
  enrollment: Pick<IEnrollment, 'paidUntil' | 'billingType' | 'paymentPlanSnapshot'>,
  options?: {
    overrideFee?: number | null
    now?: Date
  },
): { baseFee: number; lateFee: number; total: number } {
  const now = options?.now ?? new Date()
  const defaultFee = enrollmentPlanFee(course, enrollment)

  const baseFee =
    typeof options?.overrideFee === 'number' && options.overrideFee >= 0
      ? options.overrideFee
      : defaultFee

  let lateFee = 0
  if (
    options?.overrideFee == null &&
    course.lateFeeEnabled &&
    enrollment.paidUntil &&
    now.getTime() > new Date(enrollment.paidUntil).getTime()
  ) {
    lateFee = Math.max(0, Number(course.lateFeeAmount || 0))
  }

  const total = Math.round((baseFee + lateFee) * 100) / 100
  return { baseFee, lateFee, total }
}

export function buildFeeReminderSms(params: {
  studentName: string
  courseTitle: string
  paidUntilLabel: string
  amount: number
  periodLabel?: string
}): string {
  const period = params.periodLabel || 'fee'
  return (
    `[ Canadian Nest School ]\n\n` +
    `Dear ${params.studentName},\n` +
    `Please pay the ${period} for "${params.courseTitle}" ` +
    `(due ${params.paidUntilLabel}). Amount: BDT ${params.amount}.\n` +
    `Pay from your student portal to keep access.\n\n` +
    `Thank you.`
  )
}
