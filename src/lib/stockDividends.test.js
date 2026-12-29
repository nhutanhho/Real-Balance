import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTcbsDividendEvents,
  fetchTcbsDividendEvents,
  parseTcbsDividendEvent,
} from './stockDividends.js';
import {
  getAssetCostBasis,
  getCashDividendBreakdown,
} from './format.js';

test('parses share and cash dividend details while rejecting rights issues', () => {
  const stockDividend = parseTcbsDividendEvent('FPT', {
    eventCode: 'DIVIDEND_STOCK',
    eventName: 'Trả cổ tức bằng cổ phiếu',
    eventDesc: '<p>Tỷ lệ thực hiện: 100:20</p>',
    exRigthDate: '2025-03-10T00:00:00',
  });
  const rightsIssue = parseTcbsDividendEvent('FPT', {
    eventName: 'Quyền mua cổ phiếu',
    eventDesc: 'Tỷ lệ thực hiện: 100:20',
    exRigthDate: '2025-03-10',
  });
  const cashDividend = parseTcbsDividendEvent('FPT', {
    eventName: 'Trả cổ tức bằng tiền',
    eventDesc: 'Mệnh giá 10.000 đồng/cổ phiếu; tỷ lệ thực hiện: 10%',
    exRigthDate: '2025-03-10',
  });
  const unlabeledCashDividend = parseTcbsDividendEvent('VEA', {
    eventName: 'VEA trả cổ tức',
    eventDesc: 'Tỷ lệ thực hiện: 52.4%',
    exRigthDate: '2025-03-10',
  });
  const genericPercentDividend = parseTcbsDividendEvent('VEA', {
    eventName: 'VEA cổ tức',
    eventDesc: '52,4%',
    exRigthDate: '2025-03-10',
  });
  const dividendRightsIssue = parseTcbsDividendEvent('VEA', {
    eventName: 'VEA cổ tức và quyền mua cổ phiếu',
    eventDesc: 'Tỷ lệ thực hiện: 52.4%',
    exRigthDate: '2025-03-10',
  });

  assert.equal(stockDividend.eventType, 'shares');
  assert.equal(stockDividend.distributionRatio, 0.2);
  assert.equal(stockDividend.eventDate, '2025-03-10');
  assert.equal(rightsIssue, null);
  assert.equal(cashDividend.eventType, 'cash');
  assert.equal(cashDividend.cashPerShare, 1000);
  assert.equal(unlabeledCashDividend.eventType, 'cash');
  assert.equal(unlabeledCashDividend.cashPerShare, 5240);
  assert.equal(genericPercentDividend.eventType, 'cash');
  assert.equal(genericPercentDividend.cashPerShare, 5240);
  assert.equal(dividendRightsIssue, null);
});

test('records bonus shares based on holdings before the ex-right date only', () => {
  const asset = {
    id: 'fpt',
    category: 'stocks',
    symbol: 'FPT',
    currency: 'VND',
    quantity: 70,
    history: [
      { date: '2025-01-01', delta: 100, unitPrice: 50 },
      { date: '2025-03-09', delta: -40 },
      { date: '2025-03-10', delta: 10 },
    ],
  };
  const event = parseTcbsDividendEvent('FPT', {
    eventCode: 'DIVIDEND_STOCK',
    eventName: 'Trả cổ tức bằng cổ phiếu',
    eventDesc: 'Tỷ lệ thực hiện: 100:20',
    exRigthDate: '2025-03-10',
  });
  const result = applyTcbsDividendEvents(
    [asset],
    { FPT: [event] },
    { today: '2025-03-11', createdAt: '2025-03-11T10:00:00Z' }
  );

  assert.equal(result.addedCount, 1);
  assert.equal(result.assets[0].quantity, 82);
  assert.equal(result.assets[0].history.at(-1).date, '2025-03-10');
  assert.equal(result.assets[0].history.at(-1).delta, 12);
  assert.equal(result.assets[0].history.at(-1).eligibleShares, 60);
  assert.equal(result.assets[0].history.at(-1).tcbsEventKey, event.eventKey);
  assert.equal(getAssetCostBasis(result.assets[0]).trackedQty, 82);
});

