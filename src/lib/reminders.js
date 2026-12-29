export function getDaysUntilDate(dateKey, now = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const dueDate = new Date(year, month - 1, day);
  if (
    dueDate.getFullYear() !== year ||
    dueDate.getMonth() !== month - 1 ||
    dueDate.getDate() !== day
  ) {
    return null;
  }

  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  return Math.round((dueDate.getTime() - todayStart) / 86400000);
}

export function shouldNotifyCreditCardPayment(asset, daysLeft, todayKey) {
  return (
    asset?.category === 'debt' &&
    asset.debtType === 'credit-card' &&
    Boolean(asset.paymentDueDate) &&
    Number.isFinite(daysLeft) &&
    daysLeft >= 0 &&
    daysLeft < 5 &&
    asset.lastPaymentNotificationDate !== todayKey
  );
}

export function getCreditCardNotificationDetails(asset) {
  if (!asset || asset.category !== 'debt' || asset.debtType !== 'credit-card') {
    return null;
  }
  const paymentAmount =
    asset.paymentAmount == null ? null : Number(asset.paymentAmount);
  return {
    cardName: String(asset.name || asset.institution || '').trim(),
    dueDate: asset.paymentDueDate || '',
    paymentAmount:
      Number.isFinite(paymentAmount) && paymentAmount >= 0
        ? paymentAmount
        : null,
    currency: asset.currency || 'VND',
  };
}
