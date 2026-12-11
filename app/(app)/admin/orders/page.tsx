import React from 'react'
import { connectToDatabase } from '@/lib/db/mongodb'
import { Order } from '@/lib/db/models/Order'
import '@/lib/db/models/Student'
import '@/lib/db/models/Product'
import OrdersPageClient from './OrdersPageClient'
import { requireAdminPage } from '@/lib/auth/adminPage'

export const metadata = {
  title: 'Shop Orders - Canadian Nest School Admin',
}

export const dynamic = 'force-dynamic'

export default async function AdminOrdersPage() {
  await connectToDatabase()

  await requireAdminPage('orders')

  const orderDocs = await Order.find({
    paymentStatus: { $in: ['completed', 'pending', 'failed'] },
  })
    .populate('student', 'name email phone')
    .populate('items.product', 'title thumbnail slug')
    .sort({ createdAt: -1 })
    .lean()

  const orders = orderDocs.map((o: any) => ({
    id: o._id.toString(),
    studentName: o.student?.name || o.shippingName || 'Unknown',
    studentEmail: o.student?.email || '',
    items: (o.items || []).map((i: any) => ({
      title: i.title,
      price: i.price,
      quantity: i.quantity,
    })),
    totalAmount: o.totalAmount,
    paymentStatus: o.paymentStatus,
    orderStatus: o.orderStatus,
    shippingName: o.shippingName,
    shippingPhone: o.shippingPhone,
    shippingAddress: o.shippingAddress,
    deliveryMessage: o.deliveryMessage,
    merchantTransactionId: o.merchantTransactionId || '',
    stockShortfall: (o.stockShortfall || []).map((s: any) => ({
      title: s.title,
      missing: s.missing,
    })),
    createdAt: o.createdAt ? o.createdAt.toISOString() : '',
  }))

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <OrdersPageClient initialOrders={orders} />
    </div>
  )
}