test('includes an earlier dividend event when calculating later entitlements', () => {
  const asset = {
    category: 'stocks',
    symbol: 'FPT',
    currency: 'VND',
    quantity: 100,
    history: [{ date: '2025-01-01', delta: 100, unitPrice: 50 }],
  };
  const result = applyTcbsDividendEvents(
    [asset],
    {
      FPT: [
        {
          eventKey: 'tcbs:second',
          eventName: 'Second stock dividend',
          eventDate: '2025-03-01',
          eventType: 'shares',
          distributionRatio: 0.1,
        },
        {
          eventKey: 'tcbs:first',
          eventName: 'First stock dividend',
          eventDate: '2025-02-01',
          eventType: 'shares',
          distributionRatio: 0.1,
        },
      ],
    },
    { today: '2025-03-02', createdAt: '2025-03-02T10:00:00Z' }
  );

  assert.equal(result.addedCount, 2);
  assert.deepEqual(
    result.assets[0].history.slice(1).map((entry) => entry.bonusShares),
    [10, 11]
  );
  assert.equal(result.assets[0].quantity, 121);
  assert.equal(getAssetCostBasis(result.assets[0]).avgBuyPrice, 50 / 1.21);
});

test('does not apply events without prior holding history, or more than once', () => {
  const event = {
    eventKey: 'tcbs:test-event',
    eventName: 'Stock dividend',
    eventDate: '2025-03-10',
    eventType: 'shares',
    distributionRatio: 0.2,
  };
  const noPriorHolding = {
    id: 'fpt',
    category: 'stocks',
    symbol: 'FPT',
    quantity: 10,
    history: [{ date: '2025-03-10', delta: 10 }],
  };

  const skipped = applyTcbsDividendEvents(
    [noPriorHolding],
    { FPT: [event] },
    { today: '2025-03-11' }
  );
  assert.equal(skipped.addedCount, 0);
  assert.equal(skipped.assets[0], noPriorHolding);

  const heldBeforeDate = {
    ...noPriorHolding,
    quantity: 10,
    history: [{ date: '2025-03-09', delta: 10 }],
  };
  const applied = applyTcbsDividendEvents(
    [heldBeforeDate],
    { FPT: [event] },
    { today: '2025-03-11' }
  );
  const repeated = applyTcbsDividendEvents(
    applied.assets,
    { FPT: [event] },
    { today: '2025-03-11' }
  );

  assert.equal(applied.assets[0].quantity, 12);
  assert.equal(repeated.addedCount, 0);
  assert.equal(repeated.assets[0].quantity, 12);
});

test('ignores events before their ex-right date and fractional share entitlements', () => {
  const asset = {
    category: 'stocks',
    symbol: 'FPT',
    currency: 'VND',
    quantity: 9,
    history: [{ date: '2025-03-01', delta: 9 }],
  };
  const event = {
    eventKey: 'tcbs:future-event',
    eventName: 'Stock dividend',
    eventDate: '2025-03-10',
    eventType: 'shares',
    distributionRatio: 0.1,
  };

  const beforeDate = applyTcbsDividendEvents(
    [asset],
    { FPT: [event] },
    { today: '2025-03-09' }
  );
  const fractional = applyTcbsDividendEvents(
    [asset],
    { FPT: [event] },
    { today: '2025-03-10' }
  );

  assert.equal(beforeDate.addedCount, 0);
  assert.equal(beforeDate.assets[0], asset);
  assert.equal(fractional.addedCount, 0);
  assert.equal(fractional.assets[0], asset);
});

