# Real Balance

An installable, mobile-first Progressive Web App (PWA) for tracking your real net worth across **bank accounts**, **cash**, **stocks & ETFs**, **crypto**, and **gold**.

## Features

- **Net Worth Overview**: Total balance with instant **VND / USD** conversion, change vs last snapshot, and a **privacy eye toggle** to mask amounts in public.
- **Asset Allocation**: Interactive donut chart and category breakdown for Bank, Cash, Stocks, Crypto, and Gold (with `chỉ`, `lượng`, `gram`, and `troy oz` gold units).
- **Live Prices & FX**: One-tap refresh for live USD/VND exchange rate and crypto prices (CoinGecko), with graceful offline fallback.
- **History & Snapshots**: Save snapshots whenever you update balances and track your trend over `1M`, `6M`, `1Y`, or `ALL`.
- **AI Chat & Web Search**: Ask Gemini about relevant portfolio records or search the web with Google Search grounding. Responses include web sources when available.
- **Private & Local-First**: Your portfolio stays on your device in `localStorage`. Supports JSON export/import backups and an optional **4-digit PIN lock**. AI chat is optional: when enabled, your questions and relevant records (and any transfer images you select) are sent directly to Google.
- **Installable on iPhone**: Full-screen PWA with custom icon, iOS safe-area support, light/dark mode, and offline service worker.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Install on iPhone

1. Deploy the app to any static host (Vercel, Netlify, Cloudflare Pages, or GitHub Pages).
2. Open the link in **Safari** on your iPhone.
3. Tap **Share → Add to Home Screen**.

## Configure AI Chat

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/app/apikey).
2. In Real Balance, open **Settings → AI Chat & Google Search** and save the key on this device.
3. Open **AI Chat**, review the data-sharing notice, and confirm before sending a message.

The key is stored separately in this browser and is not included in JSON backups; it is sent to Google as API authentication. Browser storage is not a secure secret vault; restrict the key to your deployed domain and monitor its free-tier quota in Google AI Studio. Gemini API quota is separate from Antigravity usage, and this app cannot transfer or reset it. When quota is exhausted, wait for Google's reset or use an AI Studio key from a project with free quota remaining; this app does not require billing. Chat conversations, relevant app context, and explicitly selected transfer images are sent to Google. Privacy Mode omits financial values and disables image attachments.
