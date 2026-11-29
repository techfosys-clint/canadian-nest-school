'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Lightbox, { type ControllerRef } from 'yet-another-react-lightbox'
import Counter from 'yet-another-react-lightbox/plugins/counter'
import Fullscreen from 'yet-another-react-lightbox/plugins/fullscreen'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import 'yet-another-react-lightbox/styles.css'
import 'yet-another-react-lightbox/plugins/counter.css'

/**
 * Full-screen eBook reader (Yet Another React Lightbox).
 * Pages are per-student watermarked images; there is no PDF in the browser,
 * and the library's download/share add-ons are deliberately not used.
 */
export default function EbookReaderClient({
  id,
  title,
  total,
  startPage,
}: {
  id: string
  title: string
  total: number
  startPage: number
}) {
  const router = useRouter()
  const controller = useRef<ControllerRef>(null)
  const [index, setIndex] = useState(startPage - 1)
  const [jump, setJump] = useState(String(startPage))
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const slides = useMemo(
    () =>
      Array.from({ length: total }, (_, i) => ({
        src: `/api/ebooks/${id}/${i + 1}`,
        alt: `Page ${i + 1} of ${title}`,
      })),
    [id, title, total],
  )

  // Remember the page (URL + server, debounced) so the student can resume.
  const onView = useCallback(
    (current: number) => {
      setIndex(current)
      setJump(String(current + 1))
      window.history.replaceState(null, '', `?page=${current + 1}`)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        fetch(`/api/ebooks/${id}/progress`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ page: current + 1 }),
          keepalive: true,
        }).catch(() => {})
      }, 800)
    },
    [id],
  )

  // Save and print shortcuts do nothing inside the reader.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if ((event.ctrlKey || event.metaKey) && (key === 's' || key === 'p')) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const goToPage = (value: string) => {
    const page = Number(value)
    if (!Number.isSafeInteger(page) || page < 1 || page > total) {
      setJump(String(index + 1))
      return
    }
    // Move the carousel directly to the requested page.
    if (page - 1 !== index) setIndex(page - 1)
  }

  const goToPageBox = (
    <form
      key='go-to-page'
      className='ebook-goto'
      onSubmit={(e) => {
        e.preventDefault()
        goToPage(jump)
      }}
    >
      <label htmlFor='ebook-goto-input'>Go to page</label>
      <input
        id='ebook-goto-input'
        type='number'
        inputMode='numeric'
        min={1}
        max={total}
        value={jump}
        onChange={(e) => setJump(e.target.value)}
        onBlur={() => goToPage(jump)}
      />
    </form>
  )

  return (
    <div className='ebook-reader'>
      <style>{`
        @media print { .ebook-reader, .yarl__portal { display: none !important; } }
        .yarl__root { --yarl__color_backdrop: #0b1020; }
        .yarl__slide_image { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; background: #fff; border-radius: 4px; }
        .ebook-title { position: absolute; top: 0; left: 0; right: 0; padding: 14px 120px 14px 16px; color: #e5e7eb; font-size: 16px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; z-index: 1; }
        .ebook-goto { display: flex; align-items: center; gap: 8px; color: #e5e7eb; font-size: 16px; margin-right: 8px; }
        .ebook-goto label { white-space: nowrap; }
        .ebook-goto input { width: 72px; padding: 6px 8px; border-radius: 8px; border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.08); color: #fff; font-size: 16px; text-align: center; }
        @media (max-width: 640px) { .ebook-goto label { display: none; } .ebook-goto input { width: 56px; } .ebook-title { display: none; } }
        .yarl__counter { font-size: 16px; }
      `}</style>

      <Lightbox
        open
        close={() => router.push('/dashboard/ebooks')}
        index={index}
        slides={slides}
        plugins={[Zoom, Counter, Fullscreen]}
        carousel={{ finite: true, preload: 2, padding: '16px', imageFit: 'contain' }}
        controller={{ ref: controller, closeOnBackdropClick: false, closeOnPullDown: false, closeOnPullUp: false }}
        zoom={{ maxZoomPixelRatio: 2, scrollToZoom: true, doubleClickMaxStops: 2 }}
        counter={{ separator: ' of ', container: { style: { top: 'auto', bottom: 0, left: 0, right: 0, textAlign: 'center' } } }}
        toolbar={{ buttons: [goToPageBox, 'zoom', 'fullscreen', 'close'] }}
        labels={{ Close: 'Close reader', Previous: 'Previous page', Next: 'Next page' }}
        on={{ view: ({ index: current }) => onView(current) }}
        render={{
          controls: () => <div className='ebook-title'>{title}</div>,
        }}
        styles={{ container: { backgroundColor: '#0b1020' } }}
        className='ebook-lightbox'
      />

      <noscript>JavaScript is required to read this eBook.</noscript>
      <ImageGuard />
    </div>
  )
}

/** Blocks right-click and dragging on page images inside the reader. */
function ImageGuard() {
  useEffect(() => {
    const block = (event: Event) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('.yarl__root')) event.preventDefault()
    }
    document.addEventListener('contextmenu', block)
    document.addEventListener('dragstart', block)
    return () => {
      document.removeEventListener('contextmenu', block)
      document.removeEventListener('dragstart', block)
    }
  }, [])
  return null
}
