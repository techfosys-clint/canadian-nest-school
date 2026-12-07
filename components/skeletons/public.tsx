/**
 * Skeletons for the public site. The navbar is fixed and stays visible while
 * a page loads, so each skeleton keeps the same top padding as its page.
 */
import { stripLocalePrefix } from '@/lib/i18n/path'
import { Bone, Card, Field, SkeletonFrame } from './primitives'

/** Grid course card from the courses list and home page. */
function CourseCard() {
  return (
    <div className='bg-white rounded-lg overflow-hidden border border-[#E61C24]/15 flex flex-col w-full'>
      <Bone className='aspect-video w-full rounded-none' />
      <div className='p-5 space-y-4'>
        <div className='flex gap-4'>
          <Bone className='h-5 w-20' />
          <Bone className='h-5 w-20' />
        </div>
        <Bone className='h-6 w-5/6' />
        <Bone className='h-6 w-1/2' />
        <div className='flex items-center justify-between pt-3 border-t border-zinc-100'>
          <Bone className='h-7 w-24' />
          <Bone className='h-10 w-32' />
        </div>
      </div>
    </div>
  )
}

export function HomeSkeleton() {
  return (
    <SkeletonFrame>
      <section className='w-full min-h-[96vh] pt-36 md:pt-44 pb-12'>
        <div className='container mx-auto px-6 flex flex-col items-center gap-5'>
          <Bone className='h-9 w-56' />
          <Bone className='h-12 md:h-16 w-full max-w-3xl' />
          <Bone className='h-12 md:h-16 w-2/3 max-w-xl' />
          <Bone className='h-6 w-full max-w-2xl mt-2' />
          <div className='flex gap-4 mt-4'>
            <Bone className='h-12 w-40' />
            <Bone className='h-12 w-40' />
          </div>
          <Bone className='h-64 md:h-80 w-full max-w-4xl mt-8' />
        </div>
      </section>
    </SkeletonFrame>
  )
}

