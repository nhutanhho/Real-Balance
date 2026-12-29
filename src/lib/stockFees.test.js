import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getStockFeeDefaults,
  mergeStockFeeDefaults,
} from './stockFees.js';

test('retrieves stock fee defaults by normalized symbol', () => {
  const defaults = {
    FPT: { buyFeeRate: 0.15, sellFeeRate: 0.2, sellTaxRate: 0.1 },
  };

  assert.deepEqual(getStockFeeDefaults(defaults, ' fpt '), defaults.FPT);
  assert.deepEqual(getStockFeeDefaults(defaults, ''), {});
  assert.deepEqual(getStockFeeDefaults(defaults, 'missing'), {});
});

test('merges fee defaults without changing other symbols or existing rates', () => {
  const defaults = {
    FPT: { buyFeeRate: 0.15, sellFeeRate: 0.2, sellTaxRate: 0.1 },
    VOO: { buyFeeRate: 0 },
  };

  const updated = mergeStockFeeDefaults(defaults, 'fpt', {
    buyFeeRate: 0.25,
  });

  assert.deepEqual(updated, {
    FPT: { buyFeeRate: 0.25, sellFeeRate: 0.2, sellTaxRate: 0.1 },
    VOO: { buyFeeRate: 0 },
  });
  assert.equal(defaults.FPT.buyFeeRate, 0.15);
});
