// Vercel Serverless Function: Verify Payment
// POST /api/verify

import { isPaymentProcessed, markPaymentProcessed, getOrder, updateOrder } from './_lib/db.js'

const FUN_TOKEN_ADDRESS = '0x419D0d8BdD9aF5e606Ae2232ed285Aff190E711b'
const FUN_TOKEN_DECIMALS = 8
const RPC_URL = 'https://eth.llamarpc.com'

const STORE_WALLETS = [
  '0x742d35Cc6634C0532925a3b844Bc9e7595f5bE21',
  '0x8ba1f109551bD432803012645Ac136ddd64DBA72',
  '0xdD2FD4581271e230360230F9337D5c0430Bf44C0'
]

async function getTransactionReceipt(txHash) {
  const response = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'eth_getTransactionReceipt',
      params: [txHash],
      id: 1
    })
  })
  const data = await response.json()
  return data.result
}

export default async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const { txHash, orderId, expectedAmount, expectedWallet } = req.body

    // Validate input
    if (!txHash || !txHash.startsWith('0x') || txHash.length !== 66) {
      return res.status(400).json({ 
        valid: false, 
        error: 'Invalid transaction hash' 
      })
    }

    // Check duplicate in database
    const alreadyProcessed = await isPaymentProcessed(txHash)
    if (alreadyProcessed) {
      return res.status(400).json({ 
        valid: false, 
        error: 'Transaction already used for a payment' 
      })
    }

    // Get receipt from blockchain
    const receipt = await getTransactionReceipt(txHash)

    if (!receipt) {
      return res.status(400).json({ 
        valid: false, 
        error: 'Transaction not found. It may still be pending.' 
      })
    }

    if (receipt.status !== '0x1') {
      return res.status(400).json({ 
        valid: false, 
        error: 'Transaction failed on-chain' 
      })
    }

    // Find FUN token transfer event
    const transferEventSig = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
    
    const funTransferLog = receipt.logs.find(log => 
      log.address.toLowerCase() === FUN_TOKEN_ADDRESS.toLowerCase() &&
      log.topics[0] === transferEventSig
    )

    if (!funTransferLog) {
      return res.status(400).json({ 
        valid: false, 
        error: 'No FUN token transfer found in this transaction' 
      })
    }

    // Decode transfer
    const fromAddress = '0x' + funTransferLog.topics[1].slice(26).toLowerCase()
    const toAddress = '0x' + funTransferLog.topics[2].slice(26).toLowerCase()
    const amountRaw = BigInt(funTransferLog.data)
    const amountFUN = Number(amountRaw) / Math.pow(10, FUN_TOKEN_DECIMALS)

    // Verify recipient
    const validWallets = expectedWallet 
      ? [...STORE_WALLETS, expectedWallet].map(w => w.toLowerCase())
      : STORE_WALLETS.map(w => w.toLowerCase())

    if (!validWallets.includes(toAddress)) {
      return res.status(400).json({ 
        valid: false, 
        error: 'Payment was sent to wrong address' 
      })
    }

    // Verify amount (if expected amount provided)
    if (expectedAmount) {
      const required = parseFloat(expectedAmount)
      const tolerance = required * 0.01 // 1% tolerance
      
      if (amountFUN < (required - tolerance)) {
        return res.status(400).json({ 
          valid: false, 
          error: `Insufficient amount. Sent: ${amountFUN.toFixed(2)} FUN, Required: ${required.toFixed(2)} FUN` 
        })
      }
    }

    // Mark as processed in database
    await markPaymentProcessed(txHash, {
      orderId,
      from: fromAddress,
      to: toAddress,
      amount: amountFUN,
      blockNumber: parseInt(receipt.blockNumber, 16)
    })

    // Update order status if orderId provided
    if (orderId) {
      await updateOrder(orderId, {
        status: 'completed',
        txHash,
        paidAt: new Date().toISOString(),
        paidAmount: amountFUN
      })
    }

    // Return success with details
    return res.status(200).json({
      valid: true,
      orderId,
      txHash,
      from: fromAddress,
      to: toAddress,
      amount: amountFUN,
      blockNumber: parseInt(receipt.blockNumber, 16),
      verifiedAt: new Date().toISOString()
    })

  } catch (error) {
    console.error('Verification error:', error)
    return res.status(500).json({ 
      valid: false, 
      error: 'Failed to verify transaction' 
    })
  }
}
