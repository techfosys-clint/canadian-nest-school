/**
 * Building blocks for page skeletons.
 *
 * Every page skeleton copies the real page's container, grid and card sizes,
 * so the swap from skeleton to content does not shift the layout. Navy
 * banners stay navy while loading: the page is recognisable at once.
 */
import type { ReactNode } from 'react'

type BoneProps = { className?: string; tone?: 'light' | 'dark' }

/** One placeholder shape. `dark` is for bones that sit on the navy banner. */
export function Bone({ className = '', tone = 'light' }: BoneProps) {
  const color = /\bbg-/.test(className) ? '' : tone === 'dark' ? 'bg-white/10' : 'bg-slate-200/80'
  const radius = /\brounded-/.test(className) ? '' : 'rounded-lg'
  return <div aria-hidden='true' className={`motion-safe:animate-pulse ${radius} ${color} ${className}`} />
}

/** Wraps a skeleton so screen readers hear one "Loading" message. */
export function SkeletonFrame({ children, className = '', label = 'Loading…' }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div role='status' aria-live='polite' aria-busy='true' className={className}>
      <span className='sr-only'>{label}</span>
      {children}
    </div>
  )
}

/** Card surface shared by dashboard and admin skeletons. */
export function Card({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <div className={`bg-white border border-zinc-200/80 rounded-lg ${className}`}>{children}</div>
}

/** The navy page banner used across the student portal. */
export function NavyBanner({ compact = false, stats = 0, className = '' }: { compact?: boolean; stats?: number; className?: string }) {
  return (
    <div className={`w-full bg-[#0A163A] rounded-lg ${compact ? 'p-8 md:p-10' : 'p-8 md:p-12'} border border-zinc-800/20 ${className}`}>
      <div className='flex flex-col gap-8 md:flex-row md:items-end md:justify-between'>
        <div className='max-w-2xl flex-1'>
          <div className='h-9 w-32 rounded-lg bg-[#E61C24]/20 border border-[#E61C24]/30 mb-5' />
          <Bone tone='dark' className='h-9 md:h-10 w-3/4 mb-4' />
          <Bone tone='dark' className='h-5 w-full max-w-md' />
          <Bone tone='dark' className='h-5 w-2/3 max-w-sm mt-2' />
        </div>
        {stats > 0 && (
          <div className='flex gap-3'>
            {Array.from({ length: stats }, (_, i) => (
              <div key={i} className='bg-white/5 border border-white/10 rounded-lg px-5 py-4 min-w-[90px] space-y-2'>
                <Bone tone='dark' className='h-7 w-10 mx-auto' />
                <Bone tone='dark' className='h-4 w-14 mx-auto' />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** Plain page title with a one-line description underneath. */
export function TitleBlock({ action = false, className = '' }: { action?: boolean; className?: string }) {
  return (
    <div className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className='space-y-3 flex-1'>
        <Bone className='h-8 w-64 max-w-full' />
        <Bone className='h-5 w-96 max-w-full' />
      </div>
      {action && <Bone className='h-11 w-44 shrink-0' />}
    </div>
  )
}

/** Stat card: icon square on the left, label and value on the right. */
export function StatCard({ className = '' }: { className?: string }) {
  return (
    <Card className={`p-6 flex items-center gap-5 ${className}`}>
      <Bone className='h-12 w-12 shrink-0' />
      <div className='flex-1 space-y-2'>
        <Bone className='h-5 w-28' />
        <Bone className='h-7 w-16' />
      </div>
    </Card>
  )
}

/** Search box plus filter selects, as on admin and certificate pages. */
export function FilterBar({ selects = 2 }: { selects?: number }) {
  return (
    <Card className='p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between'>
      <Bone className='h-11 w-full md:max-w-md' />
      <div className='flex flex-wrap gap-3'>
        {Array.from({ length: selects }, (_, i) => (
          <Bone key={i} className='h-11 w-36' />
        ))}
      </div>
    </Card>
  )
}

const CELL_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/3', 'w-3/5', 'w-2/5']

/** Table header and body rows, for use inside an existing card. */
export function TableRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  const template = { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }
  return (
    <div role='status' aria-live='polite' aria-busy='true' className='overflow-x-auto'>
      <span className='sr-only'>Loading…</span>
      <div className='min-w-180'>
        <div className='grid gap-6 bg-slate-50 border-b border-zinc-200/80 px-6 py-4' style={template}>
          {Array.from({ length: cols }, (_, c) => (
            <Bone key={c} className='h-4 w-20' />
          ))}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className='grid gap-6 items-center px-6 py-4 border-b border-zinc-100 last:border-b-0' style={template}>
            {Array.from({ length: cols }, (_, c) => (
              <Bone key={c} className={`h-5 ${c === 0 ? 'w-full' : CELL_WIDTHS[(r + c) % CELL_WIDTHS.length]}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Data table in its own card, with an optional title bar. */
export function TableCard({ rows = 8, cols = 5, title = false }: { rows?: number; cols?: number; title?: boolean }) {
  return (
    <Card className='overflow-hidden'>
      {title && (
        <div className='px-6 py-4 border-b border-zinc-200/80'>
          <Bone className='h-6 w-48' />
        </div>
      )}
      <TableRows rows={rows} cols={cols} />
    </Card>
  )
}

/** Labelled form field: label line and input box. */
export function Field({ tall = false }: { tall?: boolean }) {
  return (
    <div className='space-y-2'>
      <Bone className='h-5 w-32' />
      <Bone className={`${tall ? 'h-32' : 'h-12'} w-full`} />
    </div>
  )
}

/** Stacked list rows inside one card, e.g. reviews or orders. */
export function ListCard({ rows = 4, avatar = false }: { rows?: number; avatar?: boolean }) {
  return (
    <Card className='divide-y divide-zinc-100'>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className='p-6 flex gap-4'>
          {avatar && <Bone className='h-11 w-11 shrink-0 rounded-full' />}
          <div className='flex-1 space-y-3'>
            <div className='flex items-center justify-between gap-4'>
              <Bone className='h-5 w-48 max-w-[60%]' />
              <Bone className='h-5 w-24' />
            </div>
            <Bone className='h-5 w-full' />
            <Bone className='h-5 w-3/4' />
          </div>
        </div>
      ))}
    </Card>
  )
}
