import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHistoricalNetWorthPoints } from './format.js';
import { fetchLiveGoldPrices, resolveGoldPriceType } from './storage.js';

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
