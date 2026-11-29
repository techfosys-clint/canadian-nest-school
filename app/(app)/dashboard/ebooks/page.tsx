import Link from 'next/link'
import { redirect } from 'next/navigation'
import { FiBook, FiBookOpen, FiShoppingBag } from 'react-icons/fi'
import { formatBdDate } from '@/lib/bdTime'
import { listPurchasedEbooks } from '@/lib/purchasedEbook'

export const metadata = {
  title: 'My eBooks - Canadian Nest School',
}

export const dynamic = 'force-dynamic'

export default async function MyEbooksPage() {
  const ebooks = await listPurchasedEbooks()
  if (ebooks === null) redirect('/login')

  return (
    <div className='container mx-auto px-6 py-8 pb-16 space-y-6'>
      <div className='w-full bg-[#0A163A] rounded-lg p-8 md:p-10 relative overflow-hidden border border-zinc-800/20'>
        <div className='absolute -top-24 -left-24 w-72 h-72 bg-[#E61C24]/15 rounded-full blur-3xl pointer-events-none' />
        <div className='relative z-10 max-w-2xl'>
          <span className='inline-flex items-center px-4 py-1.5 rounded-lg bg-[#E61C24]/20 border border-[#E61C24]/30 text-base font-bold text-[#E61C24] uppercase tracking-wider mb-5'>
            Library
          </span>
          <h1 className='text-3xl md:text-4xl font-bold font-display text-white mb-3'>My eBooks</h1>
          <p className='text-zinc-400 text-base font-semibold leading-relaxed'>
            Every eBook you bought, ready to read online. Each copy is personalised to you.
          </p>
        </div>
      </div>

      {ebooks.length === 0 ? (
        <div className='bg-white rounded-lg border border-zinc-200 p-12 text-center'>
          <div className='h-14 w-14 rounded-full bg-[#E61C24]/5 flex items-center justify-center text-[#E61C24] mx-auto mb-5'>
            <FiBook className='h-7 w-7' />
          </div>
          <h2 className='text-xl font-bold text-zinc-800 mb-2'>No eBooks yet</h2>
          <p className='text-base font-semibold text-zinc-500 max-w-md mx-auto mb-6'>
            eBooks you buy from the shop appear here so you can read them any time.
          </p>
          <Link
            href='/shop'
            className='inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#E61C24] hover:bg-[#CC181F] text-white font-bold text-base transition-colors'
          >
            <FiShoppingBag aria-hidden='true' /> Browse the shop
          </Link>
        </div>
      ) : (
        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'>
          {ebooks.map((book) => (
            <div
              key={book.id}
              className='bg-white border border-zinc-200/80 rounded-lg overflow-hidden flex flex-col hover:border-[#E61C24]/30 hover:shadow-lg hover:shadow-zinc-200/50 transition-all'
            >
              <Link href={`/dashboard/ebooks/${book.id}`} className='block aspect-3/4 bg-zinc-100 overflow-hidden'>
                {book.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element -- cover from media storage (local or bucket)
                  <img src={book.thumbnail} alt={book.title} className='h-full w-full object-cover' />
                ) : (
                  <span className='flex h-full w-full items-center justify-center text-[#E61C24]'>
                    <FiBook className='h-12 w-12' aria-hidden='true' />
                  </span>
                )}
              </Link>
              <div className='p-5 flex flex-col gap-2 flex-1'>
                <h2 className='text-lg font-bold text-zinc-800 leading-snug line-clamp-2'>{book.title}</h2>
                {book.author && <p className='text-base font-semibold text-zinc-500'>by {book.author}</p>}
                <p className='text-base text-zinc-500'>
                  {book.pages} {book.pages === 1 ? 'page' : 'pages'} · Bought {formatBdDate(book.purchasedAt)}
                </p>
                {book.lastPage > 0 && (
                  <div className='space-y-1.5'>
                    <div className='flex justify-between text-base font-semibold text-zinc-600'>
                      <span>Page {book.lastPage} of {book.pages}</span>
                      <span className='text-[#E61C24]'>{Math.round((book.lastPage / Math.max(book.pages, 1)) * 100)}%</span>
                    </div>
                    <div className='h-2 w-full rounded-lg bg-zinc-100 overflow-hidden'>
                      <div
                        className='h-full rounded-lg bg-[#E61C24]'
                        style={{ width: `${Math.round((book.lastPage / Math.max(book.pages, 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
                <Link
                  href={`/dashboard/ebooks/${book.id}`}
                  className='mt-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#E61C24] hover:bg-[#CC181F] text-white font-bold text-base transition-colors'
                >
                  <FiBookOpen aria-hidden='true' />{' '}
                  {book.lastPage > 1 ? `Continue from page ${book.lastPage}` : 'Read now'}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
