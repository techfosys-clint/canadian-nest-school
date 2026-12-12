/**
 * Skeletons for the admin and instructor console (/admin/*). Most console
 * pages share one shape: a title row, optional stat cards, a filter bar and
 * a table. Forms, the overview and attendance have their own.
 */
import Image from 'next/image'
import { Bone, Card, Field, FilterBar, ListCard, SkeletonFrame, StatCard, TableCard, TitleBlock } from './primitives'

const PAGE = 'container mx-auto px-6 py-8 space-y-6'

export function AdminOverviewSkeleton() {
  return (
    <SkeletonFrame className='container mx-auto px-6 py-8 space-y-8'>
      <TitleBlock />
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5'>
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className='p-6 space-y-3'>
            <div className='flex items-center justify-between'>
              <Bone className='h-5 w-24' />
              <Bone className='h-10 w-10' />
            </div>
            <Bone className='h-8 w-28' />
            <Bone className='h-4 w-32' />
          </Card>
        ))}
      </div>
      <div className='grid grid-cols-1 lg:grid-cols-12 gap-6'>
        <Card className='lg:col-span-8 p-5 space-y-4'>
          <div className='flex items-center justify-between'>
            <Bone className='h-6 w-36' />
            <Bone className='h-9 w-28' />
          </div>
          <Bone className='h-64 w-full' />
        </Card>
        <Card className='lg:col-span-4 p-5 space-y-4'>
          <Bone className='h-6 w-32' />
          {Array.from({ length: 5 }, (_, i) => <Bone key={i} className='h-12 w-full' />)}
        </Card>
      </div>
      <div className='grid grid-cols-1 lg:grid-cols-12 gap-6'>
        <div className='lg:col-span-8'>
          <TableCard rows={5} cols={4} title />
        </div>
        <Card className='lg:col-span-4 p-5 space-y-4'>
          <Bone className='h-6 w-32' />
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className='flex items-center gap-3'>
              <Bone className='h-10 w-10 rounded-full' />
              <div className='flex-1 space-y-2'>
                <Bone className='h-4 w-3/4' />
                <Bone className='h-4 w-1/2' />
              </div>
            </div>
          ))}
        </Card>
      </div>
    </SkeletonFrame>
  )
}

/** Title, optional stat row, filter bar and data table. */
export function AdminTableSkeleton({ stats = 0, cols = 5 }: { stats?: number; cols?: number }) {
  const statCols = stats === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
  return (
    <SkeletonFrame className={PAGE}>
      <TitleBlock action />
      {stats > 0 && (
        <div className={`grid grid-cols-1 ${statCols} gap-5`}>
          {Array.from({ length: stats }, (_, i) => <StatCard key={i} />)}
        </div>
      )}
      <FilterBar />
      <TableCard rows={8} cols={cols} />
    </SkeletonFrame>
  )
}

/** Title, optional stat row, filter bar and a list of review cards. */
export function AdminReviewListSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <TitleBlock />
      <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
        {Array.from({ length: 3 }, (_, i) => <StatCard key={i} />)}
      </div>
      <FilterBar />
      <ListCard rows={4} avatar />
    </SkeletonFrame>
  )
}

export function AdminFormSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <TitleBlock action />
      <Card className='p-6 md:p-8 space-y-6'>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
          <Field />
          <Field />
          <Field />
          <Field />
        </div>
        <Field tall />
        <Field />
        <div className='flex justify-end gap-3 pt-2'>
          <Bone className='h-12 w-28' />
          <Bone className='h-12 w-40' />
        </div>
      </Card>
    </SkeletonFrame>
  )
}

export function AdminMediaSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <TitleBlock action />
      <FilterBar selects={1} />
      <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4'>
        {Array.from({ length: 12 }, (_, i) => <Bone key={i} className='aspect-square w-full' />)}
      </div>
    </SkeletonFrame>
  )
}

