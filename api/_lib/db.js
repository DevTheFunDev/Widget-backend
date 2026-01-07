// Database utility for FunToken Widget
// Uses Vercel KV (Redis) in production, falls back to in-memory for local dev

// Check if we're using Vercel KV
const useVercelKV = process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN

// In-memory fallback for local development
const memoryStore = {
  orders: new Map(),
  payments: new Map()
}

// Vercel KV client (lazy loaded)
let kv = null

async function getKV() {
  if (!kv && useVercelKV) {
    const { kv: vercelKV } = await import('@vercel/kv')
    kv = vercelKV
  }
  return kv
}

// ============================================
// ORDERS
// ============================================

export async function createOrder(order) {
  const key = `order:${order.orderId}`
  
  if (useVercelKV) {
    const client = await getKV()
    await client.set(key, JSON.stringify(order), { ex: 3600 }) // 1 hour expiry
    await client.sadd('orders:pending', order.orderId)
    return order
  }
  
  // Memory fallback
  memoryStore.orders.set(order.orderId, order)
  return order
}

export async function getOrder(orderId) {
  const key = `order:${orderId}`
  
  if (useVercelKV) {
    const client = await getKV()
    const data = await client.get(key)
    return data ? (typeof data === 'string' ? JSON.parse(data) : data) : null
  }
  
  return memoryStore.orders.get(orderId) || null
}

export async function updateOrder(orderId, updates) {
  const order = await getOrder(orderId)
  if (!order) return null
  
  const updated = { ...order, ...updates }
  const key = `order:${orderId}`
  
  if (useVercelKV) {
    const client = await getKV()
    await client.set(key, JSON.stringify(updated), { ex: 3600 })
    
    if (updates.status === 'completed') {
      await client.srem('orders:pending', orderId)
      await client.sadd('orders:completed', orderId)
    }
    return updated
  }
  
  memoryStore.orders.set(orderId, updated)
  return updated
}

export async function getAllOrders(status = null) {
  if (useVercelKV) {
    const client = await getKV()
    const setKey = status === 'completed' ? 'orders:completed' : 'orders:pending'
    const orderIds = await client.smembers(setKey)
    
    const orders = await Promise.all(
      orderIds.map(id => getOrder(id))
    )
    return orders.filter(Boolean)
  }
  
  const orders = Array.from(memoryStore.orders.values())
  return status ? orders.filter(o => o.status === status) : orders
}

// ============================================
// PROCESSED PAYMENTS (duplicate prevention)
// ============================================

export async function isPaymentProcessed(txHash) {
  const key = `payment:${txHash.toLowerCase()}`
  
  if (useVercelKV) {
    const client = await getKV()
    const exists = await client.exists(key)
    return exists === 1
  }
  
  return memoryStore.payments.has(txHash.toLowerCase())
}

export async function markPaymentProcessed(txHash, details) {
  const key = `payment:${txHash.toLowerCase()}`
  const data = {
    txHash,
    ...details,
    processedAt: new Date().toISOString()
  }
  
  if (useVercelKV) {
    const client = await getKV()
    // Keep payment records for 30 days
    await client.set(key, JSON.stringify(data), { ex: 60 * 60 * 24 * 30 })
    return data
  }
  
  memoryStore.payments.set(txHash.toLowerCase(), data)
  return data
}

export async function getPayment(txHash) {
  const key = `payment:${txHash.toLowerCase()}`
  
  if (useVercelKV) {
    const client = await getKV()
    const data = await client.get(key)
    return data ? (typeof data === 'string' ? JSON.parse(data) : data) : null
  }
  
  return memoryStore.payments.get(txHash.toLowerCase()) || null
}

// ============================================
// STATS
// ============================================

export async function getStats() {
  if (useVercelKV) {
    const client = await getKV()
    const [pendingCount, completedCount] = await Promise.all([
      client.scard('orders:pending'),
      client.scard('orders:completed')
    ])
    return {
      pendingOrders: pendingCount || 0,
      completedOrders: completedCount || 0,
      usingKV: true
    }
  }
  
  const orders = Array.from(memoryStore.orders.values())
  return {
    pendingOrders: orders.filter(o => o.status === 'pending').length,
    completedOrders: orders.filter(o => o.status === 'completed').length,
    usingKV: false,
    warning: 'Using in-memory storage - data will reset on cold start'
  }
}

export default {
  createOrder,
  getOrder,
  updateOrder,
  getAllOrders,
  isPaymentProcessed,
  markPaymentProcessed,
  getPayment,
  getStats
}
