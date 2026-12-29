import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTcbsStockDividendEvents,
  fetchTcbsStockDividendEvents,
  parseTcbsStockDividendEvent,
} from './stockDividends.js';
import { getAssetCostBasis } from './format.js';

test('parses TCBS stock dividend ratios and rejects cash dividends and rights', () => {
  const stockDividend = parseTcbsStockDividendEvent('FPT', {
    eventCode: 'DIVIDEND_STOCK',
    eventName: 'Trả cổ tức bằng cổ phiếu',
    eventDesc: '<p>Tỷ lệ thực hiện: 100:20</p>',
    exRigthDate: '2025-03-10T00:00:00',
  });
  const rightsIssue = parseTcbsStockDividendEvent('FPT', {
    eventName: 'Quyền mua cổ phiếu',
    eventDesc: 'Tỷ lệ thực hiện: 100:20',
    exRigthDate: '2025-03-10',
  });
  const cashDividend = parseTcbsStockDividendEvent('FPT', {
    eventName: 'Trả cổ tức bằng tiền',
    eventDesc: 'Tỷ lệ thực hiện: 10%',
    exRigthDate: '2025-03-10',
  });

  assert.equal(stockDividend.distributionRatio, 0.2);
  assert.equal(stockDividend.eventDate, '2025-03-10');
  assert.equal(rightsIssue, null);
  assert.equal(cashDividend, null);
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
  const event = parseTcbsStockDividendEvent('FPT', {
    eventCode: 'DIVIDEND_STOCK',
    eventName: 'Trả cổ tức bằng cổ phiếu',
    eventDesc: 'Tỷ lệ thực hiện: 100:20',
    exRigthDate: '2025-03-10',
  });
  const result = applyTcbsStockDividendEvents(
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
  const result = applyTcbsStockDividendEvents(
    [asset],
    {
      FPT: [
        {
          eventKey: 'tcbs:second',
          eventName: 'Second stock dividend',
          eventDate: '2025-03-01',
          distributionRatio: 0.1,
        },
        {
          eventKey: 'tcbs:first',
          eventName: 'First stock dividend',
          eventDate: '2025-02-01',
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
    distributionRatio: 0.2,
  };
  const noPriorHolding = {
    id: 'fpt',
    category: 'stocks',
    symbol: 'FPT',
    quantity: 10,
    history: [{ date: '2025-03-10', delta: 10 }],
  };

  const skipped = applyTcbsStockDividendEvents(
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
  const applied = applyTcbsStockDividendEvents(
    [heldBeforeDate],
    { FPT: [event] },
    { today: '2025-03-11' }
  );
  const repeated = applyTcbsStockDividendEvents(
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
    distributionRatio: 0.1,
  };

  const beforeDate = applyTcbsStockDividendEvents(
    [asset],
    { FPT: [event] },
    { today: '2025-03-09' }
  );
  const fractional = applyTcbsStockDividendEvents(
    [asset],
    { FPT: [event] },
    { today: '2025-03-10' }
  );

  assert.equal(beforeDate.addedCount, 0);
  assert.equal(beforeDate.assets[0], asset);
  assert.equal(fractional.addedCount, 0);
  assert.equal(fractional.assets[0], asset);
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
    const result = await fetchTcbsStockDividendEvents([' fpt ', 'FPT']);
    assert.deepEqual(requested, [
      'https://apipubaws.tcbs.com.vn/tcanalysis/v1/ticker/FPT/events-news?page=0&size=100',
    ]);
    assert.equal(result.failedSymbols.length, 0);
    assert.equal(result.eventsBySymbol.FPT[0].distributionRatio, 0.1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
