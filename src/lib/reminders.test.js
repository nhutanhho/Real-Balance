import assert from 'node:assert/strict';
import test from 'node:test';
import { computeTotalVnd } from './storage.js';
import {
  getDaysUntilDate,
  shouldNotifyCreditCardPayment,
} from './reminders.js';

test('calculates days by local calendar date and rejects invalid date keys', () => {
  const now = new Date(2026, 2, 10, 23, 45);
  assert.equal(getDaysUntilDate('2026-03-10', now), 0);
  assert.equal(getDaysUntilDate('2026-03-14', now), 4);
  assert.equal(getDaysUntilDate('2026-02-31', now), null);
  assert.equal(getDaysUntilDate('not-a-date', now), null);
});

test('allows one notification per day for credit-card dues today through day four', () => {
  const asset = {
    category: 'debt',
    debtType: 'credit-card',
    paymentDueDate: '2026-03-14',
  };
  assert.equal(shouldNotifyCreditCardPayment(asset, 4, '2026-03-10'), true);
  assert.equal(
    shouldNotifyCreditCardPayment(
      { ...asset, lastPaymentNotificationDate: '2026-03-10' },
      4,
      '2026-03-10'
    ),
    false
  );
  assert.equal(shouldNotifyCreditCardPayment(asset, 5, '2026-03-10'), false);
  assert.equal(shouldNotifyCreditCardPayment(asset, -1, '2026-03-10'), false);
  assert.equal(shouldNotifyCreditCardPayment(asset, null, '2026-03-10'), false);
  assert.equal(
    shouldNotifyCreditCardPayment(
      { ...asset, debtType: 'other' },
      2,
      '2026-03-10'
    ),
    false
  );
});

test('keeps scheduled payment amount separate from the debt net-worth balance', () => {
  assert.equal(
    computeTotalVnd(
      [
        {
          category: 'debt',
          currency: 'VND',
          balance: 1000,
          paymentAmount: 250,
        },
      ],
      25000
    ),
    -1000
  );
});
