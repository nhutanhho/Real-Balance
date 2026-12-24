# OKX Exchange Read-Only Proxy (Cloudflare Worker)

A tiny, zero-dependency Cloudflare Worker that lets **Real Balance** read your OKX Exchange **Trading**, **Funding**, and **Earn** (Simple Earn / Savings & Staking/DeFi) balances securely without exposing your API credentials in the browser or hitting CORS errors.

- **Cost:** \$0/month on Cloudflare Workers Free tier (100,000 requests/day, never pauses).
- **Security:** Your OKX credentials live strictly as encrypted Worker secrets. Only **read-only** `GET` endpoints are called (`/api/v5/account/balance`, `/api/v5/asset/balances`, `/api/v5/finance/savings/balance`, and `/api/v5/finance/staking-defi/orders-active`).

## 1. Create a Read-Only OKX API Key

1. Open the **OKX** app or website → **Profile → API**.
2. Click **Create V5 API key**.
3. Name it `Real Balance (Read-only)`.
4. Set a **Passphrase** and save it.
5. Under **Permissions**, keep **Read** enabled only (**disable Trade and Withdraw**!).
6. Confirm and copy your **API Key**, **Secret Key**, and **Passphrase**.

## 2. Deploy the Worker (Free Cloudflare Account)

### Option A — Deploy via CLI (`wrangler`)

```bash
cd cloudflare-worker/okx-proxy
npx wrangler login
npx wrangler deploy

# Add your encrypted secrets (never committed to git)
npx wrangler secret put OKX_API_KEY
npx wrangler secret put OKX_API_SECRET
npx wrangler secret put OKX_API_PASSPHRASE

# Recommended: protect your Worker URL with a personal access token
npx wrangler secret put PROXY_TOKEN
```

### Option B — Deploy in the Cloudflare Dashboard (no CLI)

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Create Worker**.
2. Name it `real-balance-okx-proxy` and click **Deploy**.
3. Click **Edit code**, paste the contents of `src/index.js`, and click **Deploy**.
4. Go to **Settings → Variables and Secrets**:
   - Add **Secrets**: `OKX_API_KEY`, `OKX_API_SECRET`, `OKX_API_PASSPHRASE`, and optionally `PROXY_TOKEN`.
   - Add **Variable**: `ALLOWED_ORIGIN` = `https://nhutanhho.github.io` (or your custom domain).

## 3. Connect in Real Balance

1. Test your Worker by opening `https://<your-worker>.workers.dev/health` in a browser — you should see `{"ok":true,"configured":true,...}`.
2. Open **Real Balance** → **Assets → Crypto → Connect Wallet** (or **Settings → Crypto Wallets**).
3. Switch to the **OKX Exchange** tab.
4. Paste your **Worker URL** (e.g. `https://real-balance-okx-proxy.<you>.workers.dev`) and optional **Access Token** (`PROXY_TOKEN`).
5. Tap **Sync OKX Exchange**.

From then on, tapping **Live prices** on the Overview screen automatically re-syncs your OKX Exchange balances alongside your Web3 wallets, live crypto prices, and USD/VND rate.
