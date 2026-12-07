/**
 * Skeletons for the student portal (/dashboard/*). Each one mirrors the
 * real page so the route fallback, the portal's session check and the
 * page's own data fetch all show the same picture until data is ready.
 */
import Image from 'next/image'
import { Bone, Card, Field, ListCard, NavyBanner, SkeletonFrame, StatCard, TableCard, TitleBlock, FilterBar } from './primitives'

const PAGE = 'container mx-auto px-6 py-8 pb-16'

/** Enrolled-course card: thumbnail, title, teacher row, progress, button. */
function CourseCard() {
  return (
    <Card className='overflow-hidden flex flex-col'>
      <Bone className='h-48 w-full rounded-none' />
      <div className='p-6 space-y-4 flex-1'>
        <Bone className='h-6 w-3/4' />
        <Bone className='h-5 w-full' />
        <div className='flex items-center gap-2.5 pt-2 border-t border-zinc-100'>
          <Bone className='h-7 w-7 rounded-full' />
          <Bone className='h-5 w-32' />
        </div>
        <div className='space-y-2 border-t border-zinc-100 pt-4'>
          <div className='flex justify-between'>
            <Bone className='h-5 w-24' />
            <Bone className='h-5 w-10' />
          </div>
          <Bone className='h-2 w-full' />
        </div>
        <Bone className='h-12 w-full' />
      </div>
    </Card>
  )
}

export function DashboardHomeSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <NavyBanner className='mb-10' />
      <div className='grid grid-cols-1 md:grid-cols-4 gap-6 mb-10'>
        {Array.from({ length: 4 }, (_, i) => <StatCard key={i} />)}
      </div>
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        <div className='lg:col-span-2 space-y-6'>
          <div className='flex items-center justify-between'>
            <Bone className='h-8 w-40' />
            <Bone className='h-5 w-28' />
          </div>
          <div className='grid grid-cols-1 md:grid-cols-2 gap-8'>
            <CourseCard />
            <CourseCard />
          </div>
        </div>
        <div className='space-y-6'>
          <Bone className='h-8 w-44' />
          <Card className='p-6 space-y-4'>
            <Bone className='h-6 w-40' />
            <Bone className='h-5 w-full' />
            <Bone className='h-5 w-2/3' />
            <Bone className='h-12 w-full' />
          </Card>
          <Card className='p-6 space-y-4'>
            <Bone className='h-6 w-36' />
            <Bone className='h-5 w-full' />
            <Bone className='h-5 w-1/2' />
          </Card>
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function MyCoursesSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <NavyBanner className='mb-10' />
      <div className='space-y-6'>
        <Bone className='h-8 w-44' />
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8'>
          {Array.from({ length: 3 }, (_, i) => <CourseCard key={i} />)}
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function StudyHubSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <NavyBanner className='mb-10' />
      <div className='grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-8'>
        <Card className='lg:col-span-5 p-6 space-y-5'>
          <Bone className='h-7 w-48' />
          <Bone className='h-5 w-full' />
          <Bone className='h-5 w-2/3' />
          <Bone className='h-12 w-full' />
        </Card>
        <Card className='lg:col-span-7 p-6 space-y-5'>
          <Bone className='h-7 w-40' />
          <div className='grid grid-cols-2 gap-4'>
            <Bone className='h-20 w-full' />
            <Bone className='h-20 w-full' />
          </div>
        </Card>
      </div>
      <Card className='p-6 space-y-6'>
        <Bone className='h-7 w-52' />
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className='border border-zinc-200/80 rounded-lg overflow-hidden'>
              <Bone className='aspect-video w-full rounded-none' />
              <div className='p-5 space-y-3'>
                <Bone className='h-6 w-3/4' />
                <Bone className='h-5 w-1/2' />
                <Bone className='h-11 w-full' />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </SkeletonFrame>
  )
}