export function AdminAttendanceSkeleton() {
  return (
    <SkeletonFrame className='container mx-auto px-6 py-8 pb-16 space-y-8'>
      <TitleBlock />
      <div className='flex gap-3'>
        <Bone className='h-11 w-40' />
        <Bone className='h-11 w-40' />
      </div>
      <div className='grid grid-cols-1 lg:grid-cols-4 gap-8'>
        <div className='space-y-6 lg:col-span-1'>
          <Card className='p-5 space-y-4'>
            <Bone className='h-5 w-32' />
            <Bone className='h-12 w-full' />
          </Card>
          <Card className='p-5 space-y-5'>
            <Bone className='h-5 w-28' />
            <div className='grid grid-cols-2 gap-4'>
              <Bone className='h-16 w-full' />
              <Bone className='h-16 w-full' />
            </div>
          </Card>
        </div>
        <div className='lg:col-span-3'>
          <TableCard rows={8} cols={3} title />
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function AdminProfileSkeleton() {
  return (
    <SkeletonFrame className={PAGE}>
      <TitleBlock />
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-8'>
        <Card className='p-6 flex flex-col items-center gap-4 self-start'>
          <Bone className='h-28 w-28 rounded-full' />
          <Bone className='h-6 w-40' />
          <Bone className='h-5 w-28' />
        </Card>
        <Card className='lg:col-span-2 p-6 space-y-6'>
          <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
            <Field />
            <Field />
            <Field />
            <Field />
          </div>
          <Bone className='h-12 w-40' />
        </Card>
      </div>
    </SkeletonFrame>
  )
}

/** Sign-in style card for the public console routes. */
export function AdminAuthSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen bg-slate-50 flex items-center justify-center p-6'>
      <Card className='w-full max-w-md p-8 space-y-6'>
        <Bone className='h-12 w-40 mx-auto' />
        <Field />
        <Field />
        <Bone className='h-12 w-full' />
      </Card>
    </SkeletonFrame>
  )
}

export function adminSkeletonFor(pathname: string) {
  const path = pathname.replace(/\/+$/, '') || '/admin'
  if (path === '/admin') return <AdminOverviewSkeleton />
  if (path === '/admin/login' || path.startsWith('/admin/super-admin')) return <AdminAuthSkeleton />
  if (/\/(new|edit|create|upload)$/.test(path) || path === '/admin/sms-reminders') return <AdminFormSkeleton />
  if (path.startsWith('/admin/attendance')) return <AdminAttendanceSkeleton />
  if (path.startsWith('/admin/my-reviews')) return <AdminReviewListSkeleton />
  if (path.startsWith('/admin/my-profile') || /^\/admin\/users-db\/[^/]+$/.test(path)) return <AdminProfileSkeleton />
  if (path === '/admin/media') return <AdminMediaSkeleton />
  if (path.startsWith('/admin/enrollments')) return <AdminTableSkeleton stats={4} cols={6} />
  if (path === '/admin/blogs' || path === '/admin/reviews') return <AdminTableSkeleton stats={3} />
  return <AdminTableSkeleton />
}

/** The console frame (white sidebar and top bar) with the page skeleton inside. */
export function AdminShellSkeleton({ pathname }: { pathname: string }) {
  if (pathname === '/admin/login' || pathname.startsWith('/admin/super-admin')) {
    return <AdminAuthSkeleton />
  }
  return (
    <div className='h-screen bg-slate-50 flex font-sans overflow-hidden'>
      <aside className='hidden lg:flex flex-col w-60 bg-white border-r border-slate-200 shrink-0 h-full'>
        <div className='h-16 flex items-center px-5 border-b border-slate-200 shrink-0'>
          <Image src='/logo.png' alt='Canadian Nest School' className='h-12 w-auto object-contain' width={100} height={100} priority />
        </div>
        <div className='flex-1 px-3 py-3 space-y-2'>
          {Array.from({ length: 14 }, (_, i) => (
            <Bone key={i} className={`h-9 ${i % 5 === 0 ? 'w-1/2 mt-3' : 'w-full'}`} />
          ))}
        </div>
      </aside>
      <div className='flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-slate-50'>
        <header className='h-16 bg-white/80 border-b border-slate-200/80 px-6 flex items-center justify-between shrink-0'>
          <div className='flex items-center gap-3 lg:hidden'>
            <Bone className='h-10 w-10' />
            <Image src='/logo.png' alt='Canadian Nest School' className='h-10 w-auto object-contain' width={100} height={100} priority />
          </div>
          <Bone className='hidden lg:block h-6 w-48' />
          <div className='flex items-center gap-4'>
            <Bone className='hidden sm:block h-9 w-28' />
            <Bone className='h-9 w-9 rounded-full' />
          </div>
        </header>
        <div className='flex-1 overflow-y-auto'>{adminSkeletonFor(pathname)}</div>
      </div>
    </div>
  )
}
