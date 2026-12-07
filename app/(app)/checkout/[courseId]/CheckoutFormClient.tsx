'use client';
import MobileAuthFlow, {
  type MobileAuthUser,
} from '@/components/MobileAuthFlow';
import { generateEventId, pushToDataLayer } from '@/lib/gtm';
import { parseJsonResponse } from '@/lib/safeJson';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import {
  FiAlertCircle,
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiCreditCard,
  FiFileText,
  FiGift,
  FiHome,
  FiInfo,
  FiPhone,
  FiPlayCircle,
  FiRepeat,
  FiTag,
  FiX,
  FiZap,
} from 'react-icons/fi';
import { FaCalendar, FaGraduationCap, FaRegCalendarAlt } from 'react-icons/fa';
import { MdSignalCellularAlt } from 'react-icons/md';
import { paymentPlanLabels, paymentPlanLabelsBn, type PaymentPlan } from '@/lib/subscriptions/plans';
import { quotePlan } from '@/lib/subscriptions/planQuote';
import Swal from 'sweetalert2';

interface CourseData {
  id: string;
  title: string;
  summary: string;
  plans: PaymentPlan[];
  requiresBatch?: boolean;
  imageUrl: string;
  instructorName: string;
  categoryName: string;
  slug: string;
  classCount: number;
  levelLabel: string;
}

interface OpenBatchInfo {
  id: string;
  name: string;
  startDate: string;
  firstClassAt?: string;
  classSchedule?: string;
  orientationDate?: string;
  endDate: string;
  joinClosesAt: string;
  seatsLeft: number | null;
}

interface UserSession {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: string;
}

