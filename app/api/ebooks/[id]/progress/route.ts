import { NextResponse } from 'next/server'
import { getPurchasedEbook } from '@/lib/purchasedEbook'
import { EbookProgress } from '@/lib/db/models/EbookProgress'

/** Saves the page a student is on, so the reader can resume there. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ebook = await getPurchasedEbook(id)
  if (!ebook) return NextResponse.json({ error: 'Not found.' }, { status: 404 })

  const body = await request.json().catch(() => ({}))
  const total = ebook.ebookPages?.length ?? 0
  const page = Number(body?.page)
  if (!Number.isSafeInteger(page) || page < 1 || page > total) {
    return NextResponse.json({ error: 'Invalid page.' }, { status: 400 })
  }

  await EbookProgress.updateOne(
    { student: ebook.viewer.id, product: id },
    { $set: { page, totalPages: total } },
    { upsert: true },
  )
  return NextResponse.json({ success: true })
}
