'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { FiArrowLeft, FiChevronLeft, FiChevronRight } from 'react-icons/fi'

export default function EbookReaderClient({
  id,
  title,
  total,
  current,
}: {
  id: string
  title: string
  total: number
  current: number
}) {
  const router = useRouter()
  const [jump, setJump] = useState(String(current))
  const [failed, setFailed] = useState<string | null>(null)

  useEffect(() => {
    setJump(String(current))
    setFailed(null)
  }, [current])

  const goTo = useCallback(
    (page: number) => {
      if (!Number.isSafeInteger(page) || page < 1 || page > total || page === current) return
      router.replace(`?page=${page}`, { scroll: false })
    },
    [router, total, current],
  )

  // Arrow keys turn pages; save and print shortcuts do nothing here.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && ['INPUT', 'TEXTAREA'].includes(target.tagName)
      if (!typing && event.key === 'ArrowRight') goTo(current + 1)
      if (!typing && event.key === 'ArrowLeft') goTo(current - 1)
      const key = event.key.toLowerCase()
      if ((event.ctrlKey || event.metaKey) && (key === 's' || key === 'p')) {
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goTo, current])

  // Preload the next page so turning pages feels instant.
  useEffect(() => {
    if (current < total) {
      const img = new Image()
      img.src = `/api/ebooks/${id}/${current + 1}`
    }
  }, [id, current, total])

  const button =
    'inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-base font-semibold text-zinc-700 transition-colors hover:border-[#E61C24]/40 hover:text-[#E61C24] disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <main
      className='ebook-reader container mx-auto px-4 py-8 select-none'
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Printing the reader prints nothing. */}
      <style>{'@media print { .ebook-reader { display: none !important; } }'}</style>

      <Link
        href='/dashboard/orders'
        className='inline-flex items-center gap-2 text-base font-semibold text-zinc-500 hover:text-[#E61C24]'
      >
        <FiArrowLeft aria-hidden='true' /> Back to My Orders
      </Link>

      <h1 className='mt-3 text-2xl font-bold text-zinc-900'>{title}</h1>

      <nav
        className='sticky top-0 z-10 my-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white/95 p-3 backdrop-blur'
        aria-label='Reader pages'
      >
        <button type='button' className={button} onClick={() => goTo(current - 1)} disabled={current <= 1}>
          <FiChevronLeft aria-hidden='true' /> Previous
        </button>

        <form
          className='flex items-center gap-2 text-base font-semibold text-zinc-600'
          onSubmit={(e) => {
            e.preventDefault()
            goTo(Number(jump))
          }}
        >
          <label htmlFor='ebook-page'>Page</label>
          <input
            id='ebook-page'
            type='number'
            inputMode='numeric'
            min={1}
            max={total}
            value={jump}
            onChange={(e) => setJump(e.target.value)}
            onBlur={() => goTo(Number(jump))}
            className='w-20 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-center text-base font-semibold text-zinc-800 outline-none focus:border-[#E61C24]/60'
          />
          <span>of {total}</span>
        </form>

        <button type='button' className={button} onClick={() => goTo(current + 1)} disabled={current >= total}>
          Next <FiChevronRight aria-hidden='true' />
        </button>
      </nav>

      {failed ? (
        <div role='alert' className='rounded-lg border border-rose-200 bg-rose-50 p-6 text-center text-base font-semibold text-rose-700'>
          {failed}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- per-student watermarked image, never cached
        <img
          key={current}
          src={`/api/ebooks/${id}/${current}`}
          alt={`Page ${current} of ${title}`}
          draggable={false}
          onError={() =>
            setFailed('This page could not be loaded. You may have reached the hourly page limit; please try again later.')
          }
          className='mx-auto h-auto w-full max-w-4xl select-none rounded-lg border border-zinc-200 bg-white'
          style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as React.CSSProperties}
        />
      )}

      <p className='mt-4 text-center text-base text-zinc-500'>
        Use the arrow keys or the buttons to turn pages. This copy is licensed to you; each page carries your name.
      </p>
    </main>
  )
}
