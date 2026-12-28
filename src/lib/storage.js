import {
  CRYPTO_COINGECKO_IDS,
  DEFAULT_USD_TO_VND,
  GOLD_GRAMS_PER_UNIT,
  GOLD_PRICE_TYPES,
} from './constants.js';
import { getAssetValueInCurrency } from './format.js';

const STORAGE_KEY = 'real_balance_state_v1';

export function buildDemoState() {
  const now = new Date();
  const daysAgo = (n) => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return d.toISOString();
  };

  const assets = [
    {
      id: 'demo-bank-1',
      category: 'bank',
      name: 'Vietcombank Checking',
      institution: 'VCB',
      currency: 'VND',
      balance: 48500000,
      note: 'Salary & daily spending',
      updatedAt: daysAgo(0),
    },
    {
      id: 'demo-bank-2',
      category: 'bank',
      name: 'Techcombank Savings',
      institution: 'TCB',
      currency: 'VND',
      balance: 120000000,
      note: 'Emergency fund',
      updatedAt: daysAgo(1),
    },
    {
      id: 'demo-cash-1',
      category: 'cash',
      name: 'Wallet Cash',
      institution: 'Cash on hand',
      currency: 'VND',
      balance: 4200000,
      note: '',
      updatedAt: daysAgo(0),
    },
    {
      id: 'demo-cash-2',
      category: 'cash',
      name: 'USD Reserve',
      institution: 'Home safe',
      currency: 'USD',
      balance: 600,
      note: 'Travel cash',
      updatedAt: daysAgo(4),
    },
    {
      id: 'demo-stock-1',
      category: 'stocks',
      name: 'FPT Corporation',
      symbol: 'FPT',
      institution: 'SSI',
      currency: 'VND',
      quantity: 450,
      unitPrice: 138000,
      note: 'Long-term VN tech',
      updatedAt: daysAgo(1),
    },
    {
      id: 'demo-stock-2',
      category: 'stocks',
      name: 'Vanguard S&P 500 ETF',
      symbol: 'VOO',
      institution: 'IBKR',
      currency: 'USD',
      quantity: 4.5,
      unitPrice: 540,
      note: 'US index ETF',
      updatedAt: daysAgo(2),
    },
    {
      id: 'demo-crypto-1',
      category: 'crypto',
      name: 'Bitcoin',
      symbol: 'BTC',
      institution: 'Cold wallet',
      currency: 'USD',
      quantity: 0.045,
      unitPrice: 92000,
      note: 'Long-term hold',
      updatedAt: daysAgo(0),
    },
    {
      id: 'demo-crypto-2',
      category: 'crypto',
      name: 'Ethereum',
      symbol: 'ETH',
      institution: 'Ledger',
      currency: 'USD',
      quantity: 0.85,
      unitPrice: 3100,
      note: '',
      updatedAt: daysAgo(0),
    },
    {
      id: 'demo-gold-1',
      category: 'gold',
      name: '9999 Gold Rings',
      unit: 'chi',
      institution: 'PNJ / Doji',
      currency: 'VND',
      quantity: 8,
      unitPrice: 8650000,
      note: 'Stored safely',
      updatedAt: daysAgo(3),
    },
  ];

  // Historical snapshots stored in VND as canonical reference with fx rate
  const snapshots = [
    {
      id: 'snap-1',
      date: daysAgo(150),
      totalVnd: 432000000,
      usdToVnd: 25200,
      note: 'Sample history',
    },
    {
      id: 'snap-2',
      date: daysAgo(120),
      totalVnd: 451500000,
      usdToVnd: 25250,
      note: 'Sample history',
    },
    {
      id: 'snap-3',
      date: daysAgo(90),
      totalVnd: 468200000,
      usdToVnd: 25300,
      note: 'Sample history',
    },
    {
      id: 'snap-4',
      date: daysAgo(60),
      totalVnd: 484900000,
      usdToVnd: 25350,
      note: 'Sample history',
    },
    {
      id: 'snap-5',
      date: daysAgo(30),
      totalVnd: 506800000,
      usdToVnd: 25380,
      note: 'Sample history',
    },
    {
      id: 'snap-6',
      date: daysAgo(7),
      totalVnd: 534200000,
      usdToVnd: 25400,
      note: 'Last week',
    },
  ];

  return {
    assets,
    snapshots,
    wallets: [],
    settings: {
      currency: 'VND',
      usdToVnd: DEFAULT_USD_TO_VND,
      theme: 'system',
      language: 'en',
      privacyMode: false,
      pin: '',
      isDemo: true,
      lastRatesUpdatedAt: null,
      okxProxyUrl: '',
      okxProxyToken: '',
      goldPriceProxyUrl: '',
      goldPriceProxyToken: '',
      okxLastSyncedAt: null,
      autoWeeklySnapshot: true,
      lastAutoSnapshotWeek: null,
    },
  };
}

