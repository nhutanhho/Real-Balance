import { useState, useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, GOLD_UNITS } from '../lib/constants';
import {
  convertCurrency,
  formatMoney,
  getAssetNativeValue,
  makeId,
  parseDecimalInput,
  sanitizeDecimalInput,
} from '../lib/format';
import { CategoryIcon } from './CategoryIcon';

export function AssetModal({
  open,
  asset,
  defaultCategory = 'bank',
  displayCurrency,
  usdToVnd,
  t,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(asset);
  const [category, setCategory] = useState(defaultCategory);
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [institution, setInstitution] = useState('');
  const [currency, setCurrency] = useState('VND');
  const [balance, setBalance] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [unit, setUnit] = useState('chi');
  const [maturityDate, setMaturityDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (asset) {
      setCategory(asset.category || 'bank');
      setName(asset.name || '');
      setSymbol(asset.symbol || '');
      setInstitution(asset.institution || '');
      setCurrency(asset.currency || 'VND');
      setBalance(asset.balance != null ? String(asset.balance) : '');
      setQuantity(asset.quantity != null ? String(asset.quantity) : '');
      setUnitPrice(asset.unitPrice != null ? String(asset.unitPrice) : '');
      setUnit(asset.unit || 'chi');
      setMaturityDate(asset.maturityDate || '');
      setNote(asset.note || '');
    } else {
      const catMeta = CATEGORY_MAP[defaultCategory] || CATEGORY_MAP.bank;
      setCategory(catMeta.id);
      setName(catMeta.id === 'bank' ? t('modal.bankType.checking') : '');
      setSymbol('');
      setInstitution('');
      setCurrency(catMeta.defaultCurrency);
      setBalance('');
      setQuantity('');
      setUnitPrice('');
      setUnit('chi');
      setMaturityDate('');
      setNote('');
    }
  }, [open, asset, defaultCategory]);

  if (!open) return null;

  const isBalanceMode =
    category === 'bank' || category === 'cash' || category === 'debt';
  const isDebt = category === 'debt';
  const isSavings =
    category === 'bank' &&
    (name === t('modal.bankType.savings') ||
      name === 'Tiết kiệm' ||
      name === 'Savings');
  const draft = {
    category,
    currency,
    balance: parseDecimalInput(balance) || 0,
    quantity: parseDecimalInput(quantity) || 0,
    unitPrice: parseDecimalInput(unitPrice) || 0,
  };
  const nativeTotal = getAssetNativeValue(draft);
  const convertedTotal = convertCurrency(
    nativeTotal,
    currency,
    displayCurrency,
    usdToVnd
  );

  function handlePickCategory(catId) {
    setCategory(catId);
    if (!isEditing) {
      const meta = CATEGORY_MAP[catId];
      if (meta) setCurrency(meta.defaultCurrency);
      if (catId === 'bank') {
        const checkingLabel = t('modal.bankType.checking');
        const savingsLabel = t('modal.bankType.savings');
        if (name !== checkingLabel && name !== savingsLabel) {
          setName(checkingLabel);
        }
      } else if (
        name === t('modal.bankType.checking') ||
        name === t('modal.bankType.savings')
      ) {
        setName('');
      }
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('modal.errorName'));
      return;
    }

    const numBalance = parseDecimalInput(balance);
    const numQty = parseDecimalInput(quantity);
    const numPrice = parseDecimalInput(unitPrice);

    if (isBalanceMode) {
      if (Number.isNaN(numBalance) || numBalance < 0) {
        setError(t('modal.errorBalance'));
        return;
      }
    } else if (
      Number.isNaN(numQty) ||
      numQty < 0 ||
      Number.isNaN(numPrice) ||
      numPrice < 0
    ) {
      setError(t('modal.errorQtyPrice'));
      return;
    }

    const saved = {
      id: asset?.id || makeId(),
      category,
      name: trimmedName,
      symbol: symbol.trim().toUpperCase(),
      institution: institution.trim(),
      currency,
      ...(isBalanceMode
        ? { balance: numBalance }
        : {
            quantity: numQty,
            unitPrice: numPrice,
            ...(category === 'gold' ? { unit } : {}),
          }),
      ...(isSavings && maturityDate ? { maturityDate } : {}),
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    };

    onSave(saved);
  }

  const instLabelKey =
    category === 'cash'
      ? 'modal.inst.cash'
      : category === 'crypto'
        ? 'modal.inst.crypto'
        : category === 'gold'
          ? 'modal.inst.gold'
          : category === 'debt'
            ? 'modal.inst.debt'
            : 'modal.inst.default';

  const instPlaceholderKey =
    category === 'cash'
      ? 'modal.instPlaceholder.cash'
      : category === 'crypto'
        ? 'modal.instPlaceholder.crypto'
        : category === 'gold'
          ? 'modal.instPlaceholder.gold'
          : category === 'debt'
            ? 'modal.instPlaceholder.debt'
            : 'modal.instPlaceholder.default';

  const priceUnitLabel =
    category === 'gold'
      ? unit
      : category === 'crypto'
        ? t('modal.priceCoin')
        : t('modal.priceShare');

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="sheet-handle" />
        <div className="modal-header">
          <h2 id="asset-modal-title" className="modal-title">
            {isEditing ? t('modal.editTitle') : t('modal.addTitle')}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={t('modal.closeAria')}
          >
            <X size={18} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label>{t('modal.category')}</label>
            <div className="cat-picker">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`cat-pick-btn ${category === cat.id ? 'active' : ''}`}
                  onClick={() => handlePickCategory(cat.id)}
                >
                  <CategoryIcon category={cat.id} size={17} />
                  <span>{t(`cat.${cat.id}.label`)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="asset-name">{t('modal.name')}</label>
            {category === 'bank' ? (
              <select
                id="asset-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              >
                <option value={t('modal.bankType.checking')}>
                  {t('modal.bankType.checking')}
                </option>
                <option value={t('modal.bankType.savings')}>
                  {t('modal.bankType.savings')}
                </option>
                {name &&
                  name !== t('modal.bankType.checking') &&
                  name !== t('modal.bankType.savings') && (
                    <option value={name}>{name}</option>
                  )}
              </select>
            ) : (
              <input
                id="asset-name"
                type="text"
                placeholder={t(`modal.placeholder.${category}`)}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </div>

          <div className="field-row">
            {(category === 'stocks' || category === 'crypto') && (
              <div className="field">
                <label htmlFor="asset-symbol">{t('modal.symbol')}</label>
                <input
                  id="asset-symbol"
                  type="text"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  style={{ textTransform: 'uppercase' }}
                  placeholder={category === 'crypto' ? 'BTC, ETH, SOL' : 'FPT, VOO'}
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                />
              </div>
            )}

            <div
              className="field"
              style={
                category === 'stocks' || category === 'crypto'
                  ? undefined
                  : { gridColumn: '1 / -1' }
              }
            >
              <label htmlFor="asset-inst">{t(instLabelKey)}</label>
              <input
                id="asset-inst"
                type="text"
                placeholder={t(instPlaceholderKey)}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
            </div>
          </div>

          {isBalanceMode ? (
            <>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="asset-balance">
                    {isDebt ? t('modal.amountOwed') : t('modal.currentBalance')}
                  </label>
                  <input
                    id="asset-balance"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={balance}
                    onChange={(e) => setBalance(sanitizeDecimalInput(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="asset-currency">{t('modal.currency')}</label>
                  <select
                    id="asset-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    <option value="VND">VND (₫)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              {isSavings && (
                <div className="field">
                  <label htmlFor="asset-maturity-date">
                    {t('modal.maturityDate')}
                  </label>
                  <input
                    id="asset-maturity-date"
                    type="date"
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="asset-qty">
                    {category === 'gold'
                      ? t('modal.qtyGold')
                      : category === 'crypto'
                        ? t('modal.qtyCrypto')
                        : t('modal.qtyDefault')}
                  </label>
                  <input
                    id="asset-qty"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={quantity}
                    onChange={(e) => setQuantity(sanitizeDecimalInput(e.target.value))}
                  />
                </div>
                {category === 'gold' ? (
                  <div className="field">
                    <label htmlFor="asset-unit">{t('modal.unit')}</label>
                    <select
                      id="asset-unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      {GOLD_UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {t(`unit.${u.id}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="field">
                    <label htmlFor="asset-currency">{t('modal.currency')}</label>
                    <select
                      id="asset-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      <option value="VND">VND (₫)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="field-row">
                <div
                  className="field"
                  style={category === 'gold' ? undefined : { gridColumn: '1 / -1' }}
                >
                  <label htmlFor="asset-price">
                    {t('modal.pricePer', { unit: priceUnitLabel })}
                  </label>
                  <input
                    id="asset-price"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(sanitizeDecimalInput(e.target.value))}
                  />
                </div>
                {category === 'gold' && (
                  <div className="field">
                    <label htmlFor="asset-currency-gold">{t('modal.currency')}</label>
                    <select
                      id="asset-currency-gold"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      <option value="VND">VND (₫)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                  </div>
                )}
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="asset-note">{t('modal.note')}</label>
            <input
              id="asset-note"
              type="text"
              placeholder={
                isDebt ? t('modal.notePlaceholder.debt') : t('modal.notePlaceholder')
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="computed-preview">
            <span style={{ color: 'var(--text-secondary)' }}>
              {isDebt ? t('modal.deductedFromNetWorth') : t('modal.estimatedValue')}
            </span>
            <div style={{ textAlign: 'right' }}>
              <strong
                className="tabular"
                style={isDebt && nativeTotal > 0 ? { color: 'var(--negative)' } : undefined}
              >
                {isDebt && nativeTotal > 0 ? '-' : ''}
                {formatMoney(nativeTotal, currency)}
              </strong>
              {currency !== displayCurrency && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="tabular">
                  ≈ {isDebt && convertedTotal > 0 ? '-' : ''}
                  {formatMoney(convertedTotal, displayCurrency)}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div style={{ color: 'var(--negative)', fontSize: 13, fontWeight: 500 }}>
              {error}
            </div>
          )}

          <div className="modal-footer">
            {isEditing && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onDelete(asset.id)}
                aria-label={t('modal.deleteAria')}
              >
                <Trash2 size={16} />
                <span>{t('modal.delete')}</span>
              </button>
            )}
            <div className="modal-footer-right">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                {t('modal.cancel')}
              </button>
              <button type="submit" className="btn btn-primary">
                {isEditing ? t('modal.saveChanges') : t('modal.addTitle')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