export function LiveClassesSkeleton() {
  return (
    <SkeletonFrame className={`${PAGE} space-y-8`}>
      <NavyBanner stats={2} />
      <div className='flex flex-wrap items-center gap-3'>
        {Array.from({ length: 4 }, (_, i) => <Bone key={i} className='h-11 w-28' />)}
        <Bone className='h-11 w-52 sm:ml-auto' />
      </div>
      <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'>
        {Array.from({ length: 6 }, (_, i) => (
          <Card key={i} className='overflow-hidden'>
            <div className='h-1 w-full bg-[#E61C24]/20' />
            <div className='p-5 space-y-4'>
              <div className='flex gap-2'>
                <Bone className='h-7 w-24' />
                <Bone className='h-7 w-16' />
              </div>
              <Bone className='h-5 w-5/6' />
              <Bone className='h-5 w-1/2' />
              <div className='space-y-2 border-t border-zinc-100 pt-3'>
                <Bone className='h-5 w-2/3' />
                <Bone className='h-5 w-1/3' />
              </div>
              <Bone className='h-11 w-full' />
            </div>
          </Card>
        ))}
      </div>
    </SkeletonFrame>
  )
}

export function CertificatesSkeleton() {
  return (
    <SkeletonFrame className='container mx-auto px-6 py-8 space-y-6'>
      <div className='border-b border-slate-200 pb-4 space-y-3'>
        <Bone className='h-8 w-72 max-w-full' />
        <Bone className='h-5 w-96 max-w-full' />
      </div>
      <Bone className='h-24 w-full bg-amber-100/70' />
      <FilterBar selects={0} />
      <TableCard rows={4} cols={4} />
    </SkeletonFrame>
  )
}

export function EbooksSkeleton() {
  return (
    <SkeletonFrame className={`${PAGE} space-y-6`}>
      <NavyBanner compact />
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'>
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className='overflow-hidden'>
            <Bone className='aspect-3/4 w-full rounded-none' />
            <div className='p-5 space-y-3'>
              <Bone className='h-5 w-3/4' />
              <Bone className='h-11 w-full' />
            </div>
          </Card>
        ))}
      </div>
    </SkeletonFrame>
  )
}

export function OrdersSkeleton() {
  return (
    <SkeletonFrame className={`${PAGE} space-y-8`}>
      <Bone className='h-9 w-48' />
      <div className='space-y-4'>
        {Array.from({ length: 3 }, (_, i) => (
          <Card key={i} className='p-6 space-y-4'>
            <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3'>
              <div className='space-y-2'>
                <Bone className='h-6 w-40' />
                <Bone className='h-5 w-28' />
              </div>
              <Bone className='h-8 w-24' />
            </div>
            <div className='space-y-2 border-t border-zinc-100 pt-3'>
              <Bone className='h-5 w-2/3' />
              <Bone className='h-5 w-1/2' />
            </div>
          </Card>
        ))}
      </div>
    </SkeletonFrame>
  )
}

export function PaymentsSkeleton() {
  return (
    <SkeletonFrame className={`${PAGE} space-y-6`}>
      <NavyBanner compact />
      <TableCard rows={5} cols={5} />
    </SkeletonFrame>
  )
}

export function ReviewsSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <NavyBanner className='mb-10' />
      <div className='space-y-6'>
        <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
          <Bone className='h-8 w-44' />
          <Bone className='h-11 w-40' />
        </div>
        <ListCard rows={3} />
      </div>
    </SkeletonFrame>
  )
}

export function NewReviewSkeleton() {
  return (
    <SkeletonFrame className={`${PAGE} space-y-6`}>
      <TitleBlock />
      <ListCard rows={3} avatar />
    </SkeletonFrame>
  )
}

export function ProfileSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <div className='mb-8'>
        <TitleBlock />
      </div>
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        <Card className='p-6 flex flex-col items-center gap-4 self-start'>
          <Bone className='h-32 w-32 rounded-full' />
          <Bone className='h-6 w-40' />
          <Bone className='h-5 w-28' />
        </Card>
        <Card className='lg:col-span-2 p-6 space-y-6'>
          <Bone className='h-7 w-48' />
          <Field />
          <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
            <Field />
            <Field />
          </div>
          <Field />
          <Field />
          <Bone className='h-12 w-40' />
        </Card>
      </div>
    </SkeletonFrame>
  )
}

