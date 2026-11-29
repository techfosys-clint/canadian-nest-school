import { notFound } from 'next/navigation'
import { getPurchasedEbook } from '@/lib/purchasedEbook'
import { EbookProgress } from '@/lib/db/models/EbookProgress'
import EbookReaderClient from './EbookReaderClient'

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ page?: string }>
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params
  const ebook = await getPurchasedEbook(id)
  return { title: `${ebook?.title || 'eBook'} - Canadian Nest School` }
}

export default async function EbookReader({ params, searchParams }: Props) {
  const { id } = await params
  const { page } = await searchParams
  const ebook = await getPurchasedEbook(id)
  const total = ebook?.ebookPages?.length ?? 0
  if (!ebook || total === 0) notFound()

  // ?page= wins; otherwise resume from the last saved page.
  let startPage = Number(page)
  if (page === undefined) {
    const saved = await EbookProgress.findOne({ student: ebook.viewer.id, product: id }).select('page').lean()
    startPage = saved?.page ?? 1
  }
  if (!Number.isSafeInteger(startPage) || startPage < 1 || startPage > total) {
    if (page !== undefined) notFound()
    startPage = 1
  }

  return <EbookReaderClient id={id} title={ebook.title} total={total} startPage={startPage} />
}
