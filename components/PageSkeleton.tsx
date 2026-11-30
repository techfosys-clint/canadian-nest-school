/**
 * Placeholder shown by the route `loading.tsx` files while the next page
 * loads, so a click gets an immediate response. It also lets Next.js
 * prefetch pages ahead of the click (dynamic pages are only prefetched up
 * to the nearest loading boundary).
 */

function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />
}

function Status() {
  return <span className='sr-only'>Loading…</span>
}

/** Public pages: page heading followed by a grid of cards. */
export function PublicPageSkeleton() {
  return (
    <div role='status' aria-live='polite' className='relative flex-1'>
      <Status />
      <section className='bg-[#f8fafc] py-12'>
        <div className='container mx-auto px-4'>
          <Block className='h-10 w-2/3 max-w-[28rem]' />
          <Block className='mt-4 h-5 w-full max-w-[36rem]' />
          <Block className='mt-2 h-5 w-5/6 max-w-[30rem]' />
        </div>
      </section>
      <section className='bg-white py-12'>
        <div className='container mx-auto grid gap-6 px-4 sm:grid-cols-2 lg:grid-cols-3'>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className='rounded-lg border border-slate-100 p-4'>
              <Block className='aspect-video w-full' />
              <Block className='mt-4 h-6 w-3/4' />
              <Block className='mt-3 h-5 w-1/2' />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/** Dashboard and admin pages: title, a row of stat cards and a list. */
export function PanelPageSkeleton() {
  return (
    <div role='status' aria-live='polite' className='relative p-6'>
      <Status />
      <Block className='h-8 w-64' />
      <Block className='mt-3 h-5 w-96 max-w-full' />
      <div className='mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className='rounded-lg border border-slate-200/80 bg-white p-5'>
            <Block className='h-5 w-24' />
            <Block className='mt-4 h-8 w-16' />
          </div>
        ))}
      </div>
      <div className='mt-8 space-y-3 rounded-lg border border-slate-200/80 bg-white p-5'>
        {Array.from({ length: 6 }, (_, i) => (
          <Block key={i} className='h-12 w-full' />
        ))}
      </div>
    </div>
  )
}
