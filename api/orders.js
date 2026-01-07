// Vercel Serverless Function: Create/Get Orders
// POST /api/orders - Create order
// GET /api/orders - Get order(s)

import { createOrder, getOrder, getAllOrders, getStats } from './_lib/db.js'

const STORE_WALLETS = [
  '0x742d35Cc6634C0532925a3b844Bc9e7595f5bE21',
  '0x8ba1f109551bD432803012645Ac136ddd64DBA72',
  '0xdD2FD4581271e230360230F9337D5c0430Bf44C0'
]

function generateOrderId() {
  const ts = Date.now().toString(36)
  const rand = Math.random().toString(36).substring(2, 8)
  return `FUN-${ts}-${rand}`.toUpperCase()
}

function assignWallet() {
  const index = Math.floor(Math.random() * STORE_WALLETS.length)
  return STORE_WALLETS[index]
}

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  // POST - Create new order
  if (req.method === 'POST') {
    try {
      const { amount, currency = 'USD', metadata = {} } = req.body

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount' })
      }

      const order = {
        orderId: generateOrderId(),
        amount: parseFloat(amount),
        currency,
        walletAddress: assignWallet(),
        status: 'pending',
        metadata,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        txHash: null,
        paidAt: null
      }

      await createOrder(order)

      return res.status(201).json(order)
    } catch (error) {
      console.error('Create order error:', error)
      return res.status(500).json({ error: 'Failed to create order' })
    }
  }

  // GET - Get order(s)
  if (req.method === 'GET') {
    try {
      const { orderId, status, stats } = req.query

      // Get stats
      if (stats === 'true') {
        const statsData = await getStats()
        return res.status(200).json(statsData)
      }

      // Get single order
      if (orderId) {
        const order = await getOrder(orderId)
        if (!order) {
          return res.status(404).json({ error: 'Order not found' })
        }
        return res.status(200).json(order)
      }

      // Get all orders (optionally filtered by status)
      const orders = await getAllOrders(status)
      return res.status(200).json(orders)
    } catch (error) {
      console.error('Get order error:', error)
      return res.status(500).json({ error: 'Failed to get orders' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
