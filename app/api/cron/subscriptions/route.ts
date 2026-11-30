import { formatBdDate } from '@/lib/bdTime';
import { Course } from '@/lib/db/models/Course';
import { Enrollment } from '@/lib/db/models/Enrollment';
import { SmsReminderSettings } from '@/lib/db/models/SmsReminderSettings';
import { Student } from '@/lib/db/models/Student';
import { SubscriptionSmsLog } from '@/lib/db/models/SubscriptionSmsLog';
import { User } from '@/lib/db/models/User';
import { connectToDatabase } from '@/lib/db/mongodb';
import { healEnrollmentPendingRenewals } from '@/lib/payments/healPendingSubscriptionPayments';
import { sendSms } from '@/lib/sms';
import {
  addDays,
  bdStartOfToday,
  buildFeeReminderSms,
  daysBetweenBd,
  getSubscriptionAccessSnapshot,
  enrollmentPlanFee,
} from '@/lib/subscriptions/billing';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;
  const authHeader = request.headers.get('authorization');
  return (
    authHeader === `Bearer ${cronSecret}` ||
    request.headers.get('x-cron-secret') === cronSecret
  );
}

/**
 * True when an unconfirmed renewal for this enrollment turned out to be paid
 * at EPS (its paidUntil has now moved forward). Any error counts as "not
 * paid", so an EPS outage never stops blocking or reminders.
 */
async function renewalJustConfirmed(enrollmentId: unknown): Promise<boolean> {
  try {
    return (await healEnrollmentPendingRenewals(String(enrollmentId))) > 0;
  } catch (err) {
    console.error('Subscription cron: renewal re-check failed for', String(enrollmentId), err);
    return false;
  }
}

/**
 * Daily job: send monthly-fee SMS reminders + auto-block overdue enrollments.
 * Secure with Authorization: Bearer $CRON_SECRET
 */