export function CoursesListSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen pt-22 pb-20'>
      <Bone className='w-full aspect-video rounded-none' />
      <div className='container mx-auto px-6 py-8'>
        <div className='flex flex-col lg:flex-row gap-8 items-start mt-4'>
          <aside className='hidden lg:block w-72 shrink-0 space-y-6'>
            <Card className='p-6 space-y-4 border-none shadow-sm'>
              <Bone className='h-7 w-44' />
              {Array.from({ length: 6 }, (_, i) => <Bone key={i} className='h-10 w-full' />)}
            </Card>
            <Card className='p-6 space-y-4 border-none shadow-sm'>
              <Bone className='h-7 w-32' />
              {Array.from({ length: 4 }, (_, i) => <Bone key={i} className='h-6 w-3/4' />)}
            </Card>
          </aside>
          <div className='flex-1 w-full space-y-6'>
            <div className='flex flex-col sm:flex-row gap-4 justify-between'>
              <Bone className='h-8 w-48' />
              <Bone className='h-12 w-full sm:w-80' />
            </div>
            <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6'>
              {Array.from({ length: 6 }, (_, i) => <CourseCard key={i} />)}
            </div>
          </div>
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function CourseDetailSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen pt-22 pb-20'>
      <div className='border-b border-zinc-200/80 bg-[#F5F3FF]'>
        <div className='container mx-auto px-6 py-4 flex gap-3'>
          <Bone className='h-5 w-16' />
          <Bone className='h-5 w-20' />
          <Bone className='h-5 w-40' />
        </div>
      </div>
      <div className='bg-[#0A163A]'>
        <div className='container mx-auto px-6 py-16 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12'>
          <div className='lg:col-span-8 space-y-6'>
            <Bone tone='dark' className='h-8 w-36' />
            <Bone tone='dark' className='h-10 md:h-12 w-full' />
            <Bone tone='dark' className='h-10 md:h-12 w-2/3' />
            <Bone tone='dark' className='h-6 w-full max-w-2xl' />
            <div className='flex flex-wrap gap-6 pt-2'>
              {Array.from({ length: 3 }, (_, i) => <Bone key={i} tone='dark' className='h-6 w-28' />)}
            </div>
          </div>
        </div>
      </div>
      <div className='container mx-auto px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-12'>
        <div className='lg:col-span-8 space-y-6 order-2 lg:order-1'>
          <Bone className='h-8 w-56' />
          <Card className='p-6 grid grid-cols-1 sm:grid-cols-2 gap-4'>
            {Array.from({ length: 6 }, (_, i) => <Bone key={i} className='h-6 w-full' />)}
          </Card>
          <Bone className='h-8 w-44' />
          {Array.from({ length: 4 }, (_, i) => <Bone key={i} className='h-14 w-full' />)}
        </div>
        <div className='lg:col-span-4 order-1 lg:order-2'>
          <Card className='overflow-hidden lg:-mt-80'>
            <Bone className='aspect-video w-full rounded-none hidden lg:block' />
            <div className='p-6 space-y-4'>
              <Bone className='h-9 w-32' />
              <Bone className='h-12 w-full' />
              {Array.from({ length: 4 }, (_, i) => <Bone key={i} className='h-5 w-3/4' />)}
            </div>
          </Card>
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function CoursePlayerSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen bg-slate-50 pb-16'>
      <div className='bg-white border-b border-slate-200'>
        <div className='container mx-auto px-6 py-4 flex items-center justify-between gap-4'>
          <div className='flex items-center gap-4'>
            <Bone className='h-10 w-10' />
            <div className='space-y-2'>
              <Bone className='h-5 w-24' />
              <Bone className='h-6 w-64' />
            </div>
          </div>
          <Bone className='hidden md:block h-10 w-48' />
        </div>
      </div>
      <div className='container mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start'>
        <div className='lg:col-span-8 space-y-6'>
          <div className='aspect-video w-full rounded-lg bg-slate-900' />
          <Card className='p-6 space-y-3'>
            <Bone className='h-7 w-2/3' />
            <Bone className='h-5 w-full' />
            <Bone className='h-5 w-1/2' />
          </Card>
        </div>
        <Card className='lg:col-span-4 p-5 space-y-3'>
          <Bone className='h-6 w-40' />
          {Array.from({ length: 8 }, (_, i) => <Bone key={i} className='h-12 w-full' />)}
        </Card>
      </div>
    </SkeletonFrame>
  )
}

export function BlogListSkeleton() {
  return (
    <SkeletonFrame>
      <section className='w-full bg-[#f8fafc] border-b border-zinc-200/80 pt-28 pb-16'>
        <div className='container mx-auto px-6 flex flex-col items-center gap-5'>
          <Bone className='h-8 w-32' />
          <Bone className='h-12 w-full max-w-2xl' />
          <Bone className='h-6 w-full max-w-xl' />
          <Bone className='h-12 w-full max-w-xl mt-2' />
        </div>
      </section>
      <section className='w-full bg-white py-16'>
        <div className='container mx-auto px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8'>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className='space-y-4'>
              <Bone className='aspect-16/10 w-full' />
              <Bone className='h-5 w-32' />
              <Bone className='h-7 w-5/6' />
              <Bone className='h-5 w-full' />
            </div>
          ))}
        </div>
      </section>
    </SkeletonFrame>
  )
}

