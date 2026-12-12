'use client'

import React, { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FiCheck, FiChevronDown, FiChevronRight, FiFileText, FiPlayCircle, FiX, FiZap } from 'react-icons/fi'
import { FaCalendar, FaCheckCircle, FaClock, FaGraduationCap } from 'react-icons/fa'
import { HiSparkles } from 'react-icons/hi'
import { MdSignalCellularAlt } from 'react-icons/md'
import { pushToDataLayer, generateEventId } from '@/lib/gtm'
import { paymentPlanLabels, paymentPlanLabelsBn, type PaymentPlan } from '@/lib/subscriptions/plans'
import { quotePlan } from '@/lib/subscriptions/planQuote'

import { useLocale } from '@/context/LocaleContext'

type BatchOption = {
  id: string
  name: string
  startDate: string
  endDate: string
  firstClassAt?: string
  classSchedule?: string
  orientationDate?: string
  joinClosesAt?: string | null
  seatsLeft: number | null
}

interface EnrollButtonProps {
  requiresBatch?: boolean
  thumbnail?: string
  classCount?: number
  level?: string
  plans?: PaymentPlan[]
  courseId: string
  courseTitle: string
  courseSlug?: string
  coursePrice?: number
  courseCategory?: string
  isLoggedIn: boolean
  isAlreadyEnrolled: boolean
}

/** Orientation dates saved without a time are stored at local midnight. */
const hasClockTime = (value: string) =>
  !value.includes('T00:00:00.000Z') && !value.includes('T18:00:00.000Z')

const DAY = 24 * 60 * 60 * 1000

