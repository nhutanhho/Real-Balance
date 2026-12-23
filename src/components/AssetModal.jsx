import { useState, useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { CATEGORIES, CATEGORY_MAP, GOLD_UNITS } from '../lib/constants';
import {
  convertCurrency,
  formatMoney,
  getAssetNativeValue,
  makeId,
} from '../lib/format';
import { CategoryIcon } from './CategoryIcon';

export function AssetModal({
  open,
  asset,
  defaultCategory = 'bank',
  displayCurrency,
  usdToVnd,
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
      setNote(asset.note || '');
    } else {
      const catMeta = CATEGORY_MAP[defaultCategory] || CATEGORY_MAP.bank;
      setCategory(catMeta.id);
      setName('');
      setSymbol('');
      setInstitution('');
      setCurrency(catMeta.defaultCurrency);
      setBalance('');
      setQuantity('');
      setUnitPrice('');
      setUnit('chi');
      setNote('');
    }
  }, [open, asset, defaultCategory]);

  if (!open) return null;

  const isBalanceMode = category === 'bank' || category === 'cash';
  const draft = {
    category,
    currency,
    balance: Number(balance) || 0,
    quantity: Number(quantity) || 0,
    unitPrice: Number(unitPrice) || 0,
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
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a name for this holding.');
      return;
    }

    if (isBalanceMode) {
      const numBalance = Number(balance);
      if (Number.isNaN(numBalance) || numBalance < 0) {
        setError('Please enter a valid balance.');
        return;
      }
    } else {
      const numQty = Number(quantity);
      const numPrice = Number(unitPrice);
      if (Number.isNaN(numQty) || numQty < 0 || Number.isNaN(numPrice) || numPrice < 0) {
        setError('Please enter valid quantity and price values.');
        return;
      }
    }

    const saved = {
      id: asset?.id || makeId(),
      category,
      name: trimmedName,
      symbol: symbol.trim().toUpperCase(),
      institution: institution.trim(),
      currency,
      ...(isBalanceMode
        ? { balance: Number(balance) || 0 }
        : {
            quantity: Number(quantity) || 0,
            unitPrice: Number(unitPrice) || 0,
            ...(category === 'gold' ? { unit } : {}),
          }),
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    };

    onSave(saved);
  }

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
            {isEditing ? 'Edit Holding' : 'Add Holding'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label>Category</label>
            <div className="cat-picker">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`cat-pick-btn ${category === cat.id ? 'active' : ''}`}
                  onClick={() => handlePickCategory(cat.id)}
                >
                  <CategoryIcon category={cat.id} size={17} />
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="asset-name">Name</label>
            <input
              id="asset-name"
              type="text"
              placeholder={
                category === 'bank'
                  ? 'e.g. Vietcombank Checking'
                  : category === 'cash'
                    ? 'e.g. Wallet Cash'
                    : category === 'stocks'
                      ? 'e.g. FPT Corporation'
                      : category === 'crypto'
                        ? 'e.g. Bitcoin'
                        : 'e.g. 9999 Gold Rings'
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus={!isEditing}
            />
          </div>

          <div className="field-row">
            {(category === 'stocks' || category === 'crypto') && (
              <div className="field">
                <label htmlFor="asset-symbol">Ticker / Symbol</label>
                <input
                  id="asset-symbol"
                  type="text"
                  placeholder={category === 'crypto' ? 'BTC, ETH, SOL' : 'FPT, VOO'}
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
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
              <label htmlFor="asset-inst">
                {category === 'cash'
                  ? 'Location'
                  : category === 'crypto'
                    ? 'Wallet / Exchange'
                    : category === 'gold'
                      ? 'Brand / Storage'
                      : 'Bank / Broker'}
              </label>
              <input
                id="asset-inst"
                type="text"
                placeholder={
                  category === 'cash'
                    ? 'Wallet, safe...'
                    : category === 'crypto'
                      ? 'Ledger, Binance...'
                      : category === 'gold'
                        ? 'SJC, PNJ...'
                        : 'VCB, TCB, SSI...'
                }
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
            </div>
          </div>

          {isBalanceMode ? (
            <div className="field-row">
              <div className="field">
                <label htmlFor="asset-balance">Current Balance</label>
                <input
                  id="asset-balance"
                  type="number"
                  step="any"
                  inputMode="decimal"
                  placeholder="0"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="asset-currency">Currency</label>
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
          ) : (
            <>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="asset-qty">
                    {category === 'gold' ? 'Quantity' : 'Amount / Shares'}
                  </label>
                  <input
                    id="asset-qty"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                {category === 'gold' ? (
                  <div className="field">
                    <label htmlFor="asset-unit">Unit</label>
                    <select
                      id="asset-unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      {GOLD_UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="field">
                    <label htmlFor="asset-currency">Currency</label>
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
                    Price per {category === 'gold' ? unit : category === 'crypto' ? 'coin' : 'share'}
                  </label>
                  <input
                    id="asset-price"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="0"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                  />
                </div>
                {category === 'gold' && (
                  <div className="field">
                    <label htmlFor="asset-currency-gold">Currency</label>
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
            <label htmlFor="asset-note">Note (optional)</label>
            <input
              id="asset-note"
              type="text"
              placeholder="Emergency fund, long-term hold..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="computed-preview">
            <span style={{ color: 'var(--text-secondary)' }}>Estimated Value</span>
            <div style={{ textAlign: 'right' }}>
              <strong className="tabular">{formatMoney(nativeTotal, currency)}</strong>
              {currency !== displayCurrency && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }} className="tabular">
                  ≈ {formatMoney(convertedTotal, displayCurrency)}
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
                aria-label="Delete holding"
              >
                <Trash2 size={16} />
                <span>Delete</span>
              </button>
            )}
            <div className="modal-footer-right">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {isEditing ? 'Save Changes' : 'Add Holding'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