export function BlogDetailSkeleton() {
  return (
    <SkeletonFrame>
      <section className='w-full bg-[#f8fafc] border-b border-zinc-200/80 pt-28 pb-16'>
        <div className='container mx-auto px-6'>
          <div className='max-w-4xl space-y-6'>
            <Bone className='h-8 w-32' />
            <Bone className='h-12 w-full' />
            <Bone className='h-12 w-2/3' />
            <div className='flex gap-6'>
              <Bone className='h-6 w-36' />
              <Bone className='h-6 w-28' />
            </div>
          </div>
        </div>
      </section>
      <section className='w-full bg-white py-16'>
        <div className='container mx-auto px-6'>
          <Bone className='aspect-21/9 w-full mb-16' />
          <div className='grid grid-cols-1 lg:grid-cols-12 gap-12'>
            <div className='lg:col-span-8 space-y-4'>
              {Array.from({ length: 8 }, (_, i) => <Bone key={i} className={`h-5 ${i % 4 === 3 ? 'w-2/3' : 'w-full'}`} />)}
            </div>
            <div className='lg:col-span-4 space-y-4'>
              {Array.from({ length: 3 }, (_, i) => <Bone key={i} className='h-24 w-full' />)}
            </div>
          </div>
        </div>
      </section>
    </SkeletonFrame>
  )
}

export function ShopSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen pt-22'>
      <section className='w-full bg-[#f8fafc] py-12'>
        <div className='container mx-auto px-6 space-y-8'>
          <div className='flex flex-col md:flex-row gap-4 justify-between'>
            <Bone className='h-12 w-full md:max-w-md' />
            <div className='flex gap-3'>
              {Array.from({ length: 4 }, (_, i) => <Bone key={i} className='h-11 w-24' />)}
            </div>
          </div>
          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className='bg-white rounded-lg border border-[#E61C24]/15 overflow-hidden'>
                <Bone className='aspect-3/4 w-full rounded-none' />
                <div className='p-5 space-y-3'>
                  <Bone className='h-5 w-5/6' />
                  <Bone className='h-5 w-1/2' />
                  <Bone className='h-7 w-24' />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </SkeletonFrame>
  )
}

export function ProductDetailSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen bg-zinc-50/50 pt-28 pb-16'>
      <div className='container mx-auto px-6'>
        <Bone className='h-6 w-36 mb-8' />
        <div className='grid grid-cols-1 lg:grid-cols-12 gap-10 items-start'>
          <div className='lg:col-span-5 space-y-3'>
            <Bone className='aspect-3/4 w-full' />
            <div className='grid grid-cols-4 gap-2'>
              {Array.from({ length: 4 }, (_, i) => <Bone key={i} className='aspect-square w-full' />)}
            </div>
          </div>
          <div className='lg:col-span-7 space-y-6'>
            <Bone className='h-6 w-28' />
            <Bone className='h-10 w-full' />
            <Bone className='h-6 w-48' />
            <Card className='p-6 space-y-5'>
              <Bone className='h-9 w-36' />
              <Bone className='h-12 w-full' />
              <Bone className='h-12 w-full' />
            </Card>
            <Card className='p-6 space-y-3'>
              {Array.from({ length: 5 }, (_, i) => <Bone key={i} className='h-5 w-full' />)}
            </Card>
          </div>
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function InstructorsSkeleton() {
  return (
    <SkeletonFrame className='container mx-auto px-6 pt-36 pb-24 space-y-12'>
      <div className='flex flex-col items-center gap-5'>
        <Bone className='h-8 w-36' />
        <Bone className='h-12 w-full max-w-2xl' />
        <Bone className='h-6 w-full max-w-xl' />
      </div>
      <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 md:gap-8'>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className='bg-white rounded-lg p-3 border border-zinc-100'>
            <Bone className='aspect-4/5 w-full' />
            <div className='py-5 flex flex-col items-center gap-2'>
              <Bone className='h-6 w-36' />
              <Bone className='h-5 w-24' />
            </div>
          </div>
        ))}
      </div>
    </SkeletonFrame>
  )
}