export function CourseCompleteSkeleton() {
  return (
    <SkeletonFrame className={`${PAGE} space-y-8`}>
      <NavyBanner compact />
      <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
        {Array.from({ length: 3 }, (_, i) => <StatCard key={i} className='p-5' />)}
      </div>
      <Card className='p-5 sm:p-6'>
        <div className='flex flex-col sm:flex-row gap-4'>
          {Array.from({ length: 3 }, (_, i) => <Bone key={i} className='h-10 flex-1' />)}
        </div>
      </Card>
      <Card className='p-6 sm:p-8 space-y-6'>
        <Bone className='h-8 w-56' />
        <Bone className='h-10 w-48' />
        <Field tall />
        <Bone className='h-12 w-44' />
      </Card>
    </SkeletonFrame>
  )
}

export function studentSkeletonFor(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/dashboard'
  if (path === '/dashboard') return <DashboardHomeSkeleton />
  if (/^\/dashboard\/courses\/[^/]+\/complete$/.test(path)) return <CourseCompleteSkeleton />
  if (path.startsWith('/dashboard/courses')) return <MyCoursesSkeleton />
  if (path.startsWith('/dashboard/study-hub')) return <StudyHubSkeleton />
  if (path.startsWith('/dashboard/live-classes')) return <LiveClassesSkeleton />
  if (path.startsWith('/dashboard/certificates')) return <CertificatesSkeleton />
  if (path.startsWith('/dashboard/ebooks')) return <EbooksSkeleton />
  if (path.startsWith('/dashboard/orders')) return <OrdersSkeleton />
  if (path.startsWith('/dashboard/payments')) return <PaymentsSkeleton />
  if (path === '/dashboard/reviews/new') return <NewReviewSkeleton />
  if (path.startsWith('/dashboard/reviews')) return <ReviewsSkeleton />
  if (path.startsWith('/dashboard/profile')) return <ProfileSkeleton />
  return <MyCoursesSkeleton />
}

/**
 * The portal frame (dark sidebar and top bar) shown while the session is
 * checked, with the current page's skeleton inside it.
 */
export function StudentShellSkeleton({ pathname }: { pathname: string }) {
  return (
    <div className='h-screen bg-zinc-50/50 flex font-sans overflow-hidden'>
      <aside className='hidden lg:flex flex-col w-64 bg-[#0A1128] border-r border-[#152347] shrink-0 h-full'>
        <div className='h-20 flex items-center px-6 border-b border-[#152347]'>
          <div className='bg-white px-3 py-1.5 rounded-lg'>
            <Image src='/logo.png' alt='Canadian Nest School' className='h-13 w-auto object-contain' width={170} height={60} priority />
          </div>
        </div>
        <div className='flex-1 px-4 py-3 space-y-2'>
          <Bone tone='dark' className='h-4 w-20 mx-3 mb-3' />
          {Array.from({ length: 10 }, (_, i) => (
            <Bone key={i} tone='dark' className={`h-9 ${i === 0 ? 'w-full' : 'w-5/6'}`} />
          ))}
        </div>
        <div className='p-4 border-t border-[#152347] bg-[#070d20] space-y-4'>
          <div className='flex items-center gap-3'>
            <Bone tone='dark' className='h-10 w-10 rounded-full' />
            <div className='flex-1 space-y-2'>
              <Bone tone='dark' className='h-4 w-28' />
              <Bone tone='dark' className='h-4 w-20' />
            </div>
          </div>
          <Bone tone='dark' className='h-10 w-full' />
        </div>
      </aside>
      <div className='flex-1 flex flex-col min-w-0 h-full overflow-hidden'>
        <header className='h-20 bg-white/80 border-b border-zinc-200/60 px-6 flex items-center justify-between shrink-0'>
          <div className='flex items-center gap-3 lg:hidden'>
            <Bone className='h-10 w-10' />
            <Image src='/logo.png' alt='Canadian Nest School' className='h-9 sm:h-11 w-auto object-contain' width={100} height={100} priority />
          </div>
          <Bone className='hidden lg:block h-11 w-80' />
          <div className='flex items-center gap-4'>
            <Bone className='hidden sm:block h-10 w-36' />
            <Bone className='h-10 w-10' />
            <Bone className='h-10 w-10 rounded-full' />
          </div>
        </header>
        <div className='flex-1 overflow-y-auto'>{studentSkeletonFor(pathname)}</div>
      </div>
    </div>
  )
}
