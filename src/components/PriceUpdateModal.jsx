import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Minus,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { CategoryBadge } from './CategoryIcon';
import { formatGoldUnit } from '../lib/format';

function formatPriceValue(value, currency = 'VND', isFx = false) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  if (isFx) {
    return `${new Intl.NumberFormat('vi-VN', {
      maximumFractionDigits: 0,
    }).format(Math.round(num))} ₫`;
  }
  if (currency === 'VND') {
    return `${new Intl.NumberFormat('vi-VN', {
      maximumFractionDigits: 0,
    }).format(Math.round(num))} ₫`;
  }
  const abs = Math.abs(num);
  let maxDecimals = 2;
  let minDecimals = 2;
  if (abs >= 1000) {
    maxDecimals = 2;
    minDecimals = 0;
  } else if (abs >= 1) {
    maxDecimals = abs >= 100 ? 2 : 3;
    minDecimals = 2;
  } else if (abs >= 0.01) {
    maxDecimals = 4;
    minDecimals = 4;
  } else if (abs > 0) {
    maxDecimals = 6;
    minDecimals = 4;
  } else {
    maxDecimals = 2;
    minDecimals = 2;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

function formatPriceDelta(diff, currency = 'VND', isFx = false) {
  const num = Number(diff) || 0;
  const sign = num > 0 ? '+' : num < 0 ? '−' : '';
  return `${sign}${formatPriceValue(Math.abs(num), currency, isFx)}`;
}

function formatDeltaPct(pct) {
  if (typeof pct !== 'number' || !Number.isFinite(pct)) return '';
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  const abs = Math.abs(pct);
  const decimals = abs >= 10 ? 1 : 2;
  return `${sign}${abs.toFixed(decimals)}%`;
}

export function PriceUpdateModal({ open, report, t, onClose }) {
  const [filter, setFilter] = useState('all');

  const handleClose = () => {
    setFilter('all');
    onClose?.();
  };

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setFilter('all');
        onClose?.();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const items = useMemo(() => report?.items || [], [report]);

  const counts = useMemo(() => {
    let up = 0;
    let down = 0;
    let same = 0;
    let added = 0;
    for (const item of items) {
      if (item.isNew) added += 1;
      else if (item.direction === 'up') up += 1;
      else if (item.direction === 'down') down += 1;
      else same += 1;
    }
    return {
      all: items.length,
      up,
      down,
      same,
      added,
      changed: up + down + added,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const list = items.filter((item) => {
      if (filter === 'up') return !item.isNew && item.direction === 'up';
      if (filter === 'down') return !item.isNew && item.direction === 'down';
      if (filter === 'same') return !item.isNew && item.direction === 'same';
      return true;
    });

    const rank = (item) => {
      if (item.kind === 'fx' && item.direction !== 'same') return 0;
      if (item.isNew) return 1;
      if (item.direction === 'up' || item.direction === 'down') return 2;
      return 3;
    };

    return [...list].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (ra === 2) {
        return Math.abs(b.pct || 0) - Math.abs(a.pct || 0);
      }
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [items, filter]);

  if (!open || !report) return null;

  const updatedTime = report.updatedAt
    ? new Date(report.updatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="price-update-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="modal-sheet price-update-sheet">
        <div className="sheet-handle" />
        <div className="modal-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 id="price-update-title" className="modal-title">
              {t('priceUpdate.title')}
            </h2>
            <p className="price-update-subtitle">
              {t('priceUpdate.summary', {
                total: counts.all,
                changed: counts.changed,
              })}
              {updatedTime ? ` • ${updatedTime}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            aria-label={t('modal.closeAria')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="price-update-filters" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            className={`chip ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            {t('priceUpdate.filterAll', { count: counts.all })}
          </button>
          {counts.up > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'up'}
              className={`chip chip-up ${filter === 'up' ? 'active' : ''}`}
              onClick={() => setFilter('up')}
            >
              {t('priceUpdate.filterUp', { count: counts.up })}
            </button>
          )}
          {counts.down > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'down'}
              className={`chip chip-down ${filter === 'down' ? 'active' : ''}`}
              onClick={() => setFilter('down')}
            >
              {t('priceUpdate.filterDown', { count: counts.down })}
            </button>
          )}
          {counts.same > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'same'}
              className={`chip ${filter === 'same' ? 'active' : ''}`}
              onClick={() => setFilter('same')}
            >
              {t('priceUpdate.filterSame', { count: counts.same })}
            </button>
          )}
        </div>

        <div className="price-update-list">
          {filteredItems.map((item) => {
            const isFx = item.kind === 'fx';
            const isUp = !item.isNew && item.direction === 'up';
            const isDown = !item.isNew && item.direction === 'down';
            const isSame = !item.isNew && item.direction === 'same';

            const metaParts = [];
            if (item.symbol && item.symbol.toUpperCase() !== (item.name || '').toUpperCase()) {
              metaParts.push(item.symbol.toUpperCase());
            }
            if (item.institution) metaParts.push(item.institution);
            if (item.category === 'gold') {
              metaParts.push(t('priceUpdate.goldBuyTag'));
              if (item.unit) {
                metaParts.push(`/${formatGoldUnit(item.unit)}`);
              }
            }
            const metaText = metaParts.join(' • ');

            return (
              <div
                key={item.id}
                className={`price-update-row ${
                  isUp ? 'is-up' : isDown ? 'is-down' : isSame ? 'is-same' : ''
                }`}
              >
                {isFx ? (
                  <div className="price-update-fx-badge" aria-hidden="true">
                    <ArrowLeftRight size={17} />
                  </div>
                ) : (
                  <CategoryBadge category={item.category} size={36} iconSize={17} />
                )}

                <div className="price-update-main">
                  <div className="price-update-name-row">
                    <span className="price-update-name">{item.name}</span>
                    {metaText && (
                      <span className="price-update-meta">{metaText}</span>
                    )}
                  </div>

                  <div className="price-update-prices">
                    {item.isNew ? (
                      <>
                        <span className="price-update-new-tag">
                          {t('priceUpdate.newBadge')}
                        </span>
                        <span className="price-update-to">
                          {formatPriceValue(item.newPrice, item.currency, isFx)}
                        </span>
                      </>
                    ) : isSame ? (
                      <span className="price-update-to">
                        {formatPriceValue(item.newPrice, item.currency, isFx)}
                      </span>
                    ) : (
                      <>
                        <span className="price-update-from">
                          {formatPriceValue(item.oldPrice, item.currency, isFx)}
                        </span>
                        <ArrowRight size={12} className="price-update-arrow" />
                        <span className="price-update-to">
                          {formatPriceValue(item.newPrice, item.currency, isFx)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="price-update-delta-col">
                  {item.isNew ? (
                    <span className="price-update-badge neutral">
                      {t('priceUpdate.newBadge')}
                    </span>
                  ) : isUp ? (
                    <>
                      <span className="price-update-badge positive">
                        <TrendingUp size={12} />
                        {formatDeltaPct(item.pct)}
                      </span>
                      <span className="price-update-diff positive-text">
                        {formatPriceDelta(item.diff, item.currency, isFx)}
                      </span>
                    </>
                  ) : isDown ? (
                    <>
                      <span className="price-update-badge negative">
                        <TrendingDown size={12} />
                        {formatDeltaPct(item.pct)}
                      </span>
                      <span className="price-update-diff negative-text">
                        {formatPriceDelta(item.diff, item.currency, isFx)}
                      </span>
                    </>
                  ) : (
                    <span className="price-update-badge neutral">
                      <Minus size={12} />
                      {t('priceUpdate.unchanged')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="price-update-footer">
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            onClick={handleClose}
          >
            {t('priceUpdate.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