export function CheckoutSkeleton() {
  return (
    <SkeletonFrame className='bg-white pt-28 pb-12'>
      <div className='container mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-start'>
        <div className='space-y-6'>
          <Bone className='h-9 w-56' />
          <Card className='p-6 space-y-5'>
            <Field />
            <Field />
            <Bone className='h-24 w-full' />
          </Card>
        </div>
        <Card className='p-6 space-y-5'>
          <div className='flex gap-4'>
            <Bone className='h-20 w-32 shrink-0' />
            <div className='flex-1 space-y-2'>
              <Bone className='h-6 w-full' />
              <Bone className='h-5 w-1/2' />
            </div>
          </div>
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className='flex justify-between'>
              <Bone className='h-5 w-32' />
              <Bone className='h-5 w-20' />
            </div>
          ))}
          <Bone className='h-14 w-full' />
        </Card>
      </div>
    </SkeletonFrame>
  )
}

export function CartSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen bg-[#f8fafc] pt-28 pb-16'>
      <div className='container mx-auto px-6'>
        <div className='max-w-4xl mx-auto space-y-6'>
          <Bone className='h-9 w-48' />
          {Array.from({ length: 3 }, (_, i) => (
            <Card key={i} className='p-5 flex gap-4 items-center'>
              <Bone className='h-24 w-20 shrink-0' />
              <div className='flex-1 space-y-2'>
                <Bone className='h-6 w-2/3' />
                <Bone className='h-5 w-24' />
              </div>
              <Bone className='h-10 w-28' />
            </Card>
          ))}
          <Card className='p-6 flex items-center justify-between'>
            <Bone className='h-7 w-40' />
            <Bone className='h-12 w-44' />
          </Card>
        </div>
      </div>
    </SkeletonFrame>
  )
}

export function AuthSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen pt-28 pb-16 flex justify-center px-6'>
      <Card className='w-full max-w-md p-8 space-y-6 self-start'>
        <Bone className='h-9 w-48 mx-auto' />
        <Bone className='h-5 w-64 mx-auto' />
        <Field />
        <Field />
        <Bone className='h-12 w-full' />
      </Card>
    </SkeletonFrame>
  )
}

/** About, contact and policy pages: heading and paragraphs. */
export function TextPageSkeleton() {
  return (
    <SkeletonFrame className='min-h-screen bg-[#f8fafc] pt-28 pb-20'>
      <div className='container mx-auto px-6 space-y-8'>
        <div className='space-y-4'>
          <Bone className='h-8 w-32' />
          <Bone className='h-12 w-full max-w-2xl' />
          <Bone className='h-6 w-full max-w-xl' />
        </div>
        <Card className='p-8 space-y-4'>
          {Array.from({ length: 10 }, (_, i) => <Bone key={i} className={`h-5 ${i % 5 === 4 ? 'w-1/2' : 'w-full'}`} />)}
        </Card>
      </div>
    </SkeletonFrame>
  )
}

export function publicSkeletonFor(pathname: string) {
  const path = stripLocalePrefix(pathname).replace(/\/+$/, '') || '/'
  if (path === '/') return <HomeSkeleton />
  if (path === '/courses') return <CoursesListSkeleton />
  if (/^\/courses\/[^/]+\/watch$/.test(path)) return <CoursePlayerSkeleton />
  if (path.startsWith('/courses/')) return <CourseDetailSkeleton />
  if (path === '/blogs') return <BlogListSkeleton />
  if (path.startsWith('/blogs/')) return <BlogDetailSkeleton />
  if (path === '/shop') return <ShopSkeleton />
  if (path === '/shop/cart') return <CartSkeleton />
  if (path.startsWith('/shop-checkout') || path.startsWith('/checkout')) return <CheckoutSkeleton />
  if (path.startsWith('/shop/order')) return <TextPageSkeleton />
  if (path.startsWith('/shop/')) return <ProductDetailSkeleton />
  if (path === '/instructors') return <InstructorsSkeleton />
  if (['/login', '/register', '/forgot-password', '/reset-password'].includes(path)) return <AuthSkeleton />
  return <TextPageSkeleton />
}