export function buildEmptyState(currentSettings = {}) {
  return {
    assets: [],
    snapshots: [],
    wallets: [],
    settings: {
      currency: currentSettings.currency || 'VND',
      usdToVnd: currentSettings.usdToVnd || DEFAULT_USD_TO_VND,
      theme: currentSettings.theme || 'system',
      language: currentSettings.language || 'en',
      privacyMode: false,
      pin: currentSettings.pin || '',
      isDemo: false,
      lastRatesUpdatedAt: currentSettings.lastRatesUpdatedAt || null,
      okxProxyUrl: currentSettings.okxProxyUrl || '',
      okxProxyToken: currentSettings.okxProxyToken || '',
      goldPriceProxyUrl: currentSettings.goldPriceProxyUrl || '',
      goldPriceProxyToken: currentSettings.goldPriceProxyToken || '',
      okxLastSyncedAt: currentSettings.okxLastSyncedAt || null,
      autoWeeklySnapshot:
        currentSettings.autoWeeklySnapshot !== undefined
          ? currentSettings.autoWeeklySnapshot
          : true,
      lastAutoSnapshotWeek: null,
    },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDemoState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.assets)) {
      return buildDemoState();
    }
    return {
      assets: parsed.assets,
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
      wallets: Array.isArray(parsed.wallets) ? parsed.wallets : [],
      settings: {
        currency: 'VND',
        usdToVnd: DEFAULT_USD_TO_VND,
        theme: 'system',
        language: 'en',
        privacyMode: false,
        pin: '',
        isDemo: false,
        lastRatesUpdatedAt: null,
        okxProxyUrl: '',
        okxProxyToken: '',
        goldPriceProxyUrl: '',
        goldPriceProxyToken: '',
        okxLastSyncedAt: null,
        autoWeeklySnapshot: true,
        lastAutoSnapshotWeek: null,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return buildDemoState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function computeTotalVnd(assets, usdToVnd) {
  return assets.reduce((sum, asset) => {
    const val = getAssetValueInCurrency(asset, 'VND', usdToVnd);
    return asset.category === 'debt' ? sum - val : sum + val;
  }, 0);
}

export async function fetchLiveExchangeRate() {
  const res = await fetch('https://open.er-api.com/v6/latest/USD');
  if (!res.ok) throw new Error('FX rate request failed');
  const data = await res.json();
  const rate = data?.rates?.VND;
  if (typeof rate === 'number' && rate > 1000) {
    return Math.round(rate);
  }
  throw new Error('Invalid FX rate data');
}

export async function fetchLiveCryptoPrices(symbols) {
  const ids = [
    ...new Set(
      symbols
        .map((s) => CRYPTO_COINGECKO_IDS[(s || '').toUpperCase().trim()])
        .filter(Boolean)
    ),
  ];
  if (ids.length === 0) return {};

  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
    ids.join(',')
  )}&vs_currencies=usd,vnd`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Crypto price request failed');
  const data = await res.json();

  const priceMap = {};
  for (const [symbol, id] of Object.entries(CRYPTO_COINGECKO_IDS)) {
    if (data[id]) {
      priceMap[symbol] = data[id];
    }
  }
  return priceMap;
}

export async function fetchLiveFmarketPrices(symbols) {
  const targets = new Set(
    symbols.map((s) => (s || '').toUpperCase().trim()).filter(Boolean)
  );
  if (targets.size === 0) return {};

  const res = await fetch('https://api.fmarket.vn/res/products/filter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      types: ['NEW_FUND', 'TRADING_FUND'],
      issuerIds: [],
      sortOrder: 'DESC',
      sortField: 'navTo6Months',
      page: 1,
      pageSize: 200,
      isIpo: false,
      fundAssetTypes: [],
      bondRemainPeriods: [],
      searchField: '',
      isBuyByReward: false,
      thirdAppIds: [],
    }),
  });
  if (!res.ok) throw new Error('Fmarket price request failed');
  const json = await res.json();
  const rows = json?.data?.rows || [];

  const priceMap = {};
  for (const row of rows) {
    const nav = Number(row?.nav);
    if (!Number.isFinite(nav) || nav <= 0) continue;
    const code = String(row.code || '').toUpperCase().trim();
    const shortName = String(row.shortName || '').toUpperCase().trim();
    if (code && targets.has(code)) {
      priceMap[code] = { nav, name: row.name || code };
    }
    if (shortName && targets.has(shortName) && !priceMap[shortName]) {
      priceMap[shortName] = { nav, name: row.name || shortName };
    }
  }
  return priceMap;
}

export async function fetchLiveVnStockPrices(symbols) {
  const codes = [
    ...new Set(
      symbols.map((s) => (s || '').toUpperCase().trim()).filter(Boolean)
    ),
  ];
  if (codes.length === 0) return {};

  const size = Math.max(codes.length * 5, 20);
  const url = `https://api-finfo.vndirect.com.vn/v4/stock_prices?sort=date:desc&q=code:${encodeURIComponent(
    codes.join(',')
  )}&size=${size}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('VN stock price request failed');
  const json = await res.json();
  const rows = Array.isArray(json?.data) ? json.data : [];

  const priceMap = {};
  for (const row of rows) {
    const code = String(row?.code || '').toUpperCase().trim();
    if (!code || priceMap[code]) continue;
    const rawPrice = Number(row?.close) || Number(row?.basicPrice) || 0;
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) continue;
    // VNDirect returns stock/ETF prices in thousand VND
    priceMap[code] = {
      price: Math.round(rawPrice * 1000),
      date: row.date || null,
    };
  }
  return priceMap;
}

