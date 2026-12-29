export function isDebtAsset(asset) {
  return asset?.category === 'debt';
}

export function getAssetNativeValue(asset) {
  if (!asset) return 0;
  if (
    asset.category === 'bank' ||
    asset.category === 'cash' ||
    asset.category === 'debt'
  ) {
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

function sortHistoryChrono(history = []) {
  if (!Array.isArray(history) || history.length === 0) return [];
  return history
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      const da = String(a.entry.date || '');
      const db = String(b.entry.date || '');
      if (da !== db) return da.localeCompare(db);
      const ca = String(a.entry.createdAt || '');
      const cb = String(b.entry.createdAt || '');
      if (ca !== cb) return ca.localeCompare(cb);
      return a.idx - b.idx;
    })
    .map(({ entry }) => entry);
}

function getHistoryDateKey(value) {
  const text = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function buildHistoricalNetWorthPoints(
  assets = [],
  snapshots = [],
  usdToVnd
) {
  const snapshotsByDate = new Map();
  for (const snapshot of snapshots) {
    const dateKey = getHistoryDateKey(snapshot.date);
    const totalVnd = Number(snapshot.totalVnd);
    if (!dateKey || !Number.isFinite(totalVnd)) continue;

    const previous = snapshotsByDate.get(dateKey);
    if (
      !previous ||
      new Date(snapshot.date).getTime() >= new Date(previous.date).getTime()
    ) {
      snapshotsByDate.set(dateKey, snapshot);
    }
  }

  const histories = assets.map((asset) => ({
    asset,
    entries: sortHistoryChrono(asset.history).filter((entry) =>
      getHistoryDateKey(entry.date)
    ),
  }));
  const historyDates = histories.flatMap(({ entries }) =>
    entries.map((entry) => getHistoryDateKey(entry.date))
  );
  const dates = [...new Set([...snapshotsByDate.keys(), ...historyDates])].sort();

  return dates.map((dateKey) => {
    const snapshot = snapshotsByDate.get(dateKey);
    if (snapshot) {
      return {
        id: snapshot.id,
        date: snapshot.date,
        totalVnd: Number(snapshot.totalVnd),
        source: 'snapshot',
        isEstimated: false,
      };
    }

    let isEstimated = false;
    const totalVnd = histories.reduce((sum, { asset, entries }) => {
      if (entries.length === 0) {
        isEstimated = true;
        const currentValue = getAssetValueInCurrency(asset, 'VND', usdToVnd);
        return sum + (asset.category === 'debt' ? -currentValue : currentValue);
      }

      const currentAmount =
        asset.category === 'bank' ||
        asset.category === 'cash' ||
        asset.category === 'debt'
          ? Number(asset.balance) || 0
          : Number(asset.quantity) || 0;
      const laterDeltas = entries.reduce((delta, entry) => {
        return getHistoryDateKey(entry.date) > dateKey
          ? delta + (Number(entry.delta) || 0)
          : delta;
      }, 0);
      const amountAtDate = roundAmount(currentAmount - laterDeltas);
      let nativeValue = amountAtDate;

      if (
        asset.category !== 'bank' &&
        asset.category !== 'cash' &&
        asset.category !== 'debt'
      ) {
        let historicalPrice = null;
        for (let i = entries.length - 1; i >= 0; i -= 1) {
          const entry = entries[i];
          const unitPrice = Number(entry.unitPrice);
          if (
            getHistoryDateKey(entry.date) <= dateKey &&
            Number.isFinite(unitPrice) &&
            unitPrice > 0
          ) {
            historicalPrice = unitPrice;
            break;
          }
        }
        if (historicalPrice === null) {
          historicalPrice = Number(asset.unitPrice) || 0;
          if (amountAtDate !== 0) isEstimated = true;
        }
        nativeValue = amountAtDate * historicalPrice;
      }

      const valueVnd = convertCurrency(
        nativeValue,
        asset.currency || 'VND',
        'VND',
        usdToVnd
      );
      return sum + (asset.category === 'debt' ? -valueVnd : valueVnd);
    }, 0);

    return {
      id: `asset-history-${dateKey}`,
      date: dateKey,
      totalVnd,
      source: 'asset-history',
      isEstimated,
    };
  });
}

export function getCashDividendBreakdown(entry) {
  if (!entry || entry.type !== 'stock-dividend-cash') {
    return { gross: 0, taxRate: 0, tax: 0, net: 0 };
  }

  const gross =
    Number(entry.cashDividendAmount) ||
    Number(entry.dividendAmount) ||
    0;
  const storedTaxRate = Number(entry.cashDividendTaxRate);
  const taxRate =
    Number.isFinite(storedTaxRate) && storedTaxRate >= 0
      ? storedTaxRate
      : 0;
  const storedTax = Number(entry.cashDividendTaxAmount);
  const tax =
    gross > 0 && Number.isFinite(storedTax) && storedTax >= 0
      ? storedTax
      : Math.round(gross * taxRate / 100);
  const storedNet = Number(entry.cashDividendNetAmount);
  const net =
    gross > 0 && Number.isFinite(storedNet) && storedNet >= 0
      ? storedNet
      : Math.round(gross - tax);

  return { gross, taxRate, tax, net };
}

export function getAssetCostBasis(asset) {
  if (
    !asset ||
    asset.category === 'bank' ||
    asset.category === 'cash' ||
    asset.category === 'debt'
  ) {
    return null;
  }

  const chrono = sortHistoryChrono(asset.history);
  let qty = 0;
  let poolCost = 0;
  let realizedProfit = 0;
  let hasRealized = false;
  let hasCostHistory = false;

  for (const entry of chrono) {
    const d = Number(entry.delta) || 0;
    const p = Number(entry.unitPrice) || 0;
    const entryType = String(entry.type || '');

    if (asset.category === 'stocks' && entryType === 'stock-dividend-cash') {
      const cashDividend =
        Number(entry.cashDividendAmount) ||
        Number(entry.dividendAmount) ||
        0;
      if (cashDividend > 0) {
        poolCost = Math.max(0, poolCost - cashDividend);
      }
    } else if (
      asset.category === 'stocks' &&
      entryType === 'stock-bonus'
    ) {
      const bonusQty =
        d > 0
          ? d
          : Math.abs(Number(entry.bonusShares) || 0);
      if (bonusQty > 0) {
        qty = roundAmount(qty + bonusQty);
      }
    } else if (d > 0) {
      qty = roundAmount(qty + d);
      if (p > 0) {
        const buyFeeRate =
          asset.category === 'stocks' ? Number(entry.buyFeeRate) || 0 : 0;
        poolCost += d * p * (1 + buyFeeRate / 100);
        hasCostHistory = true;
      }
    } else if (d < 0 && qty > 0) {
      const sellQty = -d;
      const avgNow = poolCost / qty;
      const matchedQty = Math.min(sellQty, qty);
      if (p > 0) {
        const grossProceeds = sellQty * p;
        const sellFeeRate =
          asset.category === 'stocks' ? Number(entry.sellFeeRate) || 0 : 0;
        const sellTaxRate =
          asset.category === 'stocks' ? Number(entry.sellTaxRate) || 0 : 0;
        realizedProfit +=
          matchedQty * (p - avgNow) -
          (grossProceeds * (sellFeeRate + sellTaxRate)) / 100;
        hasRealized = true;
      }
      qty = roundAmount(qty - matchedQty);
      if (qty <= 1e-9) {
        qty = 0;
        poolCost = 0;
      } else {
        poolCost = Math.max(0, poolCost - matchedQty * avgNow);
      }
    }
  }

  const avgBuyPrice = qty > 0 && poolCost > 0 ? poolCost / qty : null;
  return {
    avgBuyPrice,
    poolCost,
    trackedQty: qty,
    realizedProfit,
    hasRealized,
    hasCostHistory,
  };
}

export function getAssetAvgBuyPrice(asset) {
  const info = getAssetCostBasis(asset);
  return info ? info.avgBuyPrice : null;
}

export function getAssetPnL(asset) {
  const info = getAssetCostBasis(asset);
  if (!info || info.avgBuyPrice === null || info.avgBuyPrice <= 0) return null;
  const qty = Number(asset.quantity) || 0;
  const currentPrice = Number(asset.unitPrice) || 0;
  if (qty <= 0 || currentPrice <= 0) return null;

  const costBasis = qty * info.avgBuyPrice;
  const currentValue = qty * currentPrice;
  const profit = currentValue - costBasis;
  const percent = (profit / costBasis) * 100;
  const realizedProfit = info.hasRealized ? info.realizedProfit : 0;

  return {
    avgBuyPrice: info.avgBuyPrice,
    costBasis,
    currentValue,
    profit,
    percent,
    realizedProfit,
    hasRealized: info.hasRealized,
    totalProfit: profit + realizedProfit,
  };
}

export function formatSignedMoney(amount, currency = 'VND', { compact = false } = {}) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const sign = num > 0 ? '+' : num < 0 ? '−' : '';
  if (compact) {
    const useCompact =
      (currency === 'VND' && abs >= 1_000_000) ||
      (currency === 'USD' && abs >= 10_000);
    if (useCompact) {
      return `${sign}${formatCompact(abs, currency)}`;
    }
  }
  return `${sign}${formatMoney(abs, currency)}`;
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

const GOLD_UNIT_LABELS = {
  chi: 'chỉ',
  luong: 'lượng',
  gram: 'gram',
  oz: 'oz',
};

export function formatGoldUnit(unit = 'chi') {
  return GOLD_UNIT_LABELS[unit] || unit || 'chỉ';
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

export function formatNumericDate(iso) {
  const parts = String(iso || '').split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    if (y && m && d) return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
  }
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso || '');
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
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

export function sanitizeDecimalInput(raw) {
  let s = String(raw ?? '').replace(/[^\d.,]/g, '');
  if (!s) return '';

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    // Whichever separator appears last is treated as the decimal point
    if (s.lastIndexOf('.') > s.lastIndexOf(',')) {
      s = s.replace(/,/g, '');
    } else {
      s = s.replace(/\./g, '').replace(/,/g, '.');
    }
  } else if (hasComma) {
    const commaCount = (s.match(/,/g) || []).length;
    s = commaCount === 1 ? s.replace(',', '.') : s.replace(/,/g, '');
  }

  const firstDot = s.indexOf('.');
  if (firstDot !== -1) {
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, '');
  }
  return s;
}

export function parseDecimalInput(raw) {
  const cleaned = sanitizeDecimalInput(raw);
  if (!cleaned || cleaned === '.') return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

export function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function todayDateKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function roundAmount(value, decimals = 8) {
  const num = Number(value) || 0;
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(decimals));
}

export function buildHistoryTimeline(history = []) {
  if (!Array.isArray(history) || history.length === 0) return [];
  const sorted = sortHistoryChrono(history);

  let running = 0;
  const chrono = sorted.map((entry) => {
    running = roundAmount(running + (Number(entry.delta) || 0));
    return {
      ...entry,
      totalAfter: running,
    };
  });

  return chrono.reverse();
}
