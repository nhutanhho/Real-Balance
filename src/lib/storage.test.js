import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildHistoricalNetWorthPoints,
  getAssetCostBasis,
  getAssetPnL,
} from './format.js';
import {
  buildEmptyState,
  fetchLiveGoldPrices,
  loadState,
  resolveGoldPriceType,
  saveState,
} from './storage.js';

test('persists stock fee defaults in app settings and supports older saved data', () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage'
  );
  const data = new Map();
  let savedKey = '';
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key) {
        return data.get(key) ?? null;
      },
      setItem(key, value) {
        savedKey = key;
        data.set(key, value);
      },
    },
  });

  try {
    const defaults = {
      FPT: { buyFeeRate: 0.15, sellFeeRate: 0.2, sellTaxRate: 0.1 },
    };
    saveState(buildEmptyState({ stockFeeDefaults: defaults }));
    assert.deepEqual(loadState().settings.stockFeeDefaults, defaults);

    data.set(savedKey, JSON.stringify({ assets: [], settings: {} }));
    assert.deepEqual(loadState().settings.stockFeeDefaults, {});
  } finally {
    if (!originalLocalStorage) {
      delete globalThis.localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    }
  }
});

test('includes stock purchase costs and deducts sale fees and tax from realized P&L', () => {
  const asset = {
    category: 'stocks',
    quantity: 6,
    unitPrice: 110,
    history: [
      {
        date: '2025-01-01',
        delta: 10,
        unitPrice: 100,
        buyFeeRate: 2,
      },
      {
        date: '2025-01-02',
        delta: -4,
        unitPrice: 120,
        sellFeeRate: 1,
        sellTaxRate: 0.1,
      },
    ],
  };

  const costBasis = getAssetCostBasis(asset);
  const pnl = getAssetPnL(asset);

  assert.equal(costBasis.poolCost, 612);
  assert.equal(costBasis.avgBuyPrice, 102);
  assert.ok(Math.abs(costBasis.realizedProfit - 66.72) < 1e-9);
  assert.equal(pnl.costBasis, 612);
  assert.equal(pnl.profit, 48);
  assert.ok(Math.abs(pnl.totalProfit - 114.72) < 1e-9);
});

test('treats stock histories without fee rates as zero-cost transactions', () => {
  const asset = {
    category: 'stocks',
    quantity: 2,
    unitPrice: 120,
    history: [
      { date: '2025-01-01', delta: 5, unitPrice: 100 },
      { date: '2025-01-02', delta: -3, unitPrice: 120 },
    ],
  };

  const costBasis = getAssetCostBasis(asset);
  assert.equal(costBasis.poolCost, 200);
  assert.equal(costBasis.realizedProfit, 60);
});

test('keeps total cost and reduces average price for bonus or split shares', () => {
  const costBasis = getAssetCostBasis({
    category: 'stocks',
    quantity: 15,
    unitPrice: 80,
    history: [
      { date: '2025-01-01', delta: 10, unitPrice: 100 },
      { date: '2025-02-01', delta: 5, type: 'stock-bonus' },
    ],
  });

  assert.equal(costBasis.poolCost, 1000);
  assert.equal(costBasis.trackedQty, 15);
  assert.ok(Math.abs(costBasis.avgBuyPrice - 1000 / 15) < 1e-9);
});

test('deducts cash dividends from stock total cost without changing quantity', () => {
  const costBasis = getAssetCostBasis({
    category: 'stocks',
    quantity: 10,
    unitPrice: 90,
    history: [
      { date: '2025-01-01', delta: 10, unitPrice: 100 },
      {
        date: '2025-02-01',
        delta: 0,
        type: 'stock-dividend-cash',
        cashDividendAmount: 100,
      },
    ],
  });

  assert.equal(costBasis.poolCost, 900);
  assert.equal(costBasis.trackedQty, 10);
  assert.equal(costBasis.avgBuyPrice, 90);
  assert.equal(costBasis.realizedProfit, 0);
  assert.equal(costBasis.hasRealized, false);
});

test('supports legacy bonus-share entries that store quantity without delta', () => {
  const costBasis = getAssetCostBasis({
    category: 'stocks',
    quantity: 12,
    unitPrice: 80,
    history: [
      { date: '2025-01-01', delta: 10, unitPrice: 100 },
      {
        date: '2025-02-01',
        delta: 0,
        type: 'stock-bonus',
        bonusShares: 2,
      },
    ],
  });

  assert.equal(costBasis.poolCost, 1000);
  assert.equal(costBasis.trackedQty, 12);
  assert.equal(costBasis.avgBuyPrice, 1000 / 12);
});

test('counts legacy quantity adjustments without adding purchase cost', () => {
  const costBasis = getAssetCostBasis({
    category: 'stocks',
    quantity: 12,
    unitPrice: 80,
    history: [
      { date: '2025-01-01', delta: 10, unitPrice: 100 },
      { date: '2025-02-01', delta: 2 },
    ],
  });

  assert.equal(costBasis.poolCost, 1000);
  assert.equal(costBasis.trackedQty, 12);
  assert.equal(costBasis.avgBuyPrice, 1000 / 12);
});

