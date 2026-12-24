import { fetchLiveCryptoPrices } from './storage';

export function normalizeProxyUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  // Allow user to paste either the base URL or full /okx/balances endpoint
  return trimmed.replace(/\/okx\/balances$/i, '');
}

export async function fetchOkxExchangeHoldings(rawProxyUrl, accessToken = '') {
  const baseUrl = normalizeProxyUrl(rawProxyUrl);
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error('INVALID_URL');
  }

  const headers = {};
  const cleanToken = (accessToken || '').trim();
  if (cleanToken) {
    headers.Authorization = `Bearer ${cleanToken}`;
  }

  const res = await fetch(`${baseUrl}/okx/balances`, {
    method: 'GET',
    headers,
  });

  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload || !Array.isArray(payload.balances)) {
    throw new Error(payload?.error || `HTTP_${res.status}`);
  }

  const rawBalances = payload.balances;
  // Fill missing prices (e.g. Funding-only coins) via CoinGecko
  const needPrice = rawBalances
    .filter((b) => !(Number(b.unitPrice) > 0))
    .map((b) => b.symbol);

  let priceMap = {};
  if (needPrice.length > 0) {
    try {
      priceMap = await fetchLiveCryptoPrices(needPrice);
    } catch {
      // Fallback to whatever unitPrice the proxy returned
    }
  }

  const now = payload.syncedAt || new Date().toISOString();
  const holdings = rawBalances.map((item) => {
    const symbol = String(item.symbol || '').toUpperCase();
    const isStable = ['USDT', 'USDC', 'USD', 'FDUSD', 'DAI'].includes(symbol);
    let unitPrice = Number(item.unitPrice) || 0;
    if (unitPrice <= 0 && priceMap[symbol]?.usd) {
      unitPrice = priceMap[symbol].usd;
    } else if (unitPrice <= 0 && isStable) {
      unitPrice = 1;
    }

    const parts = [];
    if (item.trading > 0) parts.push(`Trading: ${Number(item.trading).toFixed(4).replace(/\.?0+$/, '')}`);
    if (item.funding > 0) parts.push(`Funding: ${Number(item.funding).toFixed(4).replace(/\.?0+$/, '')}`);
    if (item.earn > 0) parts.push(`Earn: ${Number(item.earn).toFixed(4).replace(/\.?0+$/, '')}`);

    return {
      id: `okx_ex_${symbol.toLowerCase()}`,
      category: 'crypto',
      name: `${symbol} (OKX Exchange)`,
      symbol,
      institution: 'OKX Exchange',
      currency: 'USD',
      quantity: Number(item.quantity) || 0,
      unitPrice,
      note: parts.join(' • '),
      source: 'okx_exchange',
      updatedAt: now,
    };
  });

  return {
    baseUrl,
    holdings,
    syncedAt: now,
    warnings: payload.warnings || [],
  };
}
