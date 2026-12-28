import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchLiveGoldPrices, resolveGoldPriceType } from './storage.js';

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

test('estimates Kim Mai prices from PNJ 999.9 by reducing one million VND per luong', async () => {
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
    assert.equal(prices.KIMMAI9999.buy, 122000000);
    assert.equal(prices.KIMMAI9999.sell, 124000000);
    assert.match(prices.KIMMAI9999.name, /estimated from PNJ/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
