import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchLiveGoldPrices,
  parseKimMaiGoldQuote,
  resolveGoldPriceType,
} from './storage.js';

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

test('reads Kim Mai buy and sell prices and normalizes VND per chỉ', () => {
  const quote = parseKimMaiGoldQuote(`
    <table><tr>
      <td>Vàng 999.9 phi SJC</td>
      <td>12.300.000</td>
      <td>12.500.000</td>
    </tr></table>
  `);

  assert.deepEqual(quote, {
    name: 'Kim Mai 999.9 phi SJC',
    buy: 123000000,
    sell: 125000000,
    change_buy: 0,
    change_sell: 0,
    currency: 'VND',
  });
});

test('rejects a page without the requested Kim Mai gold row', () => {
  assert.throws(
    () => parseKimMaiGoldQuote('<table><tr><td>Vàng miếng SJC</td></tr></table>'),
    /row was not found/
  );
});

test('includes the Kim Mai quote in live gold price results', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (url.includes('vang.today')) {
      return {
        ok: true,
        json: async () => ({ success: true, prices: {} }),
      };
    }
    if (url.includes('edge-api.pnj.io')) {
      return { ok: true, json: async () => ({ data: [] }) };
    }
    return {
      ok: true,
      text: async () => `
        <tr><td>Vàng 999.9 phi SJC</td>
        <td>12.300.000</td><td>12.500.000</td></tr>
      `,
    };
  };

  try {
    const prices = await fetchLiveGoldPrices();
    assert.equal(prices.KIMMAI9999.buy, 123000000);
    assert.equal(prices.KIMMAI9999.sell, 125000000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetches Kim Mai prices through the configured Worker proxy', async () => {
  const originalFetch = globalThis.fetch;
  const requestedUrls = [];
  globalThis.fetch = async (url, options = {}) => {
    requestedUrls.push({ url, options });
    if (url.includes('vang.today')) {
      return {
        ok: true,
        json: async () => ({ success: true, prices: {} }),
      };
    }
    if (url.includes('edge-api.pnj.io')) {
      return { ok: true, json: async () => ({ data: [] }) };
    }
    return {
      ok: true,
      json: async () => ({
        quote: {
          name: 'Kim Mai 999.9 phi SJC',
          buy: 123000000,
          sell: 125000000,
          currency: 'VND',
        },
      }),
    };
  };

  try {
    const prices = await fetchLiveGoldPrices({
      proxyUrl: 'https://gold-worker.example/okx/balances',
      proxyToken: 'worker-token',
    });
    assert.equal(prices.KIMMAI9999.buy, 123000000);
    const request = requestedUrls.find(({ url }) =>
      url.includes('/gold/kim-mai')
    );
    assert.ok(request);
    assert.equal(request.options.headers.Authorization, 'Bearer worker-token');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
