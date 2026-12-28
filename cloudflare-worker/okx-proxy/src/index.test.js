import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './index.js';

test('serves Kim Mai gold quotes without OKX API credentials', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(
      url,
      'https://dantocphattrien.vietnamnet.vn/gia-vang/gia-vang-9999'
    );
    return new Response(
      '<tr><td>Vàng 999.9 phi SJC</td><td>12.300.000</td><td>12.500.000</td></tr>',
      { status: 200 }
    );
  };

  try {
    const response = await worker.fetch(
      new Request('https://worker.example/gold/kim-mai'),
      {}
    );
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.quote.buy, 123000000);
    assert.equal(payload.quote.sell, 125000000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('requires the configured Worker token for gold price requests', async () => {
  const response = await worker.fetch(
    new Request('https://worker.example/gold/kim-mai'),
    { PROXY_TOKEN: 'worker-token' }
  );
  assert.equal(response.status, 401);
});
