// Vercel Serverless Function: Get FUN Price
// GET /api/price

let cachedPrice = null
let cacheTime = 0
const CACHE_DURATION = 60 * 1000 // 1 minute

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const now = Date.now()

    // Return cached price if fresh
    if (cachedPrice && (now - cacheTime) < CACHE_DURATION) {
      return res.status(200).json(cachedPrice)
    }

    // Fetch from CoinGecko
    const response = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=funfair&vs_currencies=usd&include_24hr_change=true'
    )

    if (!response.ok) {
      throw new Error('CoinGecko API error')
    }

    const data = await response.json()

    if (!data.funfair) {
      throw new Error('FUN price not found')
    }

    cachedPrice = {
      symbol: 'FUN',
      price: data.funfair.usd,
      change24h: data.funfair.usd_24h_change || 0,
      updatedAt: new Date().toISOString()
    }
    cacheTime = now

    return res.status(200).json(cachedPrice)

  } catch (error) {
    console.error('Price fetch error:', error)
    
    // Return cached price even if stale
    if (cachedPrice) {
      return res.status(200).json({
        ...cachedPrice,
        stale: true
      })
    }

    // Fallback price
    return res.status(200).json({
      symbol: 'FUN',
      price: 0.00188,
      change24h: 0,
      updatedAt: new Date().toISOString(),
      fallback: true
    })
  }
}
