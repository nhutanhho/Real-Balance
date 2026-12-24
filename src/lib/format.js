export function getAssetNativeValue(asset) {
  if (!asset) return 0;
  if (asset.category === 'bank' || asset.category === 'cash') {
    return Number(asset.balance) || 0;
  }
  const qty = Number(asset.quantity) || 0;
  const price = Number(asset.unitPrice) || 0;
  return qty * price;
}

export function convertCurrency(amount, fromCurrency, toCurrency, usdToVnd) {
  const rate = Number(usdToVnd) > 0 ? Number(usdToVnd) : 25400;
  if (fromCurrency === toCurrency) return amount;
  if (fromCurrency === 'USD' && toCurrency === 'VND') return amount * rate;
  if (fromCurrency === 'VND' && toCurrency === 'USD') return amount / rate;
  return amount;
}

export function getAssetValueInCurrency(asset, targetCurrency, usdToVnd) {
  const native = getAssetNativeValue(asset);
  return convertCurrency(native, asset.currency || 'VND', targetCurrency, usdToVnd);
}

export function formatMoney(amount, currency = 'VND', { masked = false } = {}) {
  if (masked) {
    return currency === 'VND' ? '•••••••• ₫' : '$••••••';
  }
  const num = Number(amount) || 0;
  if (currency === 'VND') {
    return (
      new Intl.NumberFormat('vi-VN', {
        maximumFractionDigits: 0,
      }).format(Math.round(num)) + ' ₫'
    );
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(num) >= 1000 ? 0 : 2,
  }).format(num);
}

export function formatCompact(amount, currency = 'VND', { masked = false } = {}) {
  if (masked) return '••••';
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';

  if (currency === 'VND') {
    if (abs >= 1_000_000_000) {
      return `${sign}${(abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 1 : 2)}B ₫`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)}M ₫`;
    }
    if (abs >= 1_000) {
      return `${sign}${(abs / 1_000).toFixed(0)}K ₫`;
    }
    return `${sign}${Math.round(abs)} ₫`;
  }

  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatNumber(value, maxDecimals = 4) {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: maxDecimals,
  }).format(Number(value) || 0);
}

export function formatSignedPercent(pct) {
  const num = Number(pct) || 0;
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

export function formatShortDate(iso, lang = 'en') {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(iso, lang = 'en') {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getWeekKey(input = new Date()) {
  const src = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(src.getTime())) return '';
  const d = new Date(Date.UTC(src.getFullYear(), src.getMonth(), src.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