const VALID_GOLD_TYPE_CODES = new Set(GOLD_PRICE_TYPES.map((t) => t.id));

export function resolveGoldPriceType(asset) {
  if (!asset || asset.category !== 'gold') return null;

  const explicit = String(asset.goldType || '').trim();
  if (explicit === 'manual') return null;
  if (explicit && VALID_GOLD_TYPE_CODES.has(explicit)) return explicit;

  const sym = String(asset.symbol || '').toUpperCase().trim();
  if (sym && VALID_GOLD_TYPE_CODES.has(sym)) return sym;

  const text = `${asset.name || ''} ${asset.institution || ''}`.toLowerCase();
  if (text.includes('kim mai') || text.includes('kimmai')) {
    return 'KIMMAI9999';
  }
  const isBar =
    text.includes('miếng') ||
    text.includes('mieng') ||
    text.includes('bar');
  const isRing =
    !isBar &&
    (text.includes('nhẫn') ||
      text.includes('nhan') ||
      text.includes('ring') ||
      text.includes('24k') ||
      text.includes('9999'));

  if (
    text.includes('xau') ||
    text.includes('world') ||
    text.includes('thế giới') ||
    text.includes('the gioi')
  ) {
    return 'XAUUSD';
  }
  if (
    text.includes('bảo tín') ||
    text.includes('bao tin') ||
    text.includes('btmc')
  ) {
    return text.includes('sjc') && !isRing ? 'BTSJC' : 'BT9999NTT';
  }
  if (text.includes('pnj')) {
    return isBar ||
      text.includes('sjc') ||
      text.includes('hà nội') ||
      text.includes('ha noi')
      ? 'PQHNVM'
      : 'PQHN24NTT';
  }
  if (text.includes('doji')) {
    if (isRing || text.includes('nữ trang') || text.includes('nu trang')) {
      return 'DOJINHTV';
    }
    return text.includes('hcm') ? 'DOHCML' : 'DOHNL';
  }
  if (text.includes('viettin') || text.includes('vietin')) {
    return 'VIETTINMSJC';
  }
  if (text.includes('sjc')) {
    return isRing ? 'SJ9999' : 'SJL1L10';
  }

  return isRing ? 'SJ9999' : 'SJL1L10';
}

