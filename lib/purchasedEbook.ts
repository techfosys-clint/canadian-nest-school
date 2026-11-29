import { getLearningSession } from '@/lib/auth/learningSession'
import { Order } from '@/lib/db/models/Order'
import { Product } from '@/lib/db/models/Product'
import { EbookProgress } from '@/lib/db/models/EbookProgress'
import { connectToDatabase } from '@/lib/db/mongodb'
import { isValidObjectId } from 'mongoose'

/**
 * Every e-book the logged-in student owns (paid, not-cancelled orders),
 * newest purchase first. Null when nobody is logged in.
 */
export async function listPurchasedEbooks() {
  await connectToDatabase()
  const session = await getLearningSession()
  if (!session) return null
  const orders = await Order.find({
    student: session.account.id,
    paymentStatus: 'completed',
    orderStatus: { $ne: 'cancelled' },
  })
    .select('items createdAt')
    .sort({ createdAt: -1 })
    .lean()

  const purchasedAt = new Map<string, Date>()
  for (const order of orders as any[]) {
    for (const item of order.items || []) {
      const id = String(item.product)
      if (!purchasedAt.has(id)) purchasedAt.set(id, order.createdAt)
    }
  }
  if (purchasedAt.size === 0) return []

  const products = await Product.find({ _id: { $in: [...purchasedAt.keys()] }, productType: 'ebook' })
    .select('title author thumbnail shortDescription +ebookPages')
    .lean()

  const progress = await EbookProgress.find({
    student: session.account.id,
    product: { $in: (products as any[]).map((p) => p._id) },
  })
    .select('product page')
    .lean()
  const lastPage = new Map(progress.map((p: any) => [String(p.product), Number(p.page) || 1]))

  return (products as any[])
    .map((p) => {
      const pages = Array.isArray(p.ebookPages) ? p.ebookPages.length : 0
      return {
        id: String(p._id),
        title: p.title as string,
        author: (p.author as string) || '',
        thumbnail: (p.thumbnail as string) || '',
        shortDescription: (p.shortDescription as string) || '',
        pages,
        /** Last page read (0 = not started). */
        lastPage: Math.min(lastPage.get(String(p._id)) ?? 0, pages),
        purchasedAt: purchasedAt.get(String(p._id))!,
      }
    })
    .sort((a, b) => new Date(b.purchasedAt).getTime() - new Date(a.purchasedAt).getTime())
}

/**
 * The e-book with `id` if the logged-in student has a paid, not-cancelled
 * order for it, plus who is reading (for the watermark and rate limit).
 */
export async function getPurchasedEbook(id: string) {
  if (!isValidObjectId(id)) return null
  await connectToDatabase()
  const session = await getLearningSession()
  if (!session) return null
  const order = await Order.exists({
    student: session.account.id,
    'items.product': id,
    paymentStatus: 'completed',
    orderStatus: { $ne: 'cancelled' },
  })
  if (!order) return null
  const ebook = await Product.findOne({ _id: id, productType: 'ebook' }).select('title +ebookPages').lean()
  if (!ebook) return null
  const account = session.account as { id: string; name?: string; phone?: string }
  return {
    ...ebook,
    orderId: String(order._id),
    viewer: {
      id: String(account.id),
      name: account.name || '',
      phone: account.phone || '',
    },
  }
}