export default function CheckoutFormClient({ course, initialSelection }: { course: CourseData; initialSelection: { plan?: string; batch?: string; lang?: string } }) {
  const router = useRouter();
  const bn = initialSelection.lang !== 'en';
  const label = (en: string, bangla: string) => bn ? bangla : en;
  const language = bn ? 'bn-BD' : 'en-BD';
  const money = (amount: number) => `${amount.toLocaleString(language)}/-`;
  const date = (value: string | Date, time = false) => new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Dhaka', dateStyle: 'medium', ...(time ? { timeStyle: 'short' } : {}),
  }).format(new Date(value));
  const count = (value: number) => value.toLocaleString(language);
  const planName = (type: PaymentPlan['type']) => bn ? paymentPlanLabelsBn[type] : paymentPlanLabels[type];
  const [termsAccepted, setTermsAccepted] = useState(false);
  // Everyone reviews the order first; signing in happens when they press
  // "Next step", in a dialog, so the chosen batch and plan stay on screen.
  const authDialog = useRef<HTMLDialogElement>(null);
  const scheduleDialog = useRef<HTMLDialogElement>(null);
  const [scheduleTicked, setScheduleTicked] = useState(false);
  const [showBatchList, setShowBatchList] = useState(!initialSelection.batch);
  const [showPlanList, setShowPlanList] = useState(!initialSelection.plan);
  const [couponOpen, setCouponOpen] = useState(false);
  const [selection, setSelection] = useState(initialSelection);
  const plan = course.plans.find(option => option.type === selection.plan) ??
    (course.plans.length === 1 ? course.plans[0] : undefined);
  const price = plan?.price ?? 0;
  const billingType = plan?.type;
  const isFree = course.plans.length === 1 && course.plans[0].price === 0;

  // Auth states
  const [user, setUser] = useState<UserSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  // Students who already own the course are sent to it instead of buying
  // again (logged in on arrival, signed in here, or via an old link).
  const [enrollmentState, setEnrollmentState] = useState<'unknown' | 'checking' | 'enrolled' | 'not_enrolled'>('unknown');
  useEffect(() => {
    if (!user) {
      setEnrollmentState('unknown');
      return;
    }
    let cancelled = false;
    setEnrollmentState('checking');
    fetch(`/api/enrollments/status?courseId=${encodeURIComponent(course.id)}`, { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!cancelled) setEnrollmentState(data?.enrolled ? 'enrolled' : 'not_enrolled');
      })
      // If the check fails, show the normal checkout; the server still
      // refuses a second enrollment.
      .catch(() => { if (!cancelled) setEnrollmentState('not_enrolled'); });
    return () => { cancelled = true; };
  }, [user, course.id]);

  // Soft-handle legacy EPS fail redirects (?enrollment=failed) — send people
  // to the dashboard confirming flow instead of a hard "purchase failed" feel.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('enrollment') !== 'failed') return;

    const enrollmentId = params.get('enrollmentId');
    Swal.fire({
      icon: 'info',
      title: 'Checking your payment',
      html: 'If you completed payment at the gateway, we are confirming it now. You will be taken to your dashboard.',
      confirmButtonColor: '#E61C24',
      timer: 2500,
      showConfirmButton: true,
    }).then(() => {
      const q = enrollmentId
        ? `?enrollment=confirming&enrollmentId=${encodeURIComponent(enrollmentId)}`
        : '?enrollment=confirming';
      router.replace(`/dashboard${q}`);
    });
  }, [router]);

  // Checkout states
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: string;
    discountValue: number;
  } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [purchaseLoading, setPurchaseLoading] = useState(false);

  // Pop-up free inline alert states
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState<string | null>(null);

  /** Every batch whose join window is currently open. */
  const [openBatches, setOpenBatches] = useState<OpenBatchInfo[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState(selection.batch ?? '');
  const [batchesLoading, setBatchesLoading] = useState(!!course.requiresBatch);

  const selectedBatch =
    openBatches.find((b) => b.id === selectedBatchId) || null;

  useEffect(() => {
    if (!course.requiresBatch) {
      setBatchesLoading(false);
      return;
    }
    let cancelled = false;
    setBatchesLoading(true);
    fetch(`/api/courses/${course.id}/open-batches`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list: OpenBatchInfo[] = data.batches || [];
        setOpenBatches(list);
        setSelectedBatchId((current) =>
          list.some((b) => b.id === current) ? current : list.length === 1 ? list[0].id : '',
        );
      })
      .catch(() => {
        if (!cancelled) {
          setOpenBatches([]);
          setSelectedBatchId('');
        }
      })
      .finally(() => {
        if (!cancelled) setBatchesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [course.id, course.requiresBatch]);

  // Check login session on mount. Runs once per visit: it used to re-run
  // whenever `user` changed, and since it sets `user` itself it looped,
  // calling /api/auth/me and firing begin_checkout/user_data_ready over and
  // over for every logged-in visitor.
  const sessionChecked = useRef(false);
  useEffect(() => {
    if (sessionChecked.current) return;
    sessionChecked.current = true;
    // Fire begin_checkout GTM event
    pushToDataLayer({
      event: 'begin_checkout',
      event_id: generateEventId(),
      ecommerce: {
        currency: 'BDT',
        value: price,
        coupon: '',
        items: [
          {
            item_id: course.id,
            item_name: course.title,
            item_category: course.categoryName,
            price: price,
            quantity: 1,
          },
        ],
      },
      user_data: user
        ? {
            user_id: user.id,
            email: user.email,
            phone_number: user.phone || '',
            first_name: user.name ? user.name.split(' ')[0] : '',
            last_name:
              user.name && user.name.includes(' ')
                ? user.name.split(' ').slice(1).join(' ')
                : '',
            city: '',
            country: 'BD',
          }
        : undefined,
    });

    async function getSession() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (res.ok && data.authenticated) {
          setUser(data.user);

          pushToDataLayer({
            event: 'user_data_ready',
            event_id: generateEventId(),
            user_data: {
              user_id: data.user.id,
              email: data.user.email,
              phone_number: data.user.phone || '',
              first_name: data.user.name ? data.user.name.split(' ')[0] : '',
              last_name:
                data.user.name && data.user.name.includes(' ')
                  ? data.user.name.split(' ').slice(1).join(' ')
                  : '',
              city: '',
              country: 'BD',
            },
          });
        }
      } catch (err) {
        console.error('Session verify failed:', err);
      } finally {
        setLoadingSession(false);
      }
    }
    getSession();
  }, [course.categoryName, course.id, price, course.title, user]);

  // Signing in is a step of checkout, not a stop: carry straight on to
  // payment so the student doesn't have to press the button again.
  const handleAuthSuccess = (authUser: MobileAuthUser) => {
    setUser(authUser);
    authDialog.current?.close();
    void handleCompletePurchase(undefined, { user: authUser });
  };

  const openSchedule = () => {
    setScheduleTicked(termsAccepted);
    scheduleDialog.current?.showModal();
  };

  // Handle Coupon code verification
  const handleApplyCoupon = async () => {
    setCouponError('');
    setCouponSuccess('');
    if (!couponCode.trim()) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    setCouponLoading(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode, courseId: course.id }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setAppliedCoupon(data.coupon);
        setCouponCode(data.coupon.code);
        setCouponSuccess(label(`Coupon "${data.coupon.code}" applied.`, `"${data.coupon.code}" কুপন প্রয়োগ হয়েছে।`));
      } else {
        throw new Error(data.error || 'Invalid coupon.');
      }
    } catch (err: any) {
      setCouponError(err.message);
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
    setCouponSuccess('');
  };

  // Recalculate prices
  const basePrice = price;
  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.discountType === 'percentage') {
      discountAmount = (basePrice * appliedCoupon.discountValue) / 100;
    } else {
      discountAmount = appliedCoupon.discountValue;
    }
  }
  // Never show a discount larger than the course price
  discountAmount = Math.min(discountAmount, basePrice);
  const finalPrice = Math.max(0, basePrice - discountAmount);


  // Complete course purchase / checkout
  // `next` carries values set in the same click (terms just accepted, user
  // just signed in) because React state has not updated yet.
  const handleCompletePurchase = async (
    e?: React.FormEvent,
    next: { termsAccepted?: boolean; user?: UserSession } = {},
  ) => {
    e?.preventDefault();
    const termsOk = next.termsAccepted ?? termsAccepted;
    const buyer = next.user ?? user;
    setCheckoutError(null);
    setCheckoutSuccess(null);

    if (course.requiresBatch && !selectedBatch) {
      setShowBatchList(true);
      setCheckoutError(
        openBatches.length > 1
          ? label('Choose the batch you want to join.', 'যে ব্যাচে ভর্তি হতে চান সেটি নির্বাচন করুন।')
          : label('Enrollment is closed. No batch is open for joining right now.', 'এই মুহূর্তে কোনো ব্যাচে ভর্তি খোলা নেই।'),
      );
      return;
    }

    if (!plan) {
      setShowPlanList(true);
      setCheckoutError(label('Choose a payment option.', 'একটি পেমেন্ট বিকল্প বেছে নিন।'));
      return;
    }
    if (billingType !== 'one_time' && !termsOk) {
      openSchedule();
      return;
    }
    if (!buyer) {
      authDialog.current?.showModal();
      return;
    }
    setPurchaseLoading(true);
    try {
      const response = await fetch('/api/enrollments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: course.id,
          batchId: selectedBatch?.id,
          paymentPlan: plan.type,
          acceptPaymentTerms: termsOk,
          couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        }),
      });
      const data = await parseJsonResponse(response);

      if (response.ok && data.success && data.alreadyEnrolled) {
        // Not a purchase: no payment and no purchase event.
        setEnrollmentState('enrolled');
        return;
      }

      if (response.ok && data.success && data.redirectUrl) {
        // Paid course — hand off to the EPS payment gateway. The purchase
        // event fires from the dashboard once the callback confirms payment.
        window.location.assign(data.redirectUrl);
        return;
      }

      if (response.ok && data.success) {
        pushToDataLayer({
          event: 'purchase',
          event_id: generateEventId(),
          ecommerce: {
            transaction_id: data.enrollmentId || `txn_${generateEventId()}`,
            currency: 'BDT',
            value: finalPrice,
            coupon: appliedCoupon ? appliedCoupon.code : '',
            items: [
              {
                item_id: course.id,
                item_name: course.title,
                item_category: course.categoryName,
                price: price,
                quantity: 1,
              },
            ],
          },
          user_data: buyer
            ? {
                user_id: buyer.id,
                email: buyer.email,
                phone_number: buyer.phone || '',
                first_name: buyer.name ? buyer.name.split(' ')[0] : '',
                last_name:
                  buyer.name && buyer.name.includes(' ')
                    ? buyer.name.split(' ').slice(1).join(' ')
                    : '',
                city: '',
                country: 'BD',
              }
            : undefined,
        });

        setCheckoutSuccess(
          `You have successfully purchased and enrolled in "${course.title}".`,
        );
        setTimeout(() => {
          window.location.href = '/dashboard';
        }, 1500);
      } else {
        throw new Error(data.error || 'Failed to complete transaction.');
      }
    } catch (err: any) {
      setCheckoutError(
        err.message || 'There was an issue processing your checkout.',
      );
    } finally {
      setPurchaseLoading(false);
    }
  };

  const quote = plan && selectedBatch ? quotePlan(plan, selectedBatch) : null;
  const recurring = !!billingType && billingType !== 'one_time';
  const paymentCount = quote?.payments.length ?? 1;
  const installments = label('payments', 'ইন্সটলমেন্ট');
  const longDate = (value: Date) => new Intl.DateTimeFormat(language, {
    timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric',
  }).format(value);
  const dueDay = quote && quote.payments[1]
    ? Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', day: 'numeric' }).format(quote.payments[1]))
    : null;
  const interval = billingType === 'two_month' ? 2 : billingType === 'quarterly' ? 3 : 1;
  const batchDays = selectedBatch
    ? Math.round((new Date(selectedBatch.endDate).getTime() - new Date(selectedBatch.startDate).getTime()) / (24 * 60 * 60 * 1000))
    : 0;
  // Batch and plan come from the enrollment popup; these pickers only show
  // when a link arrives without them (or the student asks to change one).
  const pickBatch = course.requiresBatch && (showBatchList || !selectedBatch);
  const pickPlan = !isFree && (!course.requiresBatch || !!selectedBatch) && (showPlanList || !plan);

  if (loadingSession) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-zinc-50'>
        <div className='flex flex-col items-center gap-4'>
          <div className='h-12 w-12 border-4 border-[#E61C24] border-t-transparent rounded-full animate-spin' />
          <p className='text-base font-bold text-zinc-600'>
            {label('Loading checkout…', 'চেকআউট লোড হচ্ছে…')}
          </p>
        </div>
      </div>
    );
  }

  const coursePath = `${bn ? '' : '/en'}/courses/${course.slug}`;

  return (
    <>
    <section className='bg-white pt-28 pb-12'>
      <div className='container mx-auto px-4 sm:px-6'>
      <nav aria-label={label('Breadcrumb', 'অবস্থান')} className='mb-8'>
        <ol className='flex flex-wrap items-center gap-3 text-base text-gray-500'>
          <li>
            <Link href={bn ? '/' : '/en'} aria-label={label('Home', 'হোম')} className='hover:text-gray-900'>
              <FiHome aria-hidden='true' className='h-5 w-5' />
            </Link>
          </li>
          <li aria-hidden='true' className='text-gray-300'>/</li>
          <li><Link href={coursePath} className='hover:text-gray-900'>{label('Course', 'কোর্স')}</Link></li>
          <li aria-hidden='true' className='text-gray-300'>/</li>
          <li aria-current='page'>{label('Checkout', 'চেকআউট')}</li>
        </ol>
      </nav>

      {enrollmentState === 'enrolled' ? (
        <div className='mx-auto max-w-xl space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center'>
          <FiCheckCircle aria-hidden='true' className='mx-auto h-10 w-10 text-emerald-600' />
          <h1 className='text-xl font-bold text-zinc-900'>
            {label("You're already enrolled in this course", 'আপনি ইতিমধ্যে এই কোর্সে ভর্তি আছেন')}
          </h1>
          <p className='text-base text-zinc-600'>
            {label('There is nothing to pay. Continue learning from where you left off.', 'নতুন করে কিছু পরিশোধ করতে হবে না। যেখানে শেষ করেছিলেন সেখান থেকে শেখা চালিয়ে যান।')}
          </p>
          <div className='flex flex-wrap justify-center gap-3'>
            <Link href={`/courses/${course.slug}/watch`} className='inline-flex items-center gap-2 rounded-lg bg-[#E61C24] px-5 py-3 text-base font-bold text-white hover:bg-[#CC181F]'>
              <FiZap aria-hidden='true' className='h-5 w-5 fill-white' />
              {label('Continue learning', 'কোর্স চালিয়ে যান')}
            </Link>
            <Link href='/dashboard' className='inline-flex items-center rounded-lg border border-zinc-200 bg-white px-5 py-3 text-base font-semibold text-zinc-700 hover:border-zinc-300'>
              {label('Go to dashboard', 'ড্যাশবোর্ডে যান')}
            </Link>
          </div>
        </div>
      ) : (
      <form onSubmit={handleCompletePurchase} className='grid grid-cols-1 items-start gap-12 lg:grid-cols-2'>
        {/* LEFT: course details */}
        <div className='min-w-0'>
          <h1 className='text-lg font-bold'>{label('Course details', 'কোর্স ডিটেইলস')}</h1>
          <div className='mt-2 flex flex-col gap-6 rounded-lg border border-slate-200 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6 xl:gap-8 xl:p-8'>
            <div className='relative aspect-[7/4] w-full shrink-0 overflow-hidden rounded-lg bg-slate-50 sm:w-44 xl:w-56'>
              <Image
                src={course.imageUrl || '/logo.png'}
                alt={course.imageUrl ? course.title : 'Canadian Nest School'}
                className={course.imageUrl ? 'object-cover' : 'object-contain p-6'}
                fill
                sizes='(min-width: 640px) 14rem, 100vw'
              />
            </div>
            <div className='min-w-0 space-y-2'>
              {selectedBatch && (
                <span className='inline-block rounded-md bg-yellow-50 px-2 py-1 text-base font-medium text-yellow-800'>{selectedBatch.name}</span>
              )}
              <p className='text-lg'>{course.title}</p>
              {!!course.classCount && (
                <p className='flex items-center gap-2'>
                  <FiPlayCircle aria-hidden='true' className='h-5 w-5 shrink-0' />
                  {count(course.classCount)} {label('classes', 'টি ক্লাস')}
                </p>
              )}
              <p className='flex items-center gap-2'>
                <MdSignalCellularAlt aria-hidden='true' className='h-5 w-5 shrink-0' />
                {course.levelLabel}
              </p>
            </div>
          </div>

          {checkoutError && (
            <p role='alert' className='mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-base font-semibold text-rose-700'>
              {checkoutError}
            </p>
          )}

          {checkoutSuccess && (
            <div role='status' className='mt-4 flex flex-col items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-center text-emerald-800'>
              <FiCheckCircle aria-hidden='true' className='h-7 w-7 text-emerald-600' />
              <span className='text-lg font-bold'>{label('Enrollment confirmed', 'ভর্তি নিশ্চিত হয়েছে')}</span>
              <span className='text-base font-semibold'>{checkoutSuccess}</span>
            </div>
          )}

          {/* Batch picker: only when the link came without a batch */}
          {pickBatch && (
            <div className='mt-4 rounded-lg border border-slate-200'>
              <p className='flex items-center gap-4 px-4 py-3 font-medium text-[#4D4D4D]'>
                <FaGraduationCap aria-hidden='true' className='h-4 w-4' />
                {batchesLoading ? label('Checking batches…', 'ব্যাচ যাচাই করা হচ্ছে…') : label('Choose your course batch', 'কোর্স ব্যাচ নির্বাচন করুন')}
              </p>
              {!batchesLoading && openBatches.length === 0 && (
                <p className='border-t border-slate-200 px-4 py-3 text-base font-semibold text-rose-600'>
                  {label('Enrollment is closed. No batch is open for joining right now.', 'এই মুহূর্তে কোনো ব্যাচে ভর্তি খোলা নেই।')}
                </p>
              )}
              {!batchesLoading && openBatches.length > 0 && (
                <div className='flex flex-col gap-2 rounded-b-lg bg-gray-100 p-3' role='radiogroup' aria-label={label('Available batches', 'উপলব্ধ ব্যাচ')}>
                  {openBatches.map((batch) => {
                    const selected = batch.id === selectedBatchId;
                    return (
                      <label key={batch.id} className={`block cursor-pointer rounded-lg border-2 bg-white p-4 focus-within:ring-2 focus-within:ring-red-200 ${selected ? 'border-[#E61C24]' : 'border-gray-200 hover:border-[#E61C24]/40'}`}>
                        <input type='radio' name='checkout-batch' value={batch.id} checked={selected} className='sr-only'
                          onChange={() => { setSelectedBatchId(batch.id); setTermsAccepted(false); setShowBatchList(false); setCheckoutError(null); }} />
                        <span className='block font-semibold text-gray-900'>{batch.name}</span>
                        <span className='mt-1 flex items-center gap-2 text-base text-gray-500'>
                          <FaCalendar aria-hidden='true' className='h-4 w-4 shrink-0' />
                          {[batch.classSchedule, `${date(batch.startDate)} – ${date(batch.endDate)}`].filter(Boolean).join(' · ')}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Plan picker: only when the link came without a plan */}
          {pickPlan && (
            <fieldset className='mt-4 min-w-0'>
              <legend className='font-semibold text-gray-700'>{label('Pay the way that suits you', 'সুবিধামতো ফি পরিশোধ করুন')}</legend>
              <div className='mt-3 flex flex-col gap-2 rounded-lg bg-gray-100 p-3'>
                {course.plans.map(option => {
                  const selected = plan?.type === option.type;
                  const optionQuote = selectedBatch ? quotePlan(option, selectedBatch) : null;
                  return (
                    <label key={option.type} className={`relative flex cursor-pointer gap-4 rounded-lg border-2 bg-white px-4 py-3 focus-within:ring-2 focus-within:ring-red-200 ${selected ? 'border-[#E61C24]' : 'border-gray-200 hover:border-[#E61C24]/40'}`}>
                      <input type='radio' name='payment-plan' className='sr-only' checked={selected}
                        onChange={() => { setSelection(current => ({ ...current, plan: option.type })); setTermsAccepted(false); setShowPlanList(false); setCheckoutError(null); }} />
                      <FiFileText aria-hidden='true' className={`h-8 w-8 shrink-0 ${selected ? 'text-[#E61C24]' : 'text-gray-400'}`} />
                      <span className='min-w-0'>
                        <span className='flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-gray-900'>
                          {planName(option.type)}
                          {option.featured && (
                            <span className='rounded-md bg-[#FDBF2D] px-2 text-base font-semibold text-[#0A163A]'>{label('Best value', 'সেরা মূল্য')}</span>
                          )}
                        </span>
                        <span className='block text-xl font-bold text-gray-700'>
                          {money(option.price)}
                          {option.regularPrice && option.regularPrice > option.price && <del className='ml-1.5 text-lg font-normal text-gray-500'>{money(option.regularPrice)}</del>}
                        </span>
                        <span className='block'>{label('Course fee', 'কোর্স ফি')}: {money(optionQuote?.total ?? option.price)}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
        </div>

        {/* RIGHT: payment details */}
        <div className='min-w-0'>
          <h2 className='text-lg font-bold'>{label('Payment details', 'পেমেন্ট ডিটেইলস')}</h2>
          <div className='relative mt-2 rounded-lg border border-slate-200'>
            {appliedCoupon && discountAmount > 0 && (
              <span className='absolute left-0 top-0 flex items-center gap-2 rounded-br-lg rounded-tl-lg bg-orange-500 px-2 py-1 text-base text-white'>
                <FiGift aria-hidden='true' className='h-4 w-4' />
                {label('Discount', 'ছাড়')} ৳ {count(discountAmount)} /-
              </span>
            )}
            <div className={`space-y-3 ${appliedCoupon && discountAmount > 0 ? 'pt-10' : 'pt-6'}`}>
              {isFree ? (
                <div className='flex justify-between gap-3 px-6'>
                  <span className='text-gray-500'>{label('Course fee', 'কোর্স ফি')}</span>
                  <span className='font-semibold text-emerald-700'>{label('Free', 'ফ্রি')}</span>
                </div>
              ) : plan ? (
                <div className='flex justify-between gap-3 px-6'>
                  <span className='text-gray-500'>{planName(plan.type)}{paymentCount > 1 && ` (${count(1)}/${count(paymentCount)} ${installments})`}</span>
                  <span className='font-semibold'>{money(basePrice)}</span>
                </div>
              ) : (
                <p className='px-6 text-gray-500'>{label('Choose a payment option to see the amount due.', 'পরিশোধযোগ্য পরিমাণ দেখতে একটি পেমেন্ট বিকল্প বেছে নিন।')}</p>
              )}
              {appliedCoupon && (
                <div className='flex justify-between gap-3 px-6'>
                  <span className='text-gray-500'>{label('Promo code', 'প্রোমো কোড')} ({appliedCoupon.code})</span>
                  <span className='text-lg font-semibold text-[#18C081]'>-৳ {count(discountAmount)}</span>
                </div>
              )}
              {!isFree && plan && (
                <div className='px-6 pb-3'>
                  {!couponOpen && !appliedCoupon ? (
                    <button type='button' onClick={() => setCouponOpen(true)} className='flex items-center gap-2 font-medium text-[#E61C24] hover:underline'>
                      <FiTag aria-hidden='true' className='h-5 w-5' />
                      {label('Add a promo code', 'প্রোমো কোড যোগ করুন')}
                    </button>
                  ) : (
                    <>
                      <label htmlFor='checkout-coupon' className='sr-only'>{label('Promo code', 'প্রোমো কোড')}</label>
                      <div className='flex gap-2'>
                        <input
                          type='text'
                          id='checkout-coupon'
                          autoFocus={!appliedCoupon}
                          placeholder={label('Promo code', 'প্রোমো কোড')}
                          value={couponCode}
                          onChange={(e) => {
                            const next = e.target.value.toUpperCase();
                            setCouponCode(next);
                            if (appliedCoupon && next.trim() !== appliedCoupon.code) {
                              setAppliedCoupon(null);
                              setCouponSuccess('');
                            }
                            setCouponError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleApplyCoupon();
                            }
                          }}
                          className='min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-base font-semibold uppercase outline-none focus:border-[#E61C24]'
                        />
                        {appliedCoupon ? (
                          <button type='button' onClick={handleRemoveCoupon} className='rounded-lg border border-gray-300 px-4 font-semibold text-rose-600 hover:bg-rose-50'>
                            {label('Remove', 'বাদ দিন')}
                          </button>
                        ) : (
                          <button type='button' onClick={handleApplyCoupon} aria-busy={couponLoading}
                            className='flex min-w-24 items-center justify-center rounded-lg bg-[#E61C24] px-4 font-semibold text-white hover:bg-[#CC181F]'>
                            {couponLoading
                              ? <span className='h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent' />
                              : label('Apply', 'প্রয়োগ করুন')}
                          </button>
                        )}
                      </div>
                      {couponError && (
                        <p role='alert' className='mt-2 flex items-center gap-1.5 font-semibold text-rose-600'>
                          <FiAlertCircle aria-hidden='true' className='shrink-0' />{couponError}
                        </p>
                      )}
                      {couponSuccess && appliedCoupon && (
                        <p className='mt-2 flex items-center gap-1.5 font-semibold text-emerald-700'>
                          <FiCheck aria-hidden='true' className='shrink-0' />{couponSuccess}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
              <div className='flex items-center justify-between gap-3 rounded-b-lg border-t border-gray-300 bg-gray-50 px-6 py-2'>
                <span className='font-medium text-gray-700'>{label('Total', 'সর্বমোট')}</span>
                <span className='text-lg font-bold text-gray-700'>{isFree ? label('Free', 'ফ্রি') : money(plan ? finalPrice : 0)}</span>
              </div>
            </div>
          </div>

          {recurring && selectedBatch && quote && (
            <div className='mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-100 p-4'>
              <p className='flex items-center gap-2 font-medium text-blue-800'>
                <FiInfo aria-hidden='true' className='h-4 w-4 shrink-0 text-blue-400' />
                {planName(billingType)} ({count(1)}/{count(paymentCount)} {installments})
              </p>
              <button type='button' onClick={openSchedule}
                className={`flex items-center gap-2 font-medium ${termsAccepted ? 'text-emerald-700' : 'text-orange-600 hover:underline'}`}>
                {termsAccepted ? <FiCheckCircle aria-hidden='true' className='h-4 w-4' /> : <FaRegCalendarAlt aria-hidden='true' className='h-4 w-4' />}
                {termsAccepted ? label('Terms accepted', 'শর্তাবলী গৃহীত') : label('Accept the terms', 'শর্তাবলী গ্রহণ করুন')}
              </button>
            </div>
          )}

          <button
            type='submit'
            aria-busy={purchaseLoading}
            disabled={course.requiresBatch && (batchesLoading || openBatches.length === 0)}
            className='mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E61C24] px-4 py-3 font-medium text-white transition-colors hover:bg-[#CC181F] disabled:cursor-not-allowed disabled:bg-[#E61C24]/40'
          >
            {purchaseLoading ? (
              <span className='h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent' />
            ) : (
              <>
                {user
                  ? (isFree ? label('Confirm enrollment', 'ভর্তি নিশ্চিত করুন') : `${label('Pay', 'পেমেন্ট করুন')}${plan ? ` ${money(finalPrice)}` : ''}`)
                  : label('Next step', 'পরবর্তী ধাপে')}
                <FiArrowRight aria-hidden='true' className='h-4 w-4' />
              </>
            )}
          </button>
        </div>
      </form>
      )}
      </div>
    </section>

    {/* Help line */}
    <section className='bg-[#F8FAFC] py-12'>
      <div className='container mx-auto px-4 sm:px-6'>
        <div className='grid overflow-hidden rounded-lg bg-[#0A163A] md:grid-cols-2'>
          <div className='flex flex-col justify-center gap-4 p-8 sm:p-12'>
            <h2 className='text-2xl font-bold leading-snug text-white sm:text-3xl'>
              {label('Need anything? Call Canadian Nest School', 'যেকোনো প্রয়োজনে, কল করুন Canadian Nest School-এ')}
            </h2>
            <p className='text-base text-slate-300'>
              {label('Call our helpline with any question about your course or enrollment.', 'কোর্স বা ভর্তি সম্পর্কিত যেকোনো জিজ্ঞাসায় কল করুন আমাদের হেল্পলাইন নাম্বারে')}
            </p>
            <a href='tel:+8801739534707' className='inline-flex w-fit items-center gap-3 rounded-lg bg-[#FDBF2D] px-6 py-3 font-bold text-[#0A163A] hover:bg-[#f5b316]'>
              <FiPhone aria-hidden='true' className='h-5 w-5' />
              +880 17 3953 4707
            </a>
          </div>
          <div className='relative hidden min-h-64 md:block'>
            <Image src='/about-hero.png' alt='' fill sizes='50vw' className='object-cover' />
          </div>
        </div>
      </div>
    </section>

      {/* Payment schedule + terms */}
      <dialog ref={scheduleDialog} aria-labelledby='schedule-title'
        className='fixed inset-0 m-auto h-fit max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[730px] overflow-hidden rounded-lg bg-white p-0 backdrop:bg-black/80 open:flex open:flex-col'>
        <div className='flex items-start justify-between gap-4 border-b border-slate-200 p-4 sm:px-6'>
          <div className='min-w-0'>
            <h2 id='schedule-title' className='text-xl font-semibold text-[#1A1A1A]'>{label('Payment schedule', 'ইন্সটলমেন্ট সময়সূচী')}</h2>
            <p className='text-base text-gray-500'>{course.title}</p>
          </div>
          <button type='button' onClick={() => scheduleDialog.current?.close()} aria-label={label('Close', 'বন্ধ করুন')}
            className='rounded-full bg-gray-50 p-2 text-[#4D4D4D] hover:bg-gray-100'>
            <FiX aria-hidden='true' className='h-5 w-5' />
          </button>
        </div>
        {quote && selectedBatch && plan && (
          <div className='min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:px-6'>
            <dl className='space-y-3 rounded-lg bg-gray-50 px-5 py-4'>
              {[
                { icon: FaRegCalendarAlt, term: label('Payment period', 'ইন্সটলমেন্ট সময়সীমা'), value: `${count(batchDays)} ${label('days', 'দিন')}` },
                { icon: FiCreditCard, term: label('Number of payments', 'ইন্সটলমেন্ট সংখ্যা'), value: `${count(paymentCount)} ${installments}` },
                { icon: FiRepeat, term: label('Payments after today', 'পরবর্তী ইন্সটলমেন্ট'), value: `${count(paymentCount - 1)} ${installments}` },
                { icon: FaRegCalendarAlt, term: label('Payment date', 'ইন্সটলমেন্ট পেমেন্ট তারিখ'), value: dueDay
                    ? (interval === 1
                        ? label(`Day ${dueDay} of each month`, `প্রতি মাসের ${count(dueDay)} তারিখ`)
                        : label(`Day ${dueDay}, every ${interval} months`, `প্রতি ${count(interval)} মাস পর ${count(dueDay)} তারিখ`))
                    : label('Paid once today', 'আজ একবারেই পরিশোধ') },
              ].map(({ icon: Icon, term, value }) => (
                <div key={term} className='flex items-center justify-between gap-3'>
                  <dt className='flex items-center gap-2 text-gray-500'><Icon aria-hidden='true' className='h-4 w-4 shrink-0 text-[#E61C24]' />{term}</dt>
                  <dd className='font-medium text-gray-800'>{value}</dd>
                </div>
              ))}
            </dl>
            <div className='overflow-hidden rounded-lg border border-slate-200'>
              <table className='w-full text-left'>
                <thead className='bg-gray-50 text-gray-500'>
                  <tr>
                    <th scope='col' className='p-3 font-medium'>{label('Payment no.', 'ইন্সটলমেন্ট নম্বর')}</th>
                    <th scope='col' className='p-3 font-medium'>{label('Date', 'তারিখ')}</th>
                    <th scope='col' className='p-3 font-medium'>{label('Status', 'স্ট্যাটাস')}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-gray-200 border-t border-gray-200 bg-white'>
                  {quote.payments.map((due, index) => (
                    <tr key={due.toISOString()}>
                      <td className='p-3 font-medium text-gray-700'>{(index + 1).toLocaleString(language, { minimumIntegerDigits: 2 })}</td>
                      <td className='p-3 font-medium text-gray-700'>{longDate(due)}</td>
                      <td className='p-3'>
                        {index === 0
                          ? <span className='rounded-full bg-green-100 px-2 font-semibold text-green-800'>{label('Due today', 'আজ পরিশোধযোগ্য')}</span>
                          : <span className='rounded-full bg-gray-100 px-2 font-semibold text-gray-600'>{label('Upcoming', 'পরবর্তী')}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className='space-y-4 border-t border-gray-200 bg-white p-4 sm:px-6'>
          <label className='flex items-start gap-3'>
            <input type='checkbox' className='mt-1 h-4 w-4 shrink-0 accent-[#E61C24]' checked={scheduleTicked} onChange={event => setScheduleTicked(event.target.checked)} />
            <span>
              <span className='block text-gray-800'>{label('I understand and agree to the payment schedule', 'আমি ইন্সটলমেন্ট পরিশোধের সময়সূচী বুঝতে পেরেছি এবং সম্মত')}</span>
              <span className='block text-gray-500'>{label('If a payment remains overdue, course access may be paused until I pay.', 'কোনো ইন্সটলমেন্ট বকেয়া থাকলে পরিশোধ না করা পর্যন্ত আমার কোর্স অ্যাক্সেস সাময়িকভাবে বন্ধ হতে পারে।')}</span>
            </span>
          </label>
          <button type='button'
            onClick={() => {
              if (!scheduleTicked) return;
              setTermsAccepted(true);
              scheduleDialog.current?.close();
              // Go on to sign-in / payment in the same click.
              void handleCompletePurchase(undefined, { termsAccepted: true });
            }}
            aria-disabled={!scheduleTicked}
            className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-medium text-white ${scheduleTicked ? 'bg-[#E61C24] hover:bg-[#CC181F]' : 'cursor-not-allowed bg-[#E61C24]/40'}`}>
            {label('Continue', 'চালিয়ে যান')}
            <FiArrowRight aria-hidden='true' className='h-4 w-4' />
          </button>
        </div>
      </dialog>

      {/* Sign in, after reviewing the order */}
      <dialog ref={authDialog} aria-label={label('Sign in to enroll', 'ভর্তি হতে সাইন ইন করুন')}
        className='fixed inset-0 m-auto h-fit max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-lg bg-white p-0 backdrop:bg-black/80'>
        <div className='flex justify-end px-3 pt-3'>
          <button type='button' onClick={() => authDialog.current?.close()} aria-label={label('Close', 'বন্ধ করুন')}
            className='rounded-full bg-gray-50 p-2 text-[#4D4D4D] hover:bg-gray-100'>
            <FiX aria-hidden='true' className='h-5 w-5' />
          </button>
        </div>
        <div className='px-6 pb-6'>
          <MobileAuthFlow
            variant='bare'
            onSuccess={handleAuthSuccess}
            heading={label('Sign in to enroll', 'ভর্তি হতে সাইন ইন করুন')}
            subheading={label('Enter your mobile number. Your batch and payment choice are saved.', 'আপনার মোবাইল নম্বর দিন। আপনার ব্যাচ ও পেমেন্টের পছন্দ সংরক্ষিত থাকবে।')}
            locale={bn ? 'bn' : 'en'}
            signUpMethod='checkout_inline'
          />
        </div>
      </dialog>
    </>
  );
}
