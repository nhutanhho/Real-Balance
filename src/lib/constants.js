export const CATEGORIES = [
  {
    id: 'bank',
    label: 'Bank',
    fullLabel: 'Bank Accounts',
    color: 'var(--cat-bank)',
    soft: 'var(--cat-bank-soft)',
    defaultCurrency: 'VND',
    mode: 'balance',
  },
  {
    id: 'cash',
    label: 'Cash',
    fullLabel: 'Cash',
    color: 'var(--cat-cash)',
    soft: 'var(--cat-cash-soft)',
    defaultCurrency: 'VND',
    mode: 'balance',
  },
  {
    id: 'stocks',
    label: 'Stocks',
    fullLabel: 'Stocks & ETFs',
    color: 'var(--cat-stocks)',
    soft: 'var(--cat-stocks-soft)',
    defaultCurrency: 'VND',
    mode: 'quantity',
  },
  {
    id: 'crypto',
    label: 'Crypto',
    fullLabel: 'Crypto',
    color: 'var(--cat-crypto)',
    soft: 'var(--cat-crypto-soft)',
    defaultCurrency: 'USD',
    mode: 'quantity',
  },
  {
    id: 'gold',
    label: 'Gold',
    fullLabel: 'Gold',
    color: 'var(--cat-gold)',
    soft: 'var(--cat-gold-soft)',
    defaultCurrency: 'VND',
    mode: 'gold',
  },
  {
    id: 'debt',
    label: 'Debt',
    fullLabel: 'Debts & Loans',
    color: 'var(--cat-debt)',
    soft: 'var(--cat-debt-soft)',
    defaultCurrency: 'VND',
    mode: 'balance',
    isLiability: true,
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const GOLD_UNITS = [
  { id: 'chi', label: 'chỉ (3.75g)' },
  { id: 'luong', label: 'lượng (37.5g)' },
  { id: 'gram', label: 'gram' },
  { id: 'oz', label: 'troy oz' },
];

export const GOLD_GRAMS_PER_UNIT = {
  chi: 3.75,
  luong: 37.5,
  gram: 1,
  oz: 31.1034768,
};

export const GOLD_PRICE_TYPES = [
  { id: 'SJL1L10', label: 'SJC 9999 (Vàng miếng)', labelEn: 'SJC 9999 (Bars)' },
  { id: 'SJ9999', label: 'SJC 9999 (Nhẫn)', labelEn: 'SJC 9999 (Rings)' },
  { id: 'KIMMAI9999', label: 'Kim Mai 999.9 phi SJC (ước tính: PNJ - 1 triệu/lượng)', labelEn: 'Kim Mai 999.9 non-SJC (estimate: PNJ - VND 1M/luong)' },
  { id: 'BT9999NTT', label: 'Bảo Tín 9999 (Nhẫn)', labelEn: 'Bao Tin 9999 (Rings)' },
  { id: 'BTSJC', label: 'Bảo Tín SJC', labelEn: 'Bao Tin SJC' },
  { id: 'PQHN24NTT', label: 'PNJ 24K (Nhẫn trơn)', labelEn: 'PNJ 24K (Rings)' },
  { id: 'PQHNVM', label: 'PNJ (Vàng miếng)', labelEn: 'PNJ (Bars)' },
  { id: 'DOHNL', label: 'DOJI Hà Nội', labelEn: 'DOJI Hanoi' },
  { id: 'DOHCML', label: 'DOJI HCM', labelEn: 'DOJI HCM' },
  { id: 'DOJINHTV', label: 'DOJI Nữ trang / Nhẫn', labelEn: 'DOJI Jewelry / Rings' },
  { id: 'VNGSJC', label: 'VN Gold SJC', labelEn: 'VN Gold SJC' },
  { id: 'VIETTINMSJC', label: 'Viettin SJC', labelEn: 'Viettin SJC' },
  { id: 'XAUUSD', label: 'Vàng thế giới (XAU/USD)', labelEn: 'World Gold (XAU/USD)' },
];

export const CRYPTO_COINGECKO_IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  BNB: 'binancecoin',
  USDT: 'tether',
  USDC: 'usd-coin',
  XRP: 'ripple',
  ADA: 'cardano',
  TON: 'the-open-network',
  DOGE: 'dogecoin',
  SUI: 'sui',
  AVAX: 'avalanche-2',
  DOT: 'polkadot',
  LINK: 'chainlink',
  POL: 'polygon-ecosystem-token',
  MATIC: 'matic-network',
  WBTC: 'bitcoin',
};

export const DEFAULT_USD_TO_VND = 25400;
