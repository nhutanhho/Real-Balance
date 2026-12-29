import { useState, useEffect, useMemo, useRef } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_MAP,
  GOLD_PRICE_TYPES,
  GOLD_UNITS,
} from '../lib/constants';
import {
  buildHistoryTimeline,
  convertCurrency,
  formatGoldUnit,
  formatMoney,
  formatNumber,
  formatNumericDate,
  formatSignedMoney,
  formatSignedPercent,
  getAssetCostBasis,
  getCashDividendBreakdown,
  getAssetNativeValue,
  getAssetPnL,
  makeId,
  parseDecimalInput,
  roundAmount,
  sanitizeDecimalInput,
  todayDateKey,
} from '../lib/format';
import { resolveGoldPriceType } from '../lib/storage';
import { getStockFeeDefaults } from '../lib/stockFees';
import {
  compressAttachment,
  deleteAttachment,
  deleteAttachments,
  getAttachment,
  formatAttachmentSize,
  putAttachment,
  attachmentMetadata,
} from '../lib/attachments';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmDialog } from './ConfirmDialog';

function HistoryAttachmentGallery({
  attachments,
  onPreview,
  onRemove,
  removeLabel,
}) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const urls = [];
    Promise.all(
      (Array.isArray(attachments) ? attachments : []).map(async (metadata) => {
        const record = await getAttachment(metadata.id);
        if (!record?.blob) return null;
        const url = URL.createObjectURL(record.blob);
        urls.push(url);
        return { metadata, url };
      })
    ).then((loaded) => {
      if (cancelled) {
        urls.forEach((url) => URL.revokeObjectURL(url));
        return;
      }
      setItems(loaded.filter(Boolean));
    }).catch(() => {
      if (!cancelled) setItems([]);
    });

    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [attachments]);

  if (!items.length) return null;
  return (
    <div className="history-attachments">
      {items.map(({ metadata, url }) => (
        <div className="history-attachment" key={metadata.id}>
          <button
            type="button"
            className="history-attachment-preview"
            onClick={() => onPreview(url, metadata)}
            title={metadata.name}
          >
            <img src={url} alt={metadata.name || 'Transfer attachment'} />
          </button>
          {onRemove && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => onRemove(metadata)}
              aria-label={removeLabel}
              title={removeLabel}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function HistorySparkline({ chronoEntries }) {
  if (!chronoEntries || chronoEntries.length < 2) return null;

  const width = 440;
  const height = 84;
  const padX = 8;
  const padY = 10;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const values = chronoEntries.map((e) => Number(e.totalAfter) || 0);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal || Math.max(Math.abs(maxVal) * 0.1, 1);
  const lo = minVal - span * 0.1;
  const hi = maxVal + span * 0.1;

  const coords = chronoEntries.map((e, i) => ({
    x: padX + (i / (chronoEntries.length - 1)) * innerW,
    y: padY + (1 - ((Number(e.totalAfter) || 0) - lo) / (hi - lo)) * innerH,
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(padY + innerH).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(padY + innerH).toFixed(2)} Z`;

  return (
    <div className="history-sparkline-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 76, display: 'block' }}
        role="img"
        aria-label="Asset growth history"
      >
        <defs>
          <linearGradient id="rbAssetHistGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#rbAssetHistGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, idx) => (
          <circle
            key={idx}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4 : 2.6}
            fill={idx === coords.length - 1 ? 'var(--accent)' : 'var(--bg-elevated)'}
            stroke="var(--accent)"
            strokeWidth="1.8"
          />
        ))}
      </svg>
    </div>
  );
}

export function AssetModal({
  open,
  asset,
  defaultCategory = 'bank',
  displayCurrency,
  usdToVnd,
  stockFeeDefaults = {},
  t,
  onSave,
  onQuickUpdate,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(asset);
  const [modalTab, setModalTab] = useState('details');
  const [category, setCategory] = useState(defaultCategory);
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [institution, setInstitution] = useState('');
  const [currency, setCurrency] = useState('VND');
  const [balance, setBalance] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [unit, setUnit] = useState('chi');
  const [goldType, setGoldType] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [debtType, setDebtType] = useState('other');
  const [paymentDueDate, setPaymentDueDate] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  // Quick history entry form state
  const [entryType, setEntryType] = useState('add');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryDate, setEntryDate] = useState(() => todayDateKey());
  const [entryUnitPrice, setEntryUnitPrice] = useState('');
  const [entryBuyFeeRate, setEntryBuyFeeRate] = useState('');
  const [entrySellFeeRate, setEntrySellFeeRate] = useState('');
  const [entrySellTaxRate, setEntrySellTaxRate] = useState('');
  const [entryCashDividendTaxRate, setEntryCashDividendTaxRate] =
    useState('');
  const [priceInputMode, setPriceInputMode] = useState('unit');
  const [entryNote, setEntryNote] = useState('');
  const [entryAttachments, setEntryAttachments] = useState([]);
  const [preparingAttachments, setPreparingAttachments] = useState(false);
  const [historySubmitting, setHistorySubmitting] = useState(false);
  const [attachmentPreview, setAttachmentPreview] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState(null);

  const openKeyRef = useRef('');
  const attachmentPreparationRef = useRef(0);
  const historySubmittingRef = useRef(false);
  const historyFormRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const currentStockFeeDefaults =
    asset?.category === 'stocks'
      ? getStockFeeDefaults(stockFeeDefaults, asset.symbol)
      : getStockFeeDefaults(stockFeeDefaults, '');

  useEffect(() => {
    if (!open) {
      openKeyRef.current = '';
      return;
    }
    const nextKey = asset ? `edit:${asset.id}` : `add:${defaultCategory}`;
    const isNewOpen = openKeyRef.current !== nextKey;
    openKeyRef.current = nextKey;

    if (isNewOpen) {
      setModalTab('details');
      setError('');
      setHistoryError('');
      setEditingEntryId(null);
      setPendingDeleteEntry(null);
      setEntryType('add');
      setPriceInputMode('unit');
      setEntryAmount('');
      setEntryAttachments([]);
      setPreparingAttachments(false);
      setHistorySubmitting(false);
      historySubmittingRef.current = false;
      attachmentPreparationRef.current += 1;
      setAttachmentPreview(null);
      setEntryDate(todayDateKey());
      setEntryNote('');
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
      setEntryBuyFeeRate(
        currentStockFeeDefaults.buyFeeRate != null
          ? String(currentStockFeeDefaults.buyFeeRate)
          : ''
      );
      setEntrySellFeeRate(
        currentStockFeeDefaults.sellFeeRate != null
          ? String(currentStockFeeDefaults.sellFeeRate)
          : ''
      );
      setEntrySellTaxRate(
        currentStockFeeDefaults.sellTaxRate != null
          ? String(currentStockFeeDefaults.sellTaxRate)
          : ''
      );
      setEntryCashDividendTaxRate('');
      setEntryUnitPrice(
        asset?.unitPrice != null && Number(asset.unitPrice) > 0
          ? String(asset.unitPrice)
          : ''
      );
    }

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
      setGoldType(asset.goldType || '');
      setMaturityDate(asset.maturityDate || '');
      setDebtType(getDebtType(asset));
      setPaymentDueDate(asset.paymentDueDate || '');
      setPaymentAmount(
        asset.paymentAmount != null ? String(asset.paymentAmount) : ''
      );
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
      setGoldType('');
      setMaturityDate('');
      setDebtType('other');
      setPaymentDueDate('');
      setPaymentAmount('');
      setNote('');
    }
  }, [open, asset, defaultCategory, currentStockFeeDefaults]);

  const timeline = useMemo(
    () => buildHistoryTimeline(asset?.history),
    [asset?.history]
  );
  const chronoEntries = useMemo(() => [...timeline].reverse(), [timeline]);

  const assetIsBalanceMode =
    asset?.category === 'bank' ||
    asset?.category === 'cash' ||
    asset?.category === 'debt';

  const costBasisInfo = useMemo(() => getAssetCostBasis(asset), [asset]);
  const avgBuyPrice = costBasisInfo?.avgBuyPrice ?? null;
  const historyPnL = useMemo(() => getAssetPnL(asset), [asset]);
  const cashDividendTotals = useMemo(
    () =>
      asset?.category === 'stocks'
        ? (Array.isArray(asset.history) ? asset.history : []).reduce(
            (totals, entry) => {
              const breakdown = getCashDividendBreakdown(entry);
              return {
                gross: totals.gross + breakdown.gross,
                tax: totals.tax + breakdown.tax,
                net: totals.net + breakdown.net,
              };
            },
            { gross: 0, tax: 0, net: 0 }
          )
        : { gross: 0, tax: 0, net: 0 },
    [asset]
  );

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
  const draftPnL =
    isEditing &&
    !isBalanceMode &&
    avgBuyPrice !== null &&
    avgBuyPrice > 0 &&
    draft.quantity > 0 &&
    draft.unitPrice > 0 &&
    currency === (asset?.currency || currency)
      ? (() => {
          const costBasis = draft.quantity * avgBuyPrice;
          const profit = nativeTotal - costBasis;
          return {
            costBasis,
            profit,
            percent: (profit / costBasis) * 100,
          };
        })()
      : null;

  function getUnitDisplayLabel(targetAsset) {
    if (!targetAsset) return '';
    if (targetAsset.category === 'gold') return formatGoldUnit(targetAsset.unit);
    return targetAsset.symbol || t('assets.units');
  }

  function formatHistoryValue(val, targetAsset) {
    const num = Number(val) || 0;
    const isBal =
      targetAsset?.category === 'bank' ||
      targetAsset?.category === 'cash' ||
      targetAsset?.category === 'debt';
    if (isBal) {
      return formatMoney(num, targetAsset?.currency || 'VND');
    }
    const unitLabel = getUnitDisplayLabel(targetAsset);
    const maxDec = targetAsset?.category === 'gold' ? 4 : 6;
    return `${formatNumber(num, maxDec)} ${unitLabel}`;
  }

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
    const trimmedName =
      category === 'debt' ? t(`debt.type.${debtType}`) : name.trim();
    if (!trimmedName) {
      setError(t('modal.errorName'));
      return;
    }

    const numBalance = parseDecimalInput(balance);
    const numPaymentAmount = paymentAmount.trim()
      ? parseDecimalInput(paymentAmount)
      : null;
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

    const nowIso = new Date().toISOString();
    const today = todayDateKey();
    let nextHistory = Array.isArray(asset?.history) ? [...asset.history] : [];

    if (!asset) {
      const initialVal = isBalanceMode ? numBalance : numQty;
      if (initialVal > 0) {
        nextHistory.push({
          id: makeId(),
          date: today,
          delta: roundAmount(initialVal),
          ...(!isBalanceMode && numPrice > 0 ? { unitPrice: numPrice } : {}),
          note: note.trim() || t('assetHistory.initialNote'),
          createdAt: nowIso,
        });
      }
    } else {
      const wasBal =
        asset.category === 'bank' ||
        asset.category === 'cash' ||
        asset.category === 'debt';
      if (wasBal === isBalanceMode) {
        const oldVal = wasBal
          ? Number(asset.balance) || 0
          : Number(asset.quantity) || 0;
        const newVal = isBalanceMode ? numBalance : numQty;
        const diff = roundAmount(newVal - oldVal);
        if (diff !== 0) {
          if (nextHistory.length === 0 && oldVal > 0) {
            nextHistory.push({
              id: makeId(),
              date: todayDateKey(asset.updatedAt),
              delta: roundAmount(oldVal),
              ...(!wasBal && Number(asset.unitPrice) > 0
                ? { unitPrice: Number(asset.unitPrice) }
                : {}),
              note: t('assetHistory.initialNote'),
              createdAt: asset.updatedAt || nowIso,
            });
          }
          nextHistory.push({
            id: makeId(),
            date: today,
            delta: diff,
            note: t('assetHistory.autoAdjustedNote'),
            createdAt: nowIso,
          });
        }
      }
    }
    if (
      category === 'debt' &&
      numPaymentAmount !== null &&
      (Number.isNaN(numPaymentAmount) || numPaymentAmount < 0)
    ) {
      setError(t('modal.errorPaymentAmount'));
      return;
    }

    const base = asset ? { ...asset } : {};
    delete base.maturityDate;
    delete base.paymentDueDate;
    delete base.paymentAmount;
    if (category !== 'debt') {
      delete base.debtType;
      delete base.lastPaymentNotificationDate;
    } else if (debtType !== 'credit-card') {
      delete base.lastPaymentNotificationDate;
    } else if (asset?.paymentDueDate !== paymentDueDate) {
      delete base.lastPaymentNotificationDate;
    }
    if (isBalanceMode) {
      delete base.quantity;
      delete base.unitPrice;
      delete base.unit;
      delete base.goldType;
    } else {
      delete base.balance;
      if (category !== 'gold') {
        delete base.unit;
        delete base.goldType;
      } else if (!goldType) {
        delete base.goldType;
      }
    }

    const saved = {
      ...base,
      id: asset?.id || makeId(),
      category,
      name: trimmedName,
      ...(category === 'debt' ? { debtType } : {}),
      symbol: symbol.trim().toUpperCase(),
      institution: institution.trim(),
      currency,
      ...(isBalanceMode
        ? { balance: numBalance }
        : {
            quantity: numQty,
            unitPrice: numPrice,
            ...(category === 'gold'
              ? { unit, ...(goldType ? { goldType } : {}) }
              : {}),
          }),
      ...(isSavings && maturityDate ? { maturityDate } : {}),
      ...(category === 'debt' && debtType === 'credit-card'
        ? {
            ...(paymentDueDate ? { paymentDueDate } : {}),
            ...(numPaymentAmount !== null
              ? { paymentAmount: numPaymentAmount }
              : {}),
          }
        : {}),
      note: note.trim(),
      history: nextHistory,
      updatedAt: nowIso,
    };

    onSave(saved);
  }

  function resetHistoryForm(feeDefaults = currentStockFeeDefaults) {
    setEditingEntryId(null);
    setHistoryError('');
    attachmentPreparationRef.current += 1;
    setPreparingAttachments(false);
    setHistorySubmitting(false);
    historySubmittingRef.current = false;
    setEntryType('add');
    setPriceInputMode('unit');
    setEntryAmount('');
    setEntryDate(todayDateKey());
    setEntryNote('');
    setEntryAttachments([]);
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    setAttachmentPreview(null);
    setEntryBuyFeeRate(
      feeDefaults.buyFeeRate != null ? String(feeDefaults.buyFeeRate) : ''
    );
    setEntrySellFeeRate(
      feeDefaults.sellFeeRate != null ? String(feeDefaults.sellFeeRate) : ''
    );
    setEntrySellTaxRate(
      feeDefaults.sellTaxRate != null ? String(feeDefaults.sellTaxRate) : ''
    );
    setEntryCashDividendTaxRate('');
    setEntryUnitPrice(
      asset?.unitPrice != null && Number(asset.unitPrice) > 0
        ? String(asset.unitPrice)
        : ''
    );
  }

  function handleSwitchPriceInputMode(nextMode) {
    if (nextMode === priceInputMode) return;
    const qty = parseDecimalInput(entryAmount);
    const val = parseDecimalInput(entryUnitPrice);
    if (!Number.isNaN(qty) && qty > 0 && !Number.isNaN(val) && val > 0) {
      const converted =
        nextMode === 'total'
          ? (asset?.currency || 'VND') === 'VND'
            ? Math.round(val * qty)
            : roundAmount(val * qty, 2)
          : roundAmount(val / qty, 6);
      setEntryUnitPrice(String(converted));
    }
    setPriceInputMode(nextMode);
  }

  function handleStartEditHistoryEntry(entry) {
    const delta = Number(entry.delta) || 0;
    setEditingEntryId(entry.id);
    setHistoryError('');
    setEntryType(
      entry.type === 'stock-dividend-cash'
        ? 'dividend-cash'
        : entry.type === 'stock-bonus'
          ? 'bonus-shares'
          : delta < 0
            ? 'remove'
            : 'add'
    );
    setPriceInputMode('unit');
    setEntryAmount(
      entry.type === 'stock-dividend-cash'
        ? String(
            Number(entry.cashDividendAmount) ||
              Number(entry.dividendAmount) ||
              0
          )
        : entry.type === 'stock-bonus'
          ? String(
              delta > 0
                ? delta
                : Math.abs(Number(entry.bonusShares) || 0)
            )
          : String(Math.abs(delta))
    );
    setEntryDate(entry.date || todayDateKey());
    setEntryBuyFeeRate(
      entry.buyFeeRate != null ? String(entry.buyFeeRate) : ''
    );
    setEntrySellFeeRate(
      entry.sellFeeRate != null ? String(entry.sellFeeRate) : ''
    );
    setEntrySellTaxRate(
      entry.sellTaxRate != null ? String(entry.sellTaxRate) : ''
    );
    setEntryCashDividendTaxRate(
      entry.cashDividendTaxRate != null
        ? String(entry.cashDividendTaxRate)
        : '0'
    );
    setEntryUnitPrice(
      entry.unitPrice != null && Number(entry.unitPrice) > 0
        ? String(entry.unitPrice)
        : ''
    );
    setEntryNote(entry.note || '');
    attachmentPreparationRef.current += 1;
    setPreparingAttachments(false);
    setEntryAttachments([]);
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    setAttachmentPreview(null);
    historyFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleAttachmentSelection(files) {
    const selectionId = ++attachmentPreparationRef.current;
    const selectedFiles = Array.from(files || []).slice(0, 10);
    setEntryAttachments([]);
    setHistoryError('');
    if (selectedFiles.length === 0) return;

    setPreparingAttachments(true);
    try {
      const prepared = await Promise.all(
        selectedFiles.map((file) => compressAttachment(file))
      );
      if (selectionId === attachmentPreparationRef.current) {
        setEntryAttachments(prepared);
      }
    } catch {
      if (selectionId === attachmentPreparationRef.current) {
        setHistoryError(t('assetHistory.attachmentsError'));
      }
    } finally {
      if (selectionId === attachmentPreparationRef.current) {
        setPreparingAttachments(false);
      }
    }
  }

  async function storePendingAttachments(existing = []) {
    const attachments = Array.isArray(existing) ? [...existing] : [];
    const persistedIds = [];
    try {
      for (const attachment of entryAttachments) {
        await putAttachment(attachment);
        persistedIds.push(attachment.id);
        attachments.push(attachmentMetadata(attachment));
      }
    } catch (error) {
      await deleteAttachments(persistedIds);
      throw error;
    }
    return attachments;
  }

  async function handleSubmitHistoryEntry(e) {
    e.preventDefault();
    if (!asset || !onQuickUpdate) return;
    if (preparingAttachments || historySubmittingRef.current) return;
    setHistoryError('');

    const rawAmount = parseDecimalInput(entryAmount);
    if (Number.isNaN(rawAmount) || rawAmount <= 0) {
      setHistoryError(t('assetHistory.errorAmount'));
      return;
    }

    const buyFeeRate = parseDecimalInput(entryBuyFeeRate);
    const sellFeeRate = parseDecimalInput(entrySellFeeRate);
    const sellTaxRate = parseDecimalInput(entrySellTaxRate);
    const cashDividendTaxRate =
      entryType === 'dividend-cash'
        ? parseDecimalInput(entryCashDividendTaxRate)
        : 0;
    if (
      entryType === 'dividend-cash' &&
      (Number.isNaN(cashDividendTaxRate) ||
        cashDividendTaxRate < 0 ||
        cashDividendTaxRate > 100)
    ) {
      setHistoryError(t('assetHistory.errorRate'));
      return;
    }
    const cashDividendTaxAmount =
      entryType === 'dividend-cash'
        ? Math.round(rawAmount * cashDividendTaxRate / 100)
        : 0;
    const cashDividendNetAmount =
      entryType === 'dividend-cash'
        ? Math.round(rawAmount - cashDividendTaxAmount)
        : 0;
    const hasInvalidStockRate =
      asset.category === 'stocks' &&
      (entryType === 'add'
        ? buyFeeRate > 100
        : entryType === 'remove'
          ? sellFeeRate > 100 ||
          sellTaxRate > 100 ||
          sellFeeRate + sellTaxRate > 100
          : false);
    if (hasInvalidStockRate) {
      setHistoryError(t('assetHistory.errorRate'));
      return;
    }

    const currentTotal = assetIsBalanceMode
      ? Number(asset.balance) || 0
      : Number(asset.quantity) || 0;
    const isStockCashDividend =
      asset.category === 'stocks' && entryType === 'dividend-cash';
    const isStockBonusShares =
      asset.category === 'stocks' && entryType === 'bonus-shares';
    const signedDelta = isStockCashDividend
      ? 0
      : roundAmount(entryType === 'remove' ? -rawAmount : rawAmount);

    const nowIso = new Date().toISOString();
    const rawPriceInput = entryUnitPrice.trim()
      ? parseDecimalInput(entryUnitPrice)
      : 0;
    const computedUnitPrice =
      !Number.isNaN(rawPriceInput) && rawPriceInput > 0
        ? priceInputMode === 'total'
          ? roundAmount(rawPriceInput / rawAmount, 6)
          : rawPriceInput
        : 0;
    const hasValidPrice =
      !assetIsBalanceMode &&
      !isStockCashDividend &&
      !isStockBonusShares &&
      computedUnitPrice > 0;
    const feeDefaultsUpdate = (() => {
      if (asset.category !== 'stocks' || !asset.symbol?.trim()) return null;

      const rates = {};
      if (entryType === 'add' && entryBuyFeeRate.trim()) {
        rates.buyFeeRate = buyFeeRate;
      }
      if (entryType === 'remove' && entrySellFeeRate.trim()) {
        rates.sellFeeRate = sellFeeRate;
      }
      if (entryType === 'remove' && entrySellTaxRate.trim()) {
        rates.sellTaxRate = sellTaxRate;
      }
      return Object.keys(rates).length
        ? { symbol: asset.symbol, rates }
        : null;
    })();

    if (editingEntryId) {
      const currentHistory = Array.isArray(asset.history) ? asset.history : [];
      const oldEntry = currentHistory.find((h) => h.id === editingEntryId);
      if (!oldEntry) {
        resetHistoryForm();
        return;
      }

      const oldDelta =
        oldEntry.type === 'stock-dividend-cash'
          ? 0
          : oldEntry.type === 'stock-bonus'
          ? (Number(oldEntry.delta) || 0) > 0
            ? Number(oldEntry.delta)
            : Math.abs(Number(oldEntry.bonusShares) || 0)
          : Number(oldEntry.delta) || 0;
      const nextTotal = roundAmount(currentTotal - oldDelta + signedDelta);
      if (nextTotal < 0) {
        setHistoryError(t('assetHistory.errorNegative'));
        return;
      }

      const updatedEntry = {
        ...oldEntry,
        date: entryDate || todayDateKey(),
        delta: signedDelta,
      };
      delete updatedEntry.type;
      delete updatedEntry.cashDividendAmount;
      delete updatedEntry.cashDividendTaxRate;
      delete updatedEntry.cashDividendTaxAmount;
      delete updatedEntry.cashDividendNetAmount;
      delete updatedEntry.bonusShares;
      delete updatedEntry.buyFeeRate;
      delete updatedEntry.sellFeeRate;
      delete updatedEntry.sellTaxRate;
      if (isStockCashDividend) {
        updatedEntry.type = 'stock-dividend-cash';
        updatedEntry.cashDividendAmount = rawAmount;
        updatedEntry.cashDividendTaxRate = cashDividendTaxRate;
        updatedEntry.cashDividendTaxAmount = cashDividendTaxAmount;
        updatedEntry.cashDividendNetAmount = cashDividendNetAmount;
        delete updatedEntry.unitPrice;
      } else if (isStockBonusShares) {
        updatedEntry.type = 'stock-bonus';
        updatedEntry.bonusShares = rawAmount;
        delete updatedEntry.unitPrice;
      } else if (asset.category === 'stocks') {
        if (entryType === 'add' && buyFeeRate > 0) {
          updatedEntry.buyFeeRate = buyFeeRate;
        } else if (entryType === 'remove') {
          if (sellFeeRate > 0) updatedEntry.sellFeeRate = sellFeeRate;
          if (sellTaxRate > 0) updatedEntry.sellTaxRate = sellTaxRate;
        }
      }
      if (hasValidPrice) {
        updatedEntry.unitPrice = computedUnitPrice;
      } else {
        delete updatedEntry.unitPrice;
      }
      if (entryNote.trim()) {
        updatedEntry.note = entryNote.trim();
      } else {
        delete updatedEntry.note;
      }
      historySubmittingRef.current = true;
      setHistorySubmitting(true);
      let nextAttachments;
      try {
        nextAttachments = await storePendingAttachments(oldEntry.attachments);
      } catch {
        setHistoryError(t('assetHistory.attachmentsError'));
        return;
      } finally {
        historySubmittingRef.current = false;
        setHistorySubmitting(false);
      }
      if (nextAttachments.length > 0) {
        updatedEntry.attachments = nextAttachments;
      } else {
        delete updatedEntry.attachments;
      }

      const nextHistory = currentHistory.map((h) =>
        h.id === editingEntryId ? updatedEntry : h
      );

      const updated = {
        ...asset,
        ...(assetIsBalanceMode
          ? { balance: nextTotal }
          : { quantity: nextTotal }),
        history: nextHistory,
        updatedAt: nowIso,
      };

      onQuickUpdate(updated, 'updated', feeDefaultsUpdate);
      resetHistoryForm({
        ...currentStockFeeDefaults,
        ...feeDefaultsUpdate?.rates,
      });
      return;
    }

    const nextTotal = roundAmount(currentTotal + signedDelta);
    if (nextTotal < 0) {
      setHistoryError(t('assetHistory.errorNegative'));
      return;
    }

    historySubmittingRef.current = true;
    setHistorySubmitting(true);
    let nextAttachments;
    try {
      nextAttachments = await storePendingAttachments();
    } catch {
      setHistoryError(t('assetHistory.attachmentsError'));
      historySubmittingRef.current = false;
      setHistorySubmitting(false);
      return;
    }
    historySubmittingRef.current = false;
    setHistorySubmitting(false);

    const nextHistory = Array.isArray(asset.history) ? [...asset.history] : [];
    if (nextHistory.length === 0 && currentTotal > 0) {
      nextHistory.push({
        id: makeId(),
        date: todayDateKey(asset.updatedAt),
        delta: roundAmount(currentTotal),
        ...(!assetIsBalanceMode && Number(asset.unitPrice) > 0
          ? { unitPrice: Number(asset.unitPrice) }
          : {}),
        note: t('assetHistory.initialNote'),
        createdAt: asset.updatedAt || nowIso,
      });
    }

    nextHistory.push({
      id: makeId(),
      date: entryDate || todayDateKey(),
      delta: signedDelta,
      ...(hasValidPrice ? { unitPrice: computedUnitPrice } : {}),
      ...(asset.category === 'stocks' && entryType === 'add' && buyFeeRate > 0
        ? { buyFeeRate }
        : {}),
      ...(asset.category === 'stocks' &&
      entryType === 'remove' &&
      sellFeeRate > 0
        ? { sellFeeRate }
        : {}),
      ...(asset.category === 'stocks' &&
      entryType === 'remove' &&
      sellTaxRate > 0
        ? { sellTaxRate }
        : {}),
      ...(editingEntryId && isStockCashDividend
        ? {
            type: 'stock-dividend-cash',
            cashDividendAmount: rawAmount,
            cashDividendTaxRate,
            cashDividendTaxAmount,
            cashDividendNetAmount,
          }
        : {}),
      ...(editingEntryId && isStockBonusShares
        ? {
            type: 'stock-bonus',
            bonusShares: rawAmount,
          }
        : {}),
      ...(nextAttachments.length > 0
        ? { attachments: nextAttachments }
        : {}),
      ...(entryNote.trim() ? { note: entryNote.trim() } : {}),
      createdAt: nowIso,
    });

    const updated = {
      ...asset,
      ...(assetIsBalanceMode
        ? { balance: nextTotal }
        : { quantity: nextTotal }),
      history: nextHistory,
      updatedAt: nowIso,
    };

    onQuickUpdate(updated, 'added', feeDefaultsUpdate);
    setEntryAmount('');
    if (priceInputMode === 'total') {
      setEntryUnitPrice('');
    }
    setEntryNote('');
    setEntryDate(todayDateKey());
    setEntryAttachments([]);
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
  }

  async function handleRemoveHistoryAttachment(entry, attachment) {
    if (!asset || !onQuickUpdate || !attachment?.id) return;
    await deleteAttachment(attachment.id);
    const nextHistory = (Array.isArray(asset.history) ? asset.history : []).map(
      (item) =>
        item.id === entry.id
          ? {
              ...item,
              attachments: (Array.isArray(item.attachments)
                ? item.attachments
                : []
              ).filter((itemAttachment) => itemAttachment.id !== attachment.id),
            }
          : item
    );
    onQuickUpdate(
      {
        ...asset,
        history: nextHistory,
        updatedAt: new Date().toISOString(),
      },
      'updated'
    );
  }

  async function handleConfirmDeleteHistoryEntry() {
    const entry = pendingDeleteEntry;
    if (!entry || !asset || !onQuickUpdate) {
      setPendingDeleteEntry(null);
      return;
    }
    if (editingEntryId === entry.id) {
      resetHistoryForm();
    }
    const currentTotal = assetIsBalanceMode
      ? Number(asset.balance) || 0
      : Number(asset.quantity) || 0;
    const entryDelta =
      entry.type === 'stock-dividend-cash'
        ? 0
        : entry.type === 'stock-bonus'
        ? (Number(entry.delta) || 0) > 0
          ? Number(entry.delta)
          : Math.abs(Number(entry.bonusShares) || 0)
        : Number(entry.delta) || 0;
    const nextTotal = Math.max(
      0,
      roundAmount(currentTotal - entryDelta)
    );
    const nextHistory = (asset.history || []).filter((h) => h.id !== entry.id);

    const updated = {
      ...asset,
      ...(assetIsBalanceMode
        ? { balance: nextTotal }
        : { quantity: nextTotal }),
      history: nextHistory,
      updatedAt: new Date().toISOString(),
    };

    setPendingDeleteEntry(null);
    if (Array.isArray(entry.attachments)) {
      await Promise.all(
        entry.attachments
          .map((attachment) => attachment?.id)
          .filter(Boolean)
          .map((id) => deleteAttachment(id))
      );
    }
    onQuickUpdate(updated, 'deleted');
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

  function getDebtType(targetAsset) {
    const savedType = targetAsset?.debtType;
    if (['credit-card', 'cash', 'other'].includes(savedType)) return savedType;
    const legacyName = String(targetAsset?.name || '').toLowerCase().trim();
    if (
      legacyName.includes('credit card') ||
      legacyName.includes('card') ||
      legacyName.includes('thẻ tín dụng') ||
      legacyName.includes('the tin dung')
    ) {
      return 'credit-card';
    }
    if (legacyName === 'cash' || legacyName === 'tiền mặt') return 'cash';
    return 'other';
  }

  const priceUnitLabel =
    category === 'gold'
      ? formatGoldUnit(unit)
      : category === 'crypto'
        ? t('modal.priceCoin')
        : t('modal.priceShare');

  const histQty = parseDecimalInput(entryAmount);
  const histPriceVal = parseDecimalInput(entryUnitPrice);
  const histPricePreview =
    asset &&
    !assetIsBalanceMode &&
    !Number.isNaN(histQty) &&
    histQty > 0 &&
    !Number.isNaN(histPriceVal) &&
    histPriceVal > 0
      ? priceInputMode === 'total'
        ? t('assetHistory.previewUnitPrice', {
            value: formatMoney(histPriceVal / histQty, asset.currency || 'VND'),
            unit: getUnitDisplayLabel(asset),
          })
        : t('assetHistory.previewTotal', {
            value: formatMoney(histPriceVal * histQty, asset.currency || 'VND'),
          })
      : '';

  return (
    <>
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

        {isEditing && (
          <div className="segmented modal-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === 'details'}
              className={modalTab === 'details' ? 'active' : ''}
              onClick={() => setModalTab('details')}
            >
              {t('modal.tabDetails')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === 'history'}
              className={modalTab === 'history' ? 'active' : ''}
              onClick={() => setModalTab('history')}
            >
              {t('modal.tabHistory')}
              {timeline.length > 0 ? ` (${timeline.length})` : ''}
            </button>
          </div>
        )}

        {(!isEditing || modalTab === 'details') && (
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
            ) : category === 'debt' ? (
              <select
                id="asset-name"
                value={debtType}
                onChange={(e) => setDebtType(e.target.value)}
              >
                <option value="credit-card">{t('debt.type.creditCard')}</option>
                <option value="cash">{t('debt.type.cash')}</option>
                <option value="other">{t('debt.type.other')}</option>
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
              {isDebt && debtType === 'credit-card' && (
                <>
                  <div className="field-row">
                    <div className="field">
                      <label htmlFor="asset-payment-due-date">
                        {t('modal.paymentDueDate')}
                      </label>
                      <input
                        id="asset-payment-due-date"
                        type="date"
                        value={paymentDueDate}
                        onChange={(e) => setPaymentDueDate(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="asset-payment-amount">
                        {t('modal.paymentAmount')}
                      </label>
                      <input
                        id="asset-payment-amount"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        value={paymentAmount}
                        onChange={(e) =>
                          setPaymentAmount(sanitizeDecimalInput(e.target.value))
                        }
                      />
                    </div>
                  </div>
                </>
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
              {isEditing &&
                asset &&
                !assetIsBalanceMode &&
                roundAmount((parseDecimalInput(quantity) || 0) - (Number(asset.quantity) || 0)) !== 0 && (
                  <div className="field-warn-hint">
                    {t('assetHistory.qtyAutoAdjustHint')}
                  </div>
                )}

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

              {category === 'gold' && (
                <div className="field">
                  <label htmlFor="asset-gold-type">{t('modal.goldType')}</label>
                  <select
                    id="asset-gold-type"
                    value={goldType}
                    onChange={(e) => setGoldType(e.target.value)}
                  >
                    <option value="">{t('modal.goldTypeAuto')}</option>
                    {GOLD_PRICE_TYPES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {typeof document !== 'undefined' &&
                        document.documentElement.lang === 'en'
                          ? item.labelEn
                          : item.label}
                      </option>
                    ))}
                    <option value="manual">{t('modal.goldTypeManual')}</option>
                  </select>
                  {goldType !== 'manual' && (() => {
                    const isEn =
                      typeof document !== 'undefined' &&
                      document.documentElement.lang === 'en';
                    const detectedCode = resolveGoldPriceType({
                      category: 'gold',
                      name,
                      symbol,
                      institution,
                      goldType,
                    });
                    const detectedItem = GOLD_PRICE_TYPES.find(
                      (item) => item.id === detectedCode
                    );
                    const sourceLabel = detectedItem
                      ? `${isEn ? detectedItem.labelEn : detectedItem.label} (${detectedItem.id})`
                      : detectedCode;
                    return (
                      <div className="field-preview-hint">
                        {!goldType && sourceLabel
                          ? t('modal.goldBuyAutoHint', { source: sourceLabel })
                          : t('modal.goldBuyHint')}
                      </div>
                    );
                  })()}
                </div>
              )}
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
              {draftPnL && (
                <div
                  className={`tabular ${
                    draftPnL.profit > 0.005
                      ? 'pnl-pos'
                      : draftPnL.profit < -0.005
                        ? 'pnl-neg'
                        : 'pnl-flat'
                  }`}
                  style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}
                >
                  {t('assets.pnlLabel')}: {formatSignedMoney(draftPnL.profit, currency)} (
                  {formatSignedPercent(draftPnL.percent)})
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
        )}

        {isEditing && modalTab === 'history' && (
          <div className="form-grid">
            <div className="history-summary-card">
              <div className="history-summary-row">
                <div>
                  <div className="history-summary-label">
                    {t('assetHistory.summaryTotal')}
                  </div>
                  <div className="history-summary-value tabular">
                    {formatHistoryValue(
                      assetIsBalanceMode ? asset.balance : asset.quantity,
                      asset
                    )}
                  </div>
                </div>
                {avgBuyPrice !== null && (
                  <div style={{ textAlign: 'right' }}>
                    <div className="history-summary-label">
                      {t('assetHistory.avgPrice')}
                    </div>
                    <div
                      className="tabular"
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatMoney(avgBuyPrice, asset.currency || 'VND')}
                    </div>
                  </div>
                )}
              </div>
              {cashDividendTotals.gross > 0 && (
                <div className="history-summary-row history-summary-divider">
                  <div>
                    <div className="history-summary-label">
                      {t('assetHistory.cashDividendTotal')}
                    </div>
                    <div
                      className="tabular pnl-pos"
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatSignedMoney(
                        cashDividendTotals.gross,
                        asset.currency || 'VND'
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="history-summary-label">
                      {t('assetHistory.cashDividendTaxTotal')}
                    </div>
                    <div
                      className="tabular pnl-neg"
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatSignedMoney(
                        -cashDividendTotals.tax,
                        asset.currency || 'VND'
                      )}
                    </div>
                  </div>
                </div>
              )}
              {cashDividendTotals.net > 0 && (
                <div className="history-summary-row history-summary-divider">
                  <div>
                    <div className="history-summary-label">
                      {t('assetHistory.cashDividendNetTotal')}
                    </div>
                    <div
                      className="tabular pnl-pos"
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatSignedMoney(
                        cashDividendTotals.net,
                        asset.currency || 'VND'
                      )}
                    </div>
                  </div>
                </div>
              )}
              {historyPnL && (
                <div className="history-summary-row history-summary-divider">
                  <div>
                    <div className="history-summary-label">
                      {t('assetHistory.costBasis')}
                    </div>
                    <div
                      className="tabular"
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatMoney(historyPnL.costBasis, asset.currency || 'VND')}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="history-summary-label">
                      {t('assetHistory.pnl')}
                    </div>
                    <div
                      className={`tabular ${
                        historyPnL.profit > 0.005
                          ? 'pnl-pos'
                          : historyPnL.profit < -0.005
                            ? 'pnl-neg'
                            : 'pnl-flat'
                      }`}
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatSignedMoney(
                        historyPnL.profit,
                        asset.currency || 'VND'
                      )}{' '}
                      ({formatSignedPercent(historyPnL.percent)})
                    </div>
                  </div>
                </div>
              )}
              {costBasisInfo?.hasRealized && (
                <div className="history-summary-row history-summary-divider">
                  <div>
                    <div className="history-summary-label">
                      {t('assetHistory.realizedPnl')}
                    </div>
                    <div
                      className={`tabular ${
                        costBasisInfo.realizedProfit > 0.005
                          ? 'pnl-pos'
                          : costBasisInfo.realizedProfit < -0.005
                            ? 'pnl-neg'
                            : 'pnl-flat'
                      }`}
                      style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                    >
                      {formatSignedMoney(
                        costBasisInfo.realizedProfit,
                        asset.currency || 'VND'
                      )}
                    </div>
                  </div>
                  {historyPnL && (
                    <div style={{ textAlign: 'right' }}>
                      <div className="history-summary-label">
                        {t('assetHistory.totalPnl')}
                      </div>
                      <div
                        className={`tabular ${
                          historyPnL.totalProfit > 0.005
                            ? 'pnl-pos'
                            : historyPnL.totalProfit < -0.005
                              ? 'pnl-neg'
                              : 'pnl-flat'
                        }`}
                        style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}
                      >
                        {formatSignedMoney(
                          historyPnL.totalProfit,
                          asset.currency || 'VND'
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <HistorySparkline chronoEntries={chronoEntries} />

            <form
              ref={historyFormRef}
              className={`history-quick-form${editingEntryId ? ' editing' : ''}`}
              onSubmit={handleSubmitHistoryEntry}
            >
              <div className="history-quick-header">
                <span className="history-quick-title">
                  {editingEntryId
                    ? t('assetHistory.editTitle')
                    : t('assetHistory.addTitle')}
                </span>
                <div className="segmented">
                  <button
                    type="button"
                    className={entryType === 'add' ? 'active' : ''}
                    onClick={() => {
                      setEntryType('add');
                      setEntryUnitPrice(
                        asset?.unitPrice != null &&
                          Number(asset.unitPrice) > 0
                          ? String(asset.unitPrice)
                          : ''
                      );
                      setHistoryError('');
                    }}
                  >
                    {t('assetHistory.typeAdd')}
                  </button>
                  <button
                    type="button"
                    className={entryType === 'remove' ? 'active' : ''}
                    onClick={() => {
                      setEntryType('remove');
                      setEntryUnitPrice(
                        asset?.unitPrice != null &&
                          Number(asset.unitPrice) > 0
                          ? String(asset.unitPrice)
                          : ''
                      );
                      setHistoryError('');
                    }}
                  >
                    {t('assetHistory.typeRemove')}
                  </button>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="hist-amount">
                    {assetIsBalanceMode
                      ? t('assetHistory.amountLabelMoney')
                      : entryType === 'dividend-cash'
                        ? t('assetHistory.cashDividendLabel')
                        : entryType === 'bonus-shares'
                          ? `${t('assetHistory.bonusSharesLabel')} (${getUnitDisplayLabel(asset)})`
                          : `${t('assetHistory.amountLabelQty')} (${getUnitDisplayLabel(asset)})`}
                  </label>
                  <input
                    id="hist-amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={assetIsBalanceMode ? '0' : '1'}
                    value={entryAmount}
                    onChange={(e) =>
                      setEntryAmount(sanitizeDecimalInput(e.target.value))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="hist-date">{t('assetHistory.dateLabel')}</label>
                  <input
                    id="hist-date"
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                  />
                </div>
              </div>

              {entryType === 'dividend-cash' && (
                <div className="field">
                  <label htmlFor="hist-cash-dividend-tax">
                    {t('assetHistory.cashDividendTaxRate')}
                  </label>
                  <input
                    id="hist-cash-dividend-tax"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="5"
                    value={entryCashDividendTaxRate}
                    onChange={(e) =>
                      setEntryCashDividendTaxRate(
                        sanitizeDecimalInput(e.target.value)
                      )
                    }
                  />
                  {parseDecimalInput(entryAmount) > 0 && (
                    <div className="field-preview-hint tabular">
                      {t('assetHistory.cashDividendNetPreview', {
                        value: formatMoney(
                          Math.max(
                            0,
                            Math.round(
                              parseDecimalInput(entryAmount) -
                                parseDecimalInput(entryAmount) *
                                  (parseDecimalInput(entryCashDividendTaxRate) || 0) /
                                  100
                            )
                          ),
                          asset.currency || 'VND'
                        ),
                      })}
                    </div>
                  )}
                </div>
              )}

              {!assetIsBalanceMode &&
                entryType !== 'dividend-cash' &&
                entryType !== 'bonus-shares' && (
                <div className="field">
                  <div className="field-label-row">
                    <label htmlFor="hist-price" style={{ margin: 0 }}>
                      {priceInputMode === 'total'
                        ? entryType === 'remove'
                          ? t('assetHistory.totalAmountSellLabel')
                          : t('assetHistory.totalAmountLabel')
                        : entryType === 'remove'
                          ? t('assetHistory.unitPriceSellLabel')
                          : t('assetHistory.unitPriceLabel')}{' '}
                      ({asset.currency || 'VND'})
                    </label>
                    <div className="inline-segmented" role="group">
                      <button
                        type="button"
                        className={priceInputMode === 'unit' ? 'active' : ''}
                        onClick={() => handleSwitchPriceInputMode('unit')}
                      >
                        {t('assetHistory.priceModeUnit')}
                      </button>
                      <button
                        type="button"
                        className={priceInputMode === 'total' ? 'active' : ''}
                        onClick={() => handleSwitchPriceInputMode('total')}
                      >
                        {t('assetHistory.priceModeTotal')}
                      </button>
                    </div>
                  </div>
                  <input
                    id="hist-price"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={entryUnitPrice}
                    onChange={(e) =>
                      setEntryUnitPrice(sanitizeDecimalInput(e.target.value))
                    }
                  />
                  {histPricePreview && (
                    <div className="field-preview-hint tabular">
                      {histPricePreview}
                    </div>
                  )}
                </div>
              )}

              {asset.category === 'stocks' && (
                <div className="field-row">
                  {entryType === 'add' ? (
                    <div className="field" style={{ gridColumn: '1 / -1' }}>
                      <label htmlFor="hist-buy-fee">
                        {t('assetHistory.buyFeeRate')}
                      </label>
                      <input
                        id="hist-buy-fee"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        value={entryBuyFeeRate}
                        onChange={(e) =>
                          setEntryBuyFeeRate(
                            sanitizeDecimalInput(e.target.value)
                          )
                        }
                      />
                    </div>
                  ) : (
                    <>
                      <div className="field">
                        <label htmlFor="hist-sell-fee">
                          {t('assetHistory.sellFeeRate')}
                        </label>
                        <input
                          id="hist-sell-fee"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0"
                          value={entrySellFeeRate}
                          onChange={(e) =>
                            setEntrySellFeeRate(
                              sanitizeDecimalInput(e.target.value)
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="hist-sell-tax">
                          {t('assetHistory.sellTaxRate')}
                        </label>
                        <input
                          id="hist-sell-tax"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0"
                          value={entrySellTaxRate}
                          onChange={(e) =>
                            setEntrySellTaxRate(
                              sanitizeDecimalInput(e.target.value)
                            )
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="field">
                <input
                  id="hist-note"
                  type="text"
                  placeholder={t('assetHistory.notePlaceholder')}
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  aria-label={t('modal.note')}
                />
              </div>

              <div className="field">
                <label htmlFor="hist-attachments">
                  {t('assetHistory.attachmentsLabel')}
                </label>
                <input
                  ref={attachmentInputRef}
                  id="hist-attachments"
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={historySubmitting}
                  onChange={(e) => {
                    handleAttachmentSelection(e.target.files);
                    e.target.value = '';
                  }}
                />
                {preparingAttachments && (
                  <div className="field-preview-hint">
                    {t('assetHistory.preparingAttachments')}
                  </div>
                )}
                {entryAttachments.length > 0 && (
                  <div className="field-preview-hint">
                    {entryAttachments.map((attachment) => (
                      <div key={attachment.id}>
                        <div>{attachment.name}</div>
                        <div>
                          {t('assetHistory.originalSize', {
                            size: formatAttachmentSize(attachment.originalSize),
                          })}
                          {' · '}
                          {t('assetHistory.compressedSize', {
                            size: formatAttachmentSize(attachment.compressedSize),
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {historyError && (
                <div
                  style={{ color: 'var(--negative)', fontSize: 12, fontWeight: 500 }}
                >
                  {historyError}
                </div>
              )}

              {editingEntryId ? (
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                    onClick={resetHistoryForm}
                    disabled={historySubmitting}
                  >
                    {t('assetHistory.cancelEdit')}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ flex: 1.4 }}
                    disabled={preparingAttachments || historySubmitting}
                  >
                    {historySubmitting
                      ? t('assetHistory.savingEntry')
                      : t('assetHistory.submitEdit')}
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={preparingAttachments || historySubmitting}
                >
                  {historySubmitting
                    ? t('assetHistory.savingEntry')
                    : t('assetHistory.submitAdd')}
                </button>
              )}
            </form>

            {timeline.length === 0 ? (
              <div className="empty-state" style={{ padding: '14px 10px' }}>
                <p style={{ margin: 0 }}>{t('assetHistory.empty')}</p>
              </div>
            ) : (
              <div className="history-timeline">
                {timeline.map((entry) => {
                  const isPos = (Number(entry.delta) || 0) >= 0;
                  const isEditingEntry = editingEntryId === entry.id;
                  const metaParts = [];
                  if (entry.type === 'stock-dividend-cash') {
                    const dividend = getCashDividendBreakdown(entry);
                    metaParts.push(
                      `${t('assetHistory.typeCashDividend')}: ${formatMoney(
                        dividend.gross,
                        asset.currency || 'VND'
                      )}`
                    );
                    metaParts.push(
                      `${t('assetHistory.cashDividendTax')}: ${formatMoney(
                        dividend.tax,
                        asset.currency || 'VND'
                      )} (${formatNumber(dividend.taxRate, 2)}%)`
                    );
                    metaParts.push(
                      `${t('assetHistory.cashDividendNet')}: ${formatMoney(
                        dividend.net,
                        asset.currency || 'VND'
                      )}`
                    );
                  } else if (entry.type === 'stock-bonus') {
                    metaParts.push(
                      `${t('assetHistory.typeBonusShares')}: ${formatNumber(
                        Math.abs(Number(entry.delta) || Number(entry.bonusShares) || 0),
                        6
                      )} ${getUnitDisplayLabel(asset)}`
                    );
                  } else if (!assetIsBalanceMode && Number(entry.unitPrice) > 0) {
                    metaParts.push(
                      formatMoney(entry.unitPrice, asset.currency || 'VND')
                    );
                  }
                  if (asset.category === 'stocks') {
                    const isBuy = (Number(entry.delta) || 0) > 0;
                    const transactionValue =
                      Math.abs(Number(entry.delta) || 0) *
                      (Number(entry.unitPrice) || 0);
                    const feeRate = isBuy
                      ? Number(entry.buyFeeRate)
                      : Number(entry.sellFeeRate);
                    const taxRate = Number(entry.sellTaxRate);
                    if (feeRate > 0) {
                      metaParts.push(
                        `${t(isBuy ? 'assetHistory.buyFeeRateShort' : 'assetHistory.sellFeeRateShort')}${
                          transactionValue > 0
                            ? ` ${formatMoney(
                                (transactionValue * feeRate) / 100,
                                asset.currency || 'VND'
                              )}`
                            : ''
                        } (${formatNumber(feeRate, 2)}%)`
                      );
                    }
                    if (taxRate > 0) {
                      metaParts.push(
                        `${t('assetHistory.sellTaxRateShort')}${
                          transactionValue > 0
                            ? ` ${formatMoney(
                                (transactionValue * taxRate) / 100,
                                asset.currency || 'VND'
                              )}`
                            : ''
                        } (${formatNumber(taxRate, 2)}%)`
                      );
                    }
                  }
                  if (entry.note) {
                    metaParts.push(entry.note);
                  }
                  return (
                    <div
                      key={entry.id}
                      className={`history-entry${isEditingEntry ? ' editing' : ''}`}
                    >
                      <div className="history-entry-left">
                        <div className="history-entry-top">
                          <span
                            className={`history-delta tabular ${isPos ? 'pos' : 'neg'}`}
                          >
                            {entry.type === 'stock-dividend-cash'
                              ? formatSignedMoney(
                                  getCashDividendBreakdown(entry).net,
                                  asset.currency || 'VND'
                                )
                              : `${isPos ? '+' : '−'}${formatHistoryValue(
                                  Math.abs(Number(entry.delta) || 0),
                                  asset
                                )}`}
                          </span>
                          <span className="history-entry-date tabular">
                            {formatNumericDate(entry.date)}
                          </span>
                        </div>
                        <div className="history-entry-total tabular">
                          {t('assetHistory.totalAfter', {
                            value: formatHistoryValue(entry.totalAfter, asset),
                          })}
                        </div>
                        {metaParts.length > 0 && (
                          <div className="history-entry-meta">
                            {metaParts.join(' · ')}
                          </div>
                        )}
                        {Array.isArray(entry.attachments) &&
                          entry.attachments.length > 0 && (
                            <HistoryAttachmentGallery
                              attachments={entry.attachments}
                              removeLabel={t(
                                'assetHistory.deleteAttachmentAria'
                              )}
                              onRemove={(attachment) =>
                                handleRemoveHistoryAttachment(
                                  entry,
                                  attachment
                                )
                              }
                              onPreview={(url, metadata) =>
                                setAttachmentPreview({
                                  url,
                                  name: metadata?.name || '',
                                })
                              }
                            />
                          )}
                      </div>
                      <div className="history-entry-actions">
                        <button
                          type="button"
                          className={`icon-btn${isEditingEntry ? ' primary' : ''}`}
                          style={{ width: 32, height: 32 }}
                          onClick={() =>
                            isEditingEntry
                              ? resetHistoryForm()
                              : handleStartEditHistoryEntry(entry)
                          }
                          aria-label={t('assetHistory.editAria')}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 32, height: 32 }}
                          onClick={() => setPendingDeleteEntry(entry)}
                          aria-label={t('assetHistory.deleteAria')}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      </div>

      {attachmentPreview && (
        <div
          className="attachment-preview-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setAttachmentPreview(null)}
        >
          <button
            type="button"
            className="icon-btn attachment-preview-close"
            onClick={() => setAttachmentPreview(null)}
            aria-label={t('modal.cancel')}
          >
            <X size={18} />
          </button>
          <img
            src={attachmentPreview.url}
            alt={attachmentPreview.name || 'Attachment'}
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingDeleteEntry)}
        title={t('confirm.deleteHistoryTitle')}
        message={
          pendingDeleteEntry
            ? t('confirm.deleteHistoryMessage', {
                delta: `${(Number(pendingDeleteEntry.delta) || 0) >= 0 ? '+' : '−'}${formatHistoryValue(
                  Math.abs(Number(pendingDeleteEntry.delta) || 0),
                  asset
                )}`,
                date: formatNumericDate(pendingDeleteEntry.date),
              })
            : ''
        }
        confirmLabel={t('confirm.deleteHistoryConfirm')}
        cancelLabel={t('confirm.cancel')}
        danger
        onConfirm={handleConfirmDeleteHistoryEntry}
        onCancel={() => setPendingDeleteEntry(null)}
      />
    </>
  );
}
