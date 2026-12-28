/**
 * Read-only OKX Exchange V5 Balance Proxy for Real Balance
 *
 * Required secrets (set via `wrangler secret put` or Cloudflare Dashboard):
 *   - OKX_API_KEY
 *   - OKX_API_SECRET
 *   - OKX_API_PASSPHRASE
 *
 * Optional secret:
 *   - PROXY_TOKEN   (if set, clients must send `Authorization: Bearer <PROXY_TOKEN>`)
 *
 * Optional variable (wrangler.toml):
 *   - ALLOWED_ORIGIN (default: "*")
 */

const OKX_BASE_URL = 'https://www.okx.com';

function corsHeaders(env, request) {
  const configured = env.ALLOWED_ORIGIN || '*';
  const reqOrigin = request.headers.get('Origin') || '';
  const allowOrigin =
    configured === '*'
      ? '*'
      : configured
            .split(',')
            .map((o) => o.trim())
            .includes(reqOrigin)
        ? reqOrigin
        : configured.split(',')[0].trim();

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

async function signOkxRequest(secret, timestamp, method, requestPath) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const message = `${timestamp}${method.toUpperCase()}${requestPath}`;
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  const bytes = new Uint8Array(sigBuffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function okxGet(env, requestPath) {
  const timestamp = new Date().toISOString();
  const sign = await signOkxRequest(env.OKX_API_SECRET, timestamp, 'GET', requestPath);

  const res = await fetch(`${OKX_BASE_URL}${requestPath}`, {
    method: 'GET',
    headers: {
      'OK-ACCESS-KEY': env.OKX_API_KEY,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': env.OKX_API_PASSPHRASE,
      'Content-Type': 'application/json',
    },
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload || payload.code !== '0') {
    const msg = payload?.msg || `OKX HTTP ${res.status}`;
    throw new Error(msg);
  }
  return payload.data || [];
}

async function okxPublicGet(requestPath) {
  const res = await fetch(`${OKX_BASE_URL}${requestPath}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload || payload.code !== '0') {
    const msg = payload?.msg || `OKX HTTP ${res.status}`;
    throw new Error(msg);
  }
  return payload.data || [];
}

function isAuthorized(env, request) {
  const expected = (env.PROXY_TOKEN || '').trim();
  if (!expected) return true;
  const auth = request.headers.get('Authorization') || '';
  return auth === `Bearer ${expected}`;
}

function stripHtml(value) {
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeGoldPrice(value) {
  const amount = Number(String(value).replace(/[^\d]/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (amount >= 50000000 && amount <= 500000000) return amount;
  if (amount >= 5000000 && amount < 50000000) return amount * 10;
  if (amount >= 50000 && amount < 500000) return amount * 1000;
  if (amount >= 10000 && amount < 50000) return amount * 10000;
  return null;
}

function parseKimMaiGoldQuote(html) {
  const rows = String(html).match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
  for (const row of rows) {
    const cells = row.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
    const cellTexts = cells.map(stripHtml);
    const labelIndex = cellTexts.findIndex((text) =>
      /vàng\s*999[.,]9\s*phi\s*SJC/i.test(text)
    );
    if (labelIndex < 0) continue;

    const values = cellTexts
      .slice(labelIndex + 1)
      .map(normalizeGoldPrice)
      .filter((amount) => amount !== null);
    if (values.length < 2) {
      throw new Error('Kim Mai gold price row is missing buy/sell values');
    }

    return {
      name: 'Kim Mai 999.9 phi SJC',
      buy: values[0],
      sell: values[1],
      change_buy: 0,
      change_sell: 0,
      currency: 'VND',
    };
  }
  throw new Error('Kim Mai gold price row was not found');
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env, request);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method not allowed' }, 405, cors);
    }

    if (url.pathname === '/health' || url.pathname === '/') {
      return jsonResponse(
        {
          ok: true,
          service: 'real-balance-okx-proxy',
          configured: Boolean(
            env.OKX_API_KEY && env.OKX_API_SECRET && env.OKX_API_PASSPHRASE
          ),
          authRequired: Boolean((env.PROXY_TOKEN || '').trim()),
        },
        200,
        cors
      );
    }

    const isGoldPricePath = url.pathname === '/gold/kim-mai';
    if (!isGoldPricePath && url.pathname !== '/okx/balances') {
      return jsonResponse({ error: 'Not found' }, 404, cors);
    }

    if (!isAuthorized(env, request)) {
      return jsonResponse({ error: 'Unauthorized' }, 401, cors);
    }

    if (isGoldPricePath) {
      try {
        const res = await fetch(
          'https://dantocphattrien.vietnamnet.vn/gia-vang/gia-vang-9999',
          { headers: { Accept: 'text/html' } }
        );
        if (!res.ok) {
          throw new Error(`Kim Mai source HTTP ${res.status}`);
        }
        const quote = parseKimMaiGoldQuote(await res.text());
        return jsonResponse({ quote }, 200, cors);
      } catch (err) {
        return jsonResponse(
          { error: err?.message || 'Kim Mai gold price request failed' },
          502,
          cors
        );
      }
    }

    if (!env.OKX_API_KEY || !env.OKX_API_SECRET || !env.OKX_API_PASSPHRASE) {
      return jsonResponse(
        {
          error:
            'Missing OKX secrets. Set OKX_API_KEY, OKX_API_SECRET, and OKX_API_PASSPHRASE in Cloudflare Worker secrets.',
        },
        500,
        cors
      );
    }

    try {
      const [
        tradingResult,
        fundingResult,
        savingsResult,
        stakingResult,
        tickersResult,
      ] = await Promise.allSettled([
        okxGet(env, '/api/v5/account/balance'),
        okxGet(env, '/api/v5/asset/balances'),
        okxGet(env, '/api/v5/finance/savings/balance'),
        okxGet(env, '/api/v5/finance/staking-defi/orders-active'),
        okxPublicGet('/api/v5/market/tickers?instType=SPOT'),
      ]);

      if (
        tradingResult.status === 'rejected' &&
        fundingResult.status === 'rejected' &&
        savingsResult.status === 'rejected' &&
        stakingResult.status === 'rejected'
      ) {
        return jsonResponse(
          {
            error:
              tradingResult.reason?.message ||
              fundingResult.reason?.message ||
              savingsResult.reason?.message ||
              stakingResult.reason?.message ||
              'Failed to reach OKX API',
          },
          502,
          cors
        );
      }

      const bySymbol = new Map();

      const addAmount = (ccy, qty, usdEq, bucket) => {
        const symbol = String(ccy || '').toUpperCase().trim();
        const amount = Number(qty) || 0;
        const eq = Number(usdEq) || 0;
        if (!symbol || amount <= 0) return;

        const existing = bySymbol.get(symbol) || {
          symbol,
          quantity: 0,
          trading: 0,
          funding: 0,
          earn: 0,
          usdValue: 0,
        };
        existing.quantity += amount;
        existing[bucket] += amount;
        existing.usdValue += eq;
        bySymbol.set(symbol, existing);
      };

      // Trading account details
      if (tradingResult.status === 'fulfilled') {
        const details = tradingResult.value?.[0]?.details || [];
        for (const row of details) {
          const qty =
            Number(row.eq) ||
            Number(row.cashBal) ||
            Number(row.availBal) ||
            0;
          addAmount(row.ccy, qty, row.eqUsd, 'trading');
        }
      }

      // Funding account balances
      if (fundingResult.status === 'fulfilled') {
        for (const row of fundingResult.value || []) {
          addAmount(row.ccy, row.bal, 0, 'funding');
        }
      }

      // Earn: Simple Earn / Flexible Savings
      if (savingsResult.status === 'fulfilled') {
        for (const row of savingsResult.value || []) {
          addAmount(row.ccy, row.amt, 0, 'earn');
        }
      }

      // Earn: Staking / DeFi / On-chain Earn active orders
      if (stakingResult.status === 'fulfilled') {
        for (const order of stakingResult.value || []) {
          const invested = Array.isArray(order.investData) ? order.investData : [];
          for (const inv of invested) {
            addAmount(inv.ccy, inv.amt, 0, 'earn');
          }
        }
      }

      // Build SPOT USD price lookup so Funding & Earn-only coins are valued accurately
      const tickerPrices = new Map();
      const tickerPriority = new Map();
      if (tickersResult.status === 'fulfilled') {
        const quoteRank = { USDT: 3, USDC: 2, USD: 1 };
        for (const row of tickersResult.value || []) {
          const instId = String(row.instId || '').toUpperCase();
          const sep = instId.indexOf('-');
          if (sep === -1) continue;
          const base = instId.slice(0, sep);
          const quote = instId.slice(sep + 1);
          const rank = quoteRank[quote];
          const last = Number(row.last) || 0;
          if (!rank || last <= 0) continue;
          if ((tickerPriority.get(base) || 0) < rank) {
            tickerPriority.set(base, rank);
            tickerPrices.set(base, last);
          }
        }
      }

      // Compute unitPrice from trading eqUsd, stablecoin peg, or OKX SPOT ticker
      const balances = [];
      for (const item of bySymbol.values()) {
        const isStable = ['USDT', 'USDC', 'USD', 'FDUSD', 'DAI'].includes(item.symbol);
        const minQty = isStable ? 0.01 : 0.00001;
        if (item.quantity < minQty) continue;

        let unitPrice = 0;
        if (item.trading > 0 && item.usdValue > 0) {
          unitPrice = item.usdValue / item.trading;
        } else if (isStable) {
          unitPrice = 1;
        } else if (tickerPrices.get(item.symbol) > 0) {
          unitPrice = tickerPrices.get(item.symbol);
        }

        const totalUsd =
          item.usdValue > 0 && item.funding === 0 && item.earn === 0
            ? item.usdValue
            : unitPrice > 0
              ? item.quantity * unitPrice
              : item.usdValue;

        balances.push({
          symbol: item.symbol,
          quantity: Number(item.quantity.toFixed(8)),
          trading: Number(item.trading.toFixed(8)),
          funding: Number(item.funding.toFixed(8)),
          earn: Number(item.earn.toFixed(8)),
          unitPrice: Number(unitPrice.toFixed(6)),
          usdValue: Number(totalUsd.toFixed(2)),
        });
      }

      balances.sort((a, b) => b.usdValue - a.usdValue || a.symbol.localeCompare(b.symbol));

      return jsonResponse(
        {
          source: 'okx_exchange',
          syncedAt: new Date().toISOString(),
          balances,
          warnings: [
            ...(tradingResult.status === 'rejected'
              ? [`Trading account: ${tradingResult.reason?.message || 'unavailable'}`]
              : []),
            ...(fundingResult.status === 'rejected'
              ? [`Funding account: ${fundingResult.reason?.message || 'unavailable'}`]
              : []),
            ...(savingsResult.status === 'rejected'
              ? [`Earn (Savings): ${savingsResult.reason?.message || 'unavailable'}`]
              : []),
            ...(stakingResult.status === 'rejected'
              ? [`Earn (Staking/DeFi): ${stakingResult.reason?.message || 'unavailable'}`]
              : []),
          ],
        },
        200,
        cors
      );
    } catch (err) {
      return jsonResponse(
        { error: err?.message || 'Internal proxy error' },
        500,
        cors
      );
    }
  },
};
