import { getLearningSession } from '@/lib/auth/learningSession'
import { Order } from '@/lib/db/models/Order'
import { Product } from '@/lib/db/models/Product'
import { connectToDatabase } from '@/lib/db/mongodb'
import { isValidObjectId } from 'mongoose'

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
