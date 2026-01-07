# FunToken Widget API

Backend API for the FunToken Payment Widget. Handles order management, payment verification, and price feeds.

![Vercel](https://img.shields.io/badge/Vercel-Serverless-black)
![Vercel KV](https://img.shields.io/badge/Database-Vercel%20KV-red)

## 🚀 Quick Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/funtoken-widget-api)

## 📦 Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | API documentation |
| POST | `/api/orders` | Create new order |
| GET | `/api/orders?orderId=X` | Get order by ID |
| GET | `/api/orders?stats=true` | Get statistics |
| POST | `/api/verify` | Verify payment on-chain |
| GET | `/api/price` | Get FUN token price |

## 🗄️ Database

Uses **Vercel KV** (Redis) for persistent storage:

- `order:{id}` - Order data (1 hour TTL)
- `orders:pending` - Set of pending order IDs
- `orders:completed` - Set of completed order IDs  
- `payment:{txHash}` - Processed payments (30 day TTL)

## 🛠️ Setup

### 1. Deploy to Vercel

```bash
npm i -g vercel
vercel
```

### 2. Add KV Database

1. Go to Vercel Dashboard → Your Project → Storage
2. Click "Create Database" → "KV"
3. Connect to your project
4. Redeploy

### 3. Configure Store Wallets

Edit `api/orders.js` and `api/verify.js`:

```javascript
const STORE_WALLETS = [
  '0xYOUR_WALLET_1',
  '0xYOUR_WALLET_2',
  '0xYOUR_WALLET_3'
]
```

## 📡 API Usage

### Create Order

```javascript
const response = await fetch('https://your-api.vercel.app/api/orders', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    amount: 9.99,
    currency: 'USD',
    metadata: { 
      productId: '123',
      customer: 'user@email.com'
    }
  })
})

const order = await response.json()
// {
//   orderId: "FUN-ABC123",
//   amount: 9.99,
//   walletAddress: "0x742d35Cc...",
//   status: "pending",
//   expiresAt: "2024-01-01T12:30:00Z"
// }
```

### Verify Payment

```javascript
const response = await fetch('https://your-api.vercel.app/api/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    txHash: '0x123abc...',
    orderId: 'FUN-ABC123',
    expectedAmount: 532.45
  })
})

const result = await response.json()
// Success:
// {
//   valid: true,
//   orderId: "FUN-ABC123",
//   txHash: "0x123abc...",
//   from: "0xabc...",
//   to: "0x742d35Cc...",
//   amount: 532.45,
//   blockNumber: 12345678
// }

// Error:
// {
//   valid: false,
//   error: "Transaction already used for a payment"
// }
```

### Get Price

```javascript
const response = await fetch('https://your-api.vercel.app/api/price')
const price = await response.json()
// {
//   symbol: "FUN",
//   price: 0.00188,
//   change24h: 2.5,
//   updatedAt: "2024-01-01T12:00:00Z"
// }
```

## 🔒 Security Features

- **Duplicate Prevention**: Each tx hash stored in KV, can only be used once
- **On-Chain Verification**: Fetches actual tx receipt from Ethereum
- **Amount Validation**: Ensures correct payment amount (±1% tolerance)
- **Recipient Validation**: Confirms payment to correct wallet
- **CORS Enabled**: Safe for cross-origin requests

## 🔗 Integrate with Widget

Point your widget to this API:

```javascript
FunTokenWidget.init({
  apiUrl: 'https://your-api.vercel.app',
  amount: 1.00,
  wallets: ['0x...'],
  onSuccess: (txHash, orderId) => {
    // Verify with API
    fetch('https://your-api.vercel.app/api/verify', {
      method: 'POST',
      body: JSON.stringify({ txHash, orderId })
    })
  }
})
```

## 📄 Environment Variables

Set these in Vercel (auto-populated when linking KV):

```
KV_REST_API_URL=
KV_REST_API_TOKEN=
KV_REST_API_READ_ONLY_TOKEN=
KV_URL=
```

## 🧪 Local Development

```bash
npm install
npm run dev
```

Without KV env vars, falls back to in-memory storage.

## 📄 License

MIT

---

Part of the [FunToken Payment Widget](https://funtoken.io) ecosystem
