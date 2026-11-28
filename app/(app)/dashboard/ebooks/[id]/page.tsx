import { notFound } from 'next/navigation'
import { getPurchasedEbook } from '@/lib/purchasedEbook'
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
  const current = Number(page ?? 1)
  if (!ebook || !Number.isSafeInteger(current) || current < 1 || current > total) notFound()

  return <EbookReaderClient id={id} title={ebook.title} total={total} current={current} />
}
