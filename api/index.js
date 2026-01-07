// FunToken Widget API - Root endpoint
// Returns API documentation

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Content-Type', 'application/json')

  return res.status(200).json({
    name: 'FunToken Widget API',
    version: '1.0.0',
    description: 'Backend API for FunToken Payment Widget',
    endpoints: {
      'POST /api/orders': {
        description: 'Create a new payment order',
        body: {
          amount: 'number (required) - Amount in USD',
          currency: 'string (optional) - Default: USD',
          metadata: 'object (optional) - Custom data to attach to order'
        },
        response: {
          orderId: 'string - Unique order ID',
          amount: 'number - Amount in USD',
          walletAddress: 'string - Wallet to send payment to',
          status: 'string - pending/completed/expired',
          expiresAt: 'string - ISO timestamp'
        }
      },
      'GET /api/orders?orderId=X': {
        description: 'Get order by ID',
        response: 'Order object'
      },
      'GET /api/orders?stats=true': {
        description: 'Get order statistics',
        response: {
          pendingOrders: 'number',
          completedOrders: 'number',
          usingKV: 'boolean'
        }
      },
      'POST /api/verify': {
        description: 'Verify a payment transaction on-chain',
        body: {
          txHash: 'string (required) - Transaction hash',
          orderId: 'string (optional) - Order ID to update',
          expectedAmount: 'number (optional) - Expected FUN amount',
          expectedWallet: 'string (optional) - Expected recipient wallet'
        },
        response: {
          valid: 'boolean',
          orderId: 'string',
          txHash: 'string',
          from: 'string - Sender address',
          to: 'string - Recipient address',
          amount: 'number - FUN amount',
          blockNumber: 'number',
          error: 'string (if valid=false)'
        }
      },
      'GET /api/price': {
        description: 'Get current FUN token price',
        response: {
          symbol: 'FUN',
          price: 'number - USD price',
          change24h: 'number - 24h change %',
          updatedAt: 'string - ISO timestamp'
        }
      }
    },
    database: 'Vercel KV (Redis)',
    links: {
      widget: 'https://github.com/your-repo/funtoken-widget',
      funtoken: 'https://funtoken.io',
      docs: 'https://your-docs-url.com'
    }
  })
}