test('deducts sale costs from the full gross sale value', () => {
  const costBasis = getAssetCostBasis({
    category: 'stocks',
    quantity: 0,
    unitPrice: 120,
    history: [
      { date: '2025-01-01', delta: 1, unitPrice: 100 },
      {
        date: '2025-01-02',
        delta: -2,
        unitPrice: 120,
        sellFeeRate: 1,
        sellTaxRate: 0.1,
      },
    ],
  });

  assert.ok(Math.abs(costBasis.realizedProfit - 17.36) < 1e-9);
});

test('does not apply stock fee rates to other quantity-based assets', () => {
  const costBasis = getAssetCostBasis({
    category: 'crypto',
    quantity: 0.5,
    unitPrice: 120,
    history: [
      { date: '2025-01-01', delta: 1, unitPrice: 100, buyFeeRate: 10 },
      {
        date: '2025-01-02',
        delta: -0.5,
        unitPrice: 120,
        sellFeeRate: 20,
        sellTaxRate: 50,
      },
    ],
  });

  assert.equal(costBasis.poolCost, 50);
  assert.equal(costBasis.realizedProfit, 10);
});

test('builds historical net worth from asset histories and current untracked values', () => {
  const points = buildHistoricalNetWorthPoints(
    [
      {
        category: 'gold',
        currency: 'VND',
        quantity: 2,
        unitPrice: 150,
        history: [
          { date: '2025-01-01', delta: 1, unitPrice: 100 },
          { date: '2025-02-01', delta: 1, unitPrice: 150 },
        ],
      },
      {
        category: 'cash',
        currency: 'VND',
        balance: 1000,
      },
    ],
    [],
    25000
  );

  assert.deepEqual(
    points.map(({ date, totalVnd, isEstimated }) => ({
      date,
      totalVnd,
      isEstimated,
    })),
    [
      { date: '2025-01-01', totalVnd: 1100, isEstimated: true },
      { date: '2025-02-01', totalVnd: 1300, isEstimated: true },
    ]
  );
});

test('uses current unit price when no historical price exists and marks the point estimated', () => {
  const [point] = buildHistoricalNetWorthPoints(
    [
      {
        category: 'stocks',
        currency: 'VND',
        quantity: 5,
        unitPrice: 200,
        history: [
          { date: '2025-01-01', delta: 2 },
          { date: '2025-02-01', delta: 3 },
        ],
      },
    ],
    [],
    25000
  );

  assert.equal(point.totalVnd, 400);
  assert.equal(point.isEstimated, true);
});

test('replays balance and debt histories and converts foreign-currency holdings', () => {
  const points = buildHistoricalNetWorthPoints(
    [
      {
        category: 'bank',
        currency: 'VND',
        balance: 700,
        history: [
          { date: '2025-01-01', delta: 1000 },
          { date: '2025-02-01', delta: -300 },
        ],
      },
      {
        category: 'debt',
        currency: 'VND',
        balance: 100,
        history: [{ date: '2025-01-01', delta: 100 }],
      },
      {
        category: 'crypto',
        currency: 'USD',
        quantity: 1,
        unitPrice: 3,
        history: [{ date: '2025-01-01', delta: 1, unitPrice: 2 }],
      },
    ],
    [],
    25000
  );

  assert.deepEqual(
    points.map(({ date, totalVnd }) => ({ date, totalVnd })),
    [
      { date: '2025-01-01', totalVnd: 50900 },
      { date: '2025-02-01', totalVnd: 50600 },
    ]
  );
});

test('saved snapshots replace reconstructed history points on the same date', () => {
  const points = buildHistoricalNetWorthPoints(
    [
      {
        category: 'gold',
        currency: 'VND',
        quantity: 2,
        unitPrice: 150,
        history: [{ date: '2025-01-01', delta: 2, unitPrice: 100 }],
      },
    ],
    [
      { id: 'snapshot-1', date: '2025-01-01T10:00:00.000Z', totalVnd: 500 },
      { id: 'snapshot-2', date: '2025-01-01T12:00:00.000Z', totalVnd: 600 },
    ],
    25000
  );

  assert.equal(points.length, 1);
  assert.equal(points[0].id, 'snapshot-2');
  assert.equal(points[0].totalVnd, 600);
  assert.equal(points[0].isEstimated, false);
});

test('resolves Kim Mai gold assets to the Kim Mai quote source', () => {
  assert.equal(
    resolveGoldPriceType({
      category: 'gold',
      name: 'Vàng Kim Mai 999.9',
    }),
    'KIMMAI9999'
  );
  assert.equal(
    resolveGoldPriceType({
      category: 'gold',
      institution: 'Kim Mai',
      goldType: 'manual',
    }),
    null
  );
});

test('estimates Kim Mai prices from PNJ 999.9 by reducing one million VND per chi', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url.includes('vang.today')) {
      return {
        ok: true,
        json: async () => ({ success: true, prices: {} }),
      };
    }
    if (url.includes('edge-api.pnj.io')) {
      return {
        ok: true,
        json: async () => ({
          data: [
            {
              masp: 'N24K',
              tensp: 'Nhẫn trơn PNJ 999.9',
              giamua: 12300,
              giaban: 12500,
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  try {
    const prices = await fetchLiveGoldPrices();
    assert.equal(prices.PQHN24NTT.buy, 123000000);
    assert.equal(prices.PQHN24NTT.sell, 125000000);
    assert.equal(prices.KIMMAI9999.buy, 113000000);
    assert.equal(prices.KIMMAI9999.sell, 115000000);
    assert.match(prices.KIMMAI9999.name, /estimated from PNJ/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