export default function EnrollButton({
  requiresBatch,
  thumbnail,
  classCount,
  level,
  plans = [],
  courseId,
  courseTitle,
  courseSlug,
  coursePrice = 0,
  courseCategory = '',
  isAlreadyEnrolled,
}: EnrollButtonProps) {
  const router = useRouter()
  const { locale } = useLocale()
  const bn = locale === 'bn'
  const t = (english: string, bangla: string) => bn ? bangla : english
  const language = bn ? 'bn-BD' : 'en-BD'
  const count = (value: number) => value.toLocaleString(language)
  const money = (amount: number) => `${count(amount)}/-`
  const format = (options: Intl.DateTimeFormatOptions) => (value: string | Date) =>
    new Intl.DateTimeFormat(language, { timeZone: 'Asia/Dhaka', ...options }).format(new Date(value))
  const day = format({ day: 'numeric', month: 'long', year: 'numeric' })
  const time = format({ hour: 'numeric', minute: '2-digit' })
  const month = format({ month: 'long', year: 'numeric' })
  const planName = (plan: PaymentPlan) => bn ? paymentPlanLabelsBn[plan.type] : paymentPlanLabels[plan.type]
  const installments = (n: number) => t(n === 1 ? 'payment' : 'payments', 'ইন্সটলমেন্ট')

  const dialog = useRef<HTMLDialogElement>(null)
  const [loading, setLoading] = useState(false)
  const [batchError, setBatchError] = useState('')
  const [batches, setBatches] = useState<BatchOption[]>([])
  const [selectedBatch, setSelectedBatch] = useState('')
  const [batchListOpen, setBatchListOpen] = useState(true)
  const [selectedPlan, setSelectedPlan] = useState('')
  const [missing, setMissing] = useState<'batch' | 'plan' | null>(null)

  const batch = batches.find(option => option.id === selectedBatch)
  const plan = plans.find(option => option.type === selectedPlan)
  const quote = batch && plan ? quotePlan(plan, batch) : null

  const checkout = (batchId?: string, planType?: string) => {
    const query = new URLSearchParams({ lang: locale })
    if (batchId) query.set('batch', batchId)
    if (planType) query.set('plan', planType)
    router.push(`/checkout/${courseId}?${query}`)
  }

  async function openBucket() {
    setSelectedBatch('')
    setSelectedPlan(plans.length === 1 ? plans[0].type : '')
    setBatchListOpen(true)
    setMissing(null)
    dialog.current?.showModal()
    setLoading(true)
    setBatchError('')
    try {
      const response = await fetch(`/api/courses/${courseId}/open-batches`)
      if (!response.ok) throw new Error('Could not load batches.')
      const data = await response.json()
      setBatches(data.batches)
      if (!data.batches.length) setBatchError(t('No batches are open for enrollment right now.', 'এই মুহূর্তে কোনো ব্যাচে ভর্তি খোলা নেই।'))
    } catch {
      setBatchError(t('Could not load batches. Please try again.', 'ব্যাচ লোড করা যায়নি। আবার চেষ্টা করুন।'))
    } finally {
      setLoading(false)
    }
  }

  const chooseBatch = (id: string) => {
    setSelectedBatch(id)
    setBatchListOpen(false)
    setMissing(null)
  }

  // The button stays live: pressing it early points at the step still open
  // instead of sitting greyed out with no explanation.
  const confirm = () => {
    if (!batch) {
      setBatchListOpen(true)
      setMissing('batch')
      return
    }
    if (!plan) {
      setMissing('plan')
      document.getElementById('enroll-plans')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    dialog.current?.close()
    checkout(batch.id, plan.type)
  }

  const handleEnrollClick = async () => {
    if (isAlreadyEnrolled) {
      router.push(courseSlug ? `/courses/${courseSlug}/watch` : '/dashboard')
      return
    }
    pushToDataLayer({
      event: 'add_to_cart',
      event_id: generateEventId(),
      ecommerce: {
        currency: 'BDT',
        value: coursePrice,
        items: [{
          item_id: courseId,
          item_name: courseTitle,
          item_category: courseCategory,
          price: coursePrice,
          quantity: 1
        }]
      }
    })
    if (requiresBatch) await openBucket()
    else checkout()
  }

  if (isAlreadyEnrolled) {
    return (
      <button
        onClick={handleEnrollClick}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#E61C24]/10 hover:bg-[#E61C24]/20 text-[#E61C24] border border-[#E61C24]/30 font-bold text-base transition-all duration-300 cursor-pointer"
      >
        <FiCheck className="h-4.5 w-4.5 shrink-0" />
        <span>Go to Course</span>
      </button>
    )
  }

  return (
    <>
    <button
      onClick={handleEnrollClick}
      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#E61C24] hover:bg-[#c5141b] text-white font-bold text-base shadow-lg shadow-[#E61C24]/15 hover:shadow-[#E61C24]/25 transition-all duration-300 cursor-pointer transform hover:-translate-y-0.5 whitespace-nowrap"
    >
      <FiZap className="h-5 w-5 fill-white" />
      <span>{t('Enroll In Course', 'কোর্সে ভর্তি হন')}</span>
    </button>

    <dialog ref={dialog} aria-labelledby='enroll-bucket-title'
      className='fixed inset-0 m-auto h-fit max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-[800px] overflow-hidden rounded-lg border border-slate-200 bg-white px-4 py-4 text-slate-950 backdrop:bg-black/80 open:flex open:flex-col sm:px-6'>
      <div className='flex items-center justify-between gap-4'>
        <h2 id='enroll-bucket-title' className='text-lg font-semibold leading-none'>{t('Course bucket', 'কোর্স বাকেট')}</h2>
        <button type='button' autoFocus onClick={() => dialog.current?.close()} aria-label={t('Close', 'বন্ধ করুন')}
          className='rounded p-0.5 opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-200'>
          <FiX aria-hidden='true' className='h-4 w-4' />
        </button>
      </div>

      <div className='mt-4 min-h-0 flex-1 overflow-y-auto'>
        {/* Course */}
        <div className='border-b border-gray-200 pb-4 pt-6'>
          <div className='flex items-center gap-5'>
            {thumbnail && <img src={thumbnail} alt='' className='h-14 w-[98px] shrink-0 rounded-lg object-cover' />}
            <div className='min-w-0'>
              <p className='truncate text-lg font-semibold text-gray-900'>{courseTitle}</p>
              <div className='mt-0.5 flex flex-wrap items-center gap-x-8 text-base text-gray-500'>
                {!!classCount && (
                  <span className='flex items-center gap-2'><FiPlayCircle aria-hidden='true' className='h-4 w-4' />{count(classCount)} {t('class', 'ক্লাস')}</span>
                )}
                {level && (
                  <span className='flex items-center gap-2'><MdSignalCellularAlt aria-hidden='true' className='h-4 w-4' />{level}</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Step 1: batch */}
        <div className={`mt-4 rounded-lg border ${missing === 'batch' ? 'border-[#E61C24]' : 'border-slate-200'}`}>
          <h3>
            <button
              type='button'
              aria-expanded={batchListOpen}
              aria-controls='enroll-batches'
              onClick={() => setBatchListOpen(open => !open)}
              className='flex w-full items-center justify-between gap-3 px-4 py-3 text-left font-medium'
            >
              <span className='flex min-w-0 items-center gap-4 text-[#4D4D4D]'>
                <FaGraduationCap aria-hidden='true' className='h-4 w-4 shrink-0' />
                <span className='truncate'>{batch ? batch.name : t('Choose your course batch', 'কোর্স ব্যাচ নির্বাচন করুন')}</span>
              </span>
              <FiChevronDown aria-hidden='true' className={`h-4 w-4 shrink-0 transition-transform duration-200 ${batchListOpen ? 'rotate-180' : ''}`} />
            </button>
          </h3>

          {batchListOpen && (
            <div id='enroll-batches' className='max-h-[min(50dvh,30rem)] overflow-y-auto rounded-b-lg bg-gray-100 p-3' role='radiogroup' aria-label={t('Available batches', 'উপলব্ধ ব্যাচ')}>
              {missing === 'batch' && <p role='alert' className='mb-2 text-base font-semibold text-[#E61C24]'>{t('Choose a batch to continue.', 'এগোতে একটি ব্যাচ নির্বাচন করুন।')}</p>}
              {loading && <p role='status' className='p-1 text-base text-gray-600'>{t('Loading batches…', 'ব্যাচ লোড হচ্ছে…')}</p>}
              {batchError && <p role='status' className='p-1 text-base text-gray-600'>{batchError}</p>}
              <div className='flex flex-col gap-2'>
                {!loading && !batchError && batches.map(option => {
                  const days = Math.round((new Date(option.endDate).getTime() - new Date(option.startDate).getTime()) / DAY)
                  return (
                    <label key={option.id} className={`block cursor-pointer overflow-hidden rounded-lg border-2 bg-white text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-red-200 ${selectedBatch === option.id ? 'border-[#E61C24]' : 'border-gray-200 hover:border-[#E61C24]/40'}`}>
                      <input type='radio' className='sr-only' name='enrollment-batch' checked={selectedBatch === option.id} onChange={() => chooseBatch(option.id)} />
                      <div className='p-4'>
                        <p className='flex flex-wrap items-baseline justify-between gap-x-4 font-semibold text-gray-900'>
                          <span>{option.name}</span>
                          {option.seatsLeft !== null && (
                            <span className='text-base font-medium text-[#E61C24]'>
                              {bn ? `${count(option.seatsLeft)}টি আসন বাকি` : `${option.seatsLeft} ${option.seatsLeft === 1 ? 'seat' : 'seats'} left`}
                            </span>
                          )}
                        </p>
                        <div className='mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-gray-500'>
                          <span className='flex items-center gap-2'>
                            <FaCalendar aria-hidden='true' className='h-4 w-4 shrink-0' />
                            {option.classSchedule || t('Schedule to be announced', 'সময়সূচি পরে জানানো হবে')}
                          </span>
                          {option.firstClassAt && (
                            <span className='flex items-center gap-2'>
                              <FaClock aria-hidden='true' className='h-4 w-4 shrink-0' />
                              {time(option.firstClassAt)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className='grid grid-cols-1 gap-4 rounded-b-lg border-t border-[#E7E7E7] bg-gray-50 px-5 py-3 text-base sm:grid-cols-2 sm:divide-x sm:divide-[#E7E7E7]'>
                        <div>
                          <p className='font-medium text-gray-600'>{t('Orientation class', 'অরিয়েন্টেশন ক্লাস')}</p>
                          <p className='pt-1'>
                            {option.orientationDate
                              ? `${day(option.orientationDate)}${hasClockTime(option.orientationDate) ? ` - ${time(option.orientationDate)}` : ''}`
                              : t('To be announced', 'পরে জানানো হবে')}
                          </p>
                        </div>
                        <div className='sm:pl-4'>
                          <p className='font-medium text-gray-600'>{t('Class period', 'ক্লাসের সময়সীমা')}</p>
                          <p className='pt-1'>{month(option.startDate)} - {month(option.endDate)} ({count(days)} {t('days', 'দিন')})</p>
                        </div>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Step 2: payment plan, once a batch is chosen */}
        {batch && (
          <fieldset id='enroll-plans' className='mt-4 min-w-0'>
            <legend className='font-semibold text-gray-700'>{t('Pay the way that suits you', 'সুবিধামতো ফি পরিশোধ করুন')}</legend>
            {missing === 'plan' && <p role='alert' className='mt-1 text-base font-semibold text-[#E61C24]'>{t('Choose a payment option to continue.', 'এগোতে একটি পেমেন্ট বিকল্প বেছে নিন।')}</p>}
            <div className='mt-4 rounded-lg bg-gray-100 p-3'>
              <div className='flex flex-col gap-2'>
                {plans.map(option => {
                  const optionQuote = quotePlan(option, batch)
                  const selected = option.type === selectedPlan
                  const saving = option.regularPrice && option.regularPrice > option.price ? option.regularPrice - option.price : 0
                  return (
                    <label key={option.type} className={`relative block cursor-pointer rounded-lg border-2 bg-white px-4 py-2 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-red-200 ${selected ? 'border-[#E61C24]' : 'border-gray-200 hover:border-[#E61C24]/40'}`}>
                      <input type='radio' className='sr-only' name='enrollment-plan' checked={selected} onChange={() => { setSelectedPlan(option.type); setMissing(null) }} />
                      {selected && (
                        <FaCheckCircle aria-hidden='true' className='absolute -right-2 -top-2 h-5 w-5 rounded-full bg-white text-[#E61C24]' />
                      )}
                      <span className='flex gap-4 py-2'>
                        <FiFileText aria-hidden='true' className={`h-8 w-8 shrink-0 ${selected ? 'text-[#E61C24]' : 'text-gray-400'}`} />
                        <span className='min-w-0'>
                          <span className='flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-gray-900'>
                            {planName(option)}
                            {option.featured && (
                              <span className='rounded-md bg-[#FDBF2D] px-2 text-base font-semibold text-[#0A163A]'>{t('Best value', 'সেরা মূল্য')}</span>
                            )}
                          </span>
                          <span className='block text-base text-gray-500'>{month(optionQuote.coversFrom)} - {month(optionQuote.coversTo)}</span>
                          <span className={`mt-3 block text-xl font-bold ${selected ? 'text-[#E61C24]' : 'text-gray-700'}`}>
                            {money(option.price)}
                            {saving > 0 && <del className='ml-1.5 text-lg font-normal text-gray-500'>{money(option.regularPrice!)}</del>}
                          </span>
                          <span className='block'>
                            {t('Course fee', 'কোর্স ফি')}: {money(optionQuote.total)}
                          </span>
                        </span>
                      </span>
                      {saving > 0 && (
                        <span className='absolute bottom-0 right-0 flex items-center gap-1 rounded-tl-lg rounded-br-md bg-green-600 px-2 text-base font-medium text-white'>
                          <HiSparkles aria-hidden='true' className='h-4 w-4' />
                          {t(`Save ${money(saving)}`, `বাঁচবে ${money(saving)}`)}
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>
            </div>
          </fieldset>
        )}
      </div>

      {/* Summary + confirm */}
      <div className='mt-4 border-t border-gray-200 bg-white pt-4'>
        <div className='rounded-md border border-gray-200 p-2'>
          {quote && plan && (
            <div className='flex items-center justify-between gap-3 text-base text-gray-500'>
              <span>{planName(plan)}{quote.payments.length > 1 && ` (${count(1)}/${count(quote.payments.length)} ${installments(quote.payments.length)})`}</span>
              <span>{money(plan.price)}</span>
            </div>
          )}
          <div className='flex items-center justify-between gap-3'>
            <span className='font-medium text-gray-700'>{t('Total', 'সর্বমোট')}</span>
            <span className='text-lg font-bold text-gray-700'>{money(plan && batch ? plan.price : 0)}</span>
          </div>
        </div>
        <div className='mt-4 flex justify-end'>
          <button type='button' onClick={confirm} disabled={loading || !!batchError}
            className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-white transition-colors sm:w-[500px] disabled:cursor-not-allowed ${batch && plan ? 'bg-[#E61C24] hover:bg-[#c5141b]' : 'bg-[#E61C24]/40'}`}>
            {t('Confirm enrollment', 'কোর্সে ভর্তি কনফার্ম করুন')}
            <FiChevronRight aria-hidden='true' className='h-4 w-4' />
          </button>
        </div>
      </div>
    </dialog>
    </>
  )
}