test('deducts TCBS cash dividends from cost basis using pre-ex-right holdings', () => {
  const asset = {
    category: 'stocks',
    symbol: 'VEA',
    currency: 'VND',
    quantity: 100,
    history: [{ date: '2026-08-27', delta: 100, unitPrice: 35300 }],
  };
  const event = parseTcbsDividendEvent('VEA', {
    eventCode: 'DIVIDEND_CASH',
    eventName: 'Trả cổ tức bằng tiền',
    eventDesc: 'Tỷ lệ thực hiện: 52.4% (5.240 đồng/cổ phiếu)',
    exRigthDate: '2026-11-13',
  });
  const result = applyTcbsDividendEvents(
    [asset],
    { VEA: [event] },
    { today: '2026-11-14', createdAt: '2026-11-14T10:00:00Z' }
  );

  const updatedAsset = result.assets[0];
  const dividendEntry = updatedAsset.history.at(-1);
  assert.equal(event.cashPerShare, 5240);
  assert.equal(result.addedCount, 1);
  assert.equal(updatedAsset.quantity, 100);
  assert.equal(dividendEntry.type, 'stock-dividend-cash');
  assert.equal(dividendEntry.date, '2026-11-13');
  assert.equal(dividendEntry.eligibleShares, 100);
  assert.equal(dividendEntry.cashDividendAmount, 524000);
  assert.equal(dividendEntry.cashDividendTaxRate, 5);
  assert.equal(dividendEntry.cashDividendTaxAmount, 26200);
  assert.equal(dividendEntry.cashDividendNetAmount, 497800);
  assert.equal(dividendEntry.cashDividendRatePercent, 52.4);
  assert.equal(getAssetCostBasis(updatedAsset).poolCost, 3006000);
  assert.deepEqual(getCashDividendBreakdown(dividendEntry), {
    gross: 524000,
    taxRate: 5,
    tax: 26200,
    net: 497800,
  });
  assert.deepEqual(
    getCashDividendBreakdown({
      type: 'stock-dividend-cash',
      cashDividendAmount: 100,
    }),
    { gross: 100, taxRate: 0, tax: 0, net: 100 }
  );
});

test('fetches TCBS corporate events by normalized ticker', async () => {
  const originalFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    return {
      ok: true,
      json: async () => ({
        listEventNews: [
          {
            eventCode: 'DIVIDEND_STOCK',
            eventName: 'Trả cổ tức bằng cổ phiếu',
            eventDesc: 'Tỷ lệ thực hiện: 100:10',
            exRigthDate: '2025-03-10',
          },
        ],
      }),
    };
  };

  try {
    const result = await fetchTcbsDividendEvents([' fpt ', 'FPT']);
    assert.deepEqual(requested, [
      'https://apipubaws.tcbs.com.vn/tcanalysis/v1/ticker/FPT/events-news?page=0&size=100',
    ]);
    assert.equal(result.failedSymbols.length, 0);
    assert.equal(result.eventsBySymbol.FPT[0].distributionRatio, 0.1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('falls back to VNDirect cash events when TCBS cannot be reached', async () => {
  const originalFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url) => {
    const requestUrl = String(url);
    requested.push(requestUrl);
    if (requestUrl.includes('apipubaws.tcbs.com.vn')) {
      return { ok: false };
    }
    return {
      ok: true,
      json: async () => ({
        data: [
          {
            id: 'vea-dividend-en',
            type: 'DIVIDEND',
            dividend: 5240,
            effectiveDate: '2026-11-13',
            locale: 'EN',
          },
          {
            id: 'vea-dividend-vn',
            type: 'DIVIDEND',
            dividend: 5240,
            effectiveDate: '2026-11-13',
            locale: 'VN',
            note: 'Trả cổ tức bằng tiền mặt',
          },
        ],
      }),
    };
  };

  try {
    const sync = await fetchTcbsDividendEvents(['VEA']);
    const event = sync.eventsBySymbol.VEA[0];
    const asset = {
      category: 'stocks',
      symbol: 'VEA',
      currency: 'VND',
      quantity: 100,
      history: [{ date: '2026-08-27', delta: 100, unitPrice: 35300 }],
    };
    const result = applyTcbsDividendEvents(
      [asset],
      sync.eventsBySymbol,
      { today: '2026-11-14' }
    );

    assert.equal(requested.length, 2);
    assert.match(requested[1], /api-finfo\.vndirect\.com\.vn\/v4\/events/);
    assert.equal(sync.failedSymbols.length, 0);
    assert.equal(event.source, 'vndirect');
    assert.equal(event.eventDate, '2026-11-13');
    assert.equal(event.cashPerShare, 5240);
    assert.equal(result.addedCount, 1);
    assert.equal(result.assets[0].history.at(-1).source, 'vndirect');
    assert.equal(result.assets[0].history.at(-1).cashDividendAmount, 524000);
    assert.equal(result.assets[0].history.at(-1).cashDividendTaxRate, 5);
    assert.equal(result.assets[0].history.at(-1).cashDividendNetAmount, 497800);
    assert.equal(getAssetCostBasis(result.assets[0]).poolCost, 3006000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