async function run(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  await connectToDatabase();

  const now = new Date();
  const todayStart = bdStartOfToday(now);

  // ── Auto-block ──────────────────────────────────────────────
  const enrollmentFields =
    '_id course paidUntil accessStatus billingType paymentStatus paymentPlanSnapshot';
  const recurringEnrollments = await Enrollment.find({
    paymentStatus: 'completed',
    billingType: { $in: ['monthly', 'two_month', 'quarterly'] },
    paidUntil: { $exists: true },
    accessStatus: { $ne: 'blocked' },
  })
    .select(enrollmentFields)
    .lean();

  let blocked = 0;
  const courseCache = new Map<string, any>();

  for (const e of recurringEnrollments as any[]) {
    const courseId = e.course?.toString?.() || String(e.course);
    let course = courseCache.get(courseId);
    if (!course) {
      course = await Course.findById(courseId)
        .select(
          'billingType paymentPlans noticeStartOffsetDays noticeEndOffsetDays blockOffsetDays title monthlyFee twoMonthFee quarterlyFee',
        )
        .lean();
      if (course) courseCache.set(courseId, course);
    }
    if (!course) continue;

    let snapshot = getSubscriptionAccessSnapshot(e, course, now);
    // A renewal paid at EPS whose redirect was lost hasn't extended paidUntil
    // yet. Confirm it first, then re-check with the updated dates.
    if (snapshot.isBlocked && (await renewalJustConfirmed(e._id))) {
      const fresh = await Enrollment.findById(e._id).select(enrollmentFields).lean();
      if (fresh) snapshot = getSubscriptionAccessSnapshot(fresh, course, now);
    }
    if (snapshot.isBlocked) {
      await Enrollment.updateOne(
        { _id: e._id },
        { $set: { accessStatus: 'blocked' } },
      );
      blocked += 1;
    }
  }

  // ── SMS reminders (prefer per-course settings; fall back to global) ──
  let settings = await SmsReminderSettings.findOne().lean();
  if (!settings) {
    const created = await SmsReminderSettings.create({});
    settings = created.toObject() as any;
  }

  let smsSent = 0;
  let smsSkipped = 0;

  {
    const candidates = await Enrollment.find({
      paymentStatus: 'completed',
      billingType: { $in: ['monthly', 'two_month', 'quarterly'] },
      paidUntil: { $exists: true },
      accessStatus: { $ne: 'blocked' },
    })
      .populate({
        path: 'course',
        select:
          'title monthlyFee twoMonthFee quarterlyFee billingType paymentPlans smsReminderEnabled smsOffsetDaysBeforeEnd smsMaxMessagesPerPeriod',
      })
      .lean();

    for (const e of candidates as any[]) {
      const course = e.course;
      if (!course || !e.paidUntil) continue;

      const courseSmsEnabled =
        course.smsReminderEnabled !== undefined
          ? !!course.smsReminderEnabled
          : !!settings?.enabled;
      if (!courseSmsEnabled) {
        smsSkipped += 1;
        continue;
      }

      const rawOffsets = (
        Array.isArray(course.smsOffsetDaysBeforeEnd) &&
        course.smsOffsetDaysBeforeEnd.length > 0
          ? course.smsOffsetDaysBeforeEnd
          : settings?.offsetDaysBeforeEnd || [5, 3, 1]
      )
        .map((n: number) => Math.max(0, Number(n)))
        .filter((n: number) => Number.isFinite(n));
      const offsets = [...new Set<number>(rawOffsets)].sort((a, b) => b - a);

      const maxPerPeriod = Math.max(
        0,
        Number(
          course.smsMaxMessagesPerPeriod ??
            settings?.maxMessagesPerPeriod ??
            3,
        ),
      );

      const paidUntil = new Date(e.paidUntil);
      const daysUntil = daysBetweenBd(todayStart, paidUntil);

      // Match exact offset day (e.g. 5 days before end).
      if (!offsets.includes(daysUntil)) continue;

      const alreadyForPeriod = await SubscriptionSmsLog.countDocuments({
        enrollment: e._id,
        periodEnd: paidUntil,
      });
      if (alreadyForPeriod >= maxPerPeriod) {
        smsSkipped += 1;
        continue;
      }

      const alreadyThisOffset = await SubscriptionSmsLog.findOne({
        enrollment: e._id,
        periodEnd: paidUntil,
        offsetDays: daysUntil,
      }).lean();
      if (alreadyThisOffset) {
        smsSkipped += 1;
        continue;
      }

      // Don't remind a student who already paid but whose renewal wasn't
      // confirmed yet (paidUntil moves forward when it is).
      if (await renewalJustConfirmed(e._id)) {
        smsSkipped += 1;
        continue;
      }

      const student: any =
        (await Student.findById(e.student).select('name phone').lean()) ||
        (await User.findById(e.student).select('name phone').lean());
      const phone = student?.phone;
      if (!phone) {
        smsSkipped += 1;
        continue;
      }

      const amount =
        enrollmentPlanFee(course, e);

      const message = buildFeeReminderSms({
        studentName: student?.name || 'Student',
        courseTitle: course.title || 'your course',
        paidUntilLabel: formatBdDate(paidUntil),
        amount,
        periodLabel:
          e.billingType === 'quarterly' ? 'three-month fee' : e.billingType === 'two_month' ? 'two-month fee' : 'monthly fee',
      });

      const ok = await sendSms(phone, message);
      if (!ok) {
        smsSkipped += 1;
        continue;
      }

      try {
        await SubscriptionSmsLog.create({
          enrollment: e._id,
          periodEnd: paidUntil,
          offsetDays: daysUntil,
          phone,
          sentAt: new Date(),
        });
        smsSent += 1;
      } catch {
        // Unique index race — treat as already sent
        smsSkipped += 1;
      }
    }
  }

  return NextResponse.json({
    success: true,
    message: 'Subscription cron finished.',
    summary: {
      blocked,
      smsSent,
      smsSkipped,
      ranAt: now.toISOString(),
      // keep unused import referenced for clarity in future extensions
      nextWindowHint: addDays(todayStart, 1).toISOString(),
    },
  });
}

export async function GET(request: Request) {
  try {
    return await run(request);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Cron failed.';
    console.error('Subscription cron error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    return await run(request);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Cron failed.';
    console.error('Subscription cron error:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
