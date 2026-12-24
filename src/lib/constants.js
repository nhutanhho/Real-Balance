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
