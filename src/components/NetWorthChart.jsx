import { useState } from 'react';
import { formatCompact, formatShortDate } from '../lib/format';

export function NetWorthChart({
  points,
  currency,
  privacyMode,
  lang = 'en',
  emptyText = 'Save a snapshot or record asset history to track your net worth trend.',
  todayLabel = 'Today',
  estimatedLabel = 'Estimated',
  historyNote = '',
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!points || points.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '24px 12px' }}>
        <p>{emptyText}</p>
      </div>
    );
  }

  const width = 560;
  const height = 180;
  const padLeft = 8;
  const padRight = 8;
  const padTop = 18;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal || Math.max(maxVal * 0.1, 1);
  const lo = minVal - span * 0.12;
  const hi = maxVal + span * 0.12;

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? padLeft + innerW / 2
        : padLeft + (i / (points.length - 1)) * innerW;
    const y = padTop + (1 - (p.value - lo) / (hi - lo)) * innerH;
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${(
          padTop + innerH
        ).toFixed(2)} L ${coords[0].x.toFixed(2)} ${(padTop + innerH).toFixed(
          2
        )} Z`
      : '';

  const active =
    hoverIdx !== null && coords[hoverIdx]
      ? coords[hoverIdx]
      : coords[coords.length - 1];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <span className="tabular" style={{ fontSize: 16, fontWeight: 700 }}>
          {formatCompact(active.value, currency, { masked: privacyMode })}
        </span>
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          {active.isEstimated && <span>{estimatedLabel}</span>}
          <span>{active.label || formatShortDate(active.date, lang)}</span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 180, display: 'block' }}
        role="img"
        aria-label="Net worth trend line chart"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="rbAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Subtle grid lines */}
        {[0, 0.5, 1].map((t) => {
          const y = padTop + t * innerH;
          return (
            <line
              key={t}
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeDasharray="4 4"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#rbAreaGrad)" />}

        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, i) => {
          const isCurrent =
            hoverIdx === i || (hoverIdx === null && i === coords.length - 1);
          return (
            <g key={c.id || i}>
              <circle
                cx={c.x}
                cy={c.y}
                r={isCurrent ? 5.5 : 3}
                fill={isCurrent ? 'var(--accent)' : 'var(--bg-elevated)'}
                stroke="var(--accent)"
                strokeWidth="2"
              />
              {/* Larger invisible hit area for touch/hover */}
              <circle
                cx={c.x}
                cy={c.y}
                r="18"
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverIdx(i)}
                onClick={() => setHoverIdx(i)}
              />
            </g>
          );
        })}

        {/* First & Last date labels */}
        <text
          x={padLeft}
          y={height - 6}
          fontSize="11"
          fill="var(--text-muted)"
          textAnchor="start"
        >
          {formatShortDate(coords[0].date, lang)}
        </text>
        {coords.length > 1 && (
          <text
            x={width - padRight}
            y={height - 6}
            fontSize="11"
            fill="var(--text-muted)"
            textAnchor="end"
          >
            {coords[coords.length - 1].isCurrent
              ? todayLabel
              : formatShortDate(coords[coords.length - 1].date, lang)}
          </text>
        )}
      </svg>
      {historyNote && points.some((point) => point.source === 'asset-history') && (
        <p
          style={{
            margin: '6px 0 0',
            fontSize: 11,
            color: 'var(--text-muted)',
          }}
        >
          {historyNote}
        </p>
      )}
    </div>
  );
}
