const EMPTY_DEFAULTS = Object.freeze({});

export function normalizeStockSymbol(symbol) {
  return String(symbol ?? '').trim().toUpperCase();
}

export function getStockFeeDefaults(defaultsBySymbol, symbol) {
  const key = normalizeStockSymbol(symbol);
  if (!key) return EMPTY_DEFAULTS;

  const defaults = defaultsBySymbol?.[key];
  return defaults && typeof defaults === 'object' && !Array.isArray(defaults)
    ? defaults
    : EMPTY_DEFAULTS;
}

export function mergeStockFeeDefaults(defaultsBySymbol, symbol, rates) {
  const key = normalizeStockSymbol(symbol);
  if (!key) return defaultsBySymbol || {};

  return {
    ...(defaultsBySymbol || {}),
    [key]: {
      ...getStockFeeDefaults(defaultsBySymbol, key),
      ...rates,
    },
  };
}
