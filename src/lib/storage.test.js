import assert from 'node:assert/strict';
import test from 'node:test';
import { parseKimMaiGoldQuote, resolveGoldPriceType } from './storage.js';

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