export function computeGoldUnitPrice(
  quote,
  unit = 'chi',
  targetCurrency = 'VND',
  usdToVnd = DEFAULT_USD_TO_VND
) {
  if (!quote) return null;
  // Always use the dealer buy-back (bid) price for realistic liquidation value
  const rawPrice = Number(quote.buy);
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) return null;

  const rate = Number(usdToVnd) > 0 ? Number(usdToVnd) : DEFAULT_USD_TO_VND;
  const grams = GOLD_GRAMS_PER_UNIT[unit] || GOLD_GRAMS_PER_UNIT.chi;
  const quoteCurrency = String(quote.currency || 'VND').toUpperCase();

  if (quoteCurrency === 'USD') {
    // XAUUSD is quoted in USD per troy oz (31.1034768g)
    const usdPerUnit = rawPrice * (grams / GOLD_GRAMS_PER_UNIT.oz);
    if (targetCurrency === 'VND') {
      return Math.round(usdPerUnit * rate);
    }
    return Number(usdPerUnit.toFixed(2));
  }

  // Domestic VN gold prices are quoted in VND per lượng (37.5g = 10 chỉ)
  const vndPerUnit = rawPrice * (grams / GOLD_GRAMS_PER_UNIT.luong);
  if (targetCurrency === 'USD') {
    return Number((vndPerUnit / rate).toFixed(2));
  }
  return Math.round(vndPerUnit);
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

function parseGoldPriceAmount(value) {
  const amount = Number(String(value).replace(/[^\d]/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  // The source may quote VND/lượng, VND/chỉ, or thousands of VND.
  if (amount >= 50000000 && amount <= 500000000) return amount;
  if (amount >= 5000000 && amount < 50000000) return amount * 10;
  if (amount >= 50000 && amount < 500000) return amount * 1000;
  if (amount >= 10000 && amount < 50000) return amount * 10000;
  return null;
}

export function parseKimMaiGoldQuote(html) {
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
      .map(parseGoldPriceAmount)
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

export async function fetchLiveGoldPrices({
  proxyUrl = '',
  proxyToken = '',
} = {}) {
  const goldProxyBase = String(proxyUrl)
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/okx\/balances$/i, '');
  const goldHeaders = {};
  const cleanToken = String(proxyToken).trim();
  if (cleanToken) goldHeaders.Authorization = `Bearer ${cleanToken}`;

  const [vangResult, pnjResult, kimMaiResult] = await Promise.allSettled([
    fetch('https://www.vang.today/api/prices').then(async (res) => {
      if (!res.ok) throw new Error('Gold price request failed');
      const json = await res.json();
      if (!json?.success || !json?.prices || typeof json.prices !== 'object') {
        throw new Error('Invalid gold price data');
      }
      return json.prices;
    }),
    fetch('https://edge-api.pnj.io/ecom-frontend/v1/get-gold-price?zone=00').then(
      async (res) => {
        if (!res.ok) throw new Error('PNJ gold price request failed');
        const json = await res.json();
        if (!Array.isArray(json?.data)) {
          throw new Error('Invalid PNJ gold price data');
        }
        return json.data;
      }
    ),
    goldProxyBase
      ? fetch(`${goldProxyBase}/gold/kim-mai`, { headers: goldHeaders }).then(
          async (res) => {
            const payload = await res.json().catch(() => null);
            if (!res.ok || !payload?.quote) {
              throw new Error(
                payload?.error || 'Kim Mai gold proxy request failed'
              );
            }
            return payload.quote;
          }
        )
      : fetch('https://dantocphattrien.vietnamnet.vn/gia-vang/gia-vang-9999')
          .then(async (res) => {
            if (!res.ok) throw new Error('Kim Mai gold price request failed');
            return parseKimMaiGoldQuote(await res.text());
          }),
  ]);

  const prices =
    vangResult.status === 'fulfilled' ? { ...vangResult.value } : {};

  if (pnjResult.status === 'fulfilled') {
    const n24k = pnjResult.value.find((item) => item?.masp === 'N24K');
    const buy = Number(n24k?.giamua);
    const sell = Number(n24k?.giaban);
    if (Number.isFinite(buy) && buy > 0) {
      // PNJ API quotes in 1,000 VND/chỉ; convert to VND/lượng (x 10,000)
      prices.PQHN24NTT = {
        name: n24k.tensp || 'PNJ 24K',
        buy: buy * 10000,
        sell: Number.isFinite(sell) && sell > 0 ? sell * 10000 : buy * 10000,
        change_buy: 0,
        change_sell: 0,
        currency: 'VND',
      };
    }
  }

  if (kimMaiResult.status === 'fulfilled') {
    prices.KIMMAI9999 = kimMaiResult.value;
  }

  if (Object.keys(prices).length === 0) {
    throw new Error('Gold price request failed');
  }

  return prices;
}

