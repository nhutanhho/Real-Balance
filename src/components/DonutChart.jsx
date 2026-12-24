import { formatCompact } from '../lib/format';

export function DonutChart({
  segments,
  total,
  currency,
  privacyMode,
  activeId,
  onSelect,
  totalLabel = 'Total',
}) {
  const size = 176;
  const stroke = 20;
  const activeStroke = stroke + 4;
  const padding = 2;
  const radius = (size - activeStroke - padding * 2) / 2;
  const circumference = 2 * Math.PI * radius;

  const nonZero = segments.filter((s) => s.value > 0);
  const gap = nonZero.length > 1 ? 3.5 : 0;

  let cumulative = 0;
  const arcs = nonZero.map((seg) => {
    const fraction = total > 0 ? seg.value / total : 0;
    const rawLen = fraction * circumference;
    const dashLen = Math.max(0, rawLen - gap);
    const offset = -cumulative;
    cumulative += rawLen;
    return {
      ...seg,
      fraction,
      dashLen,
      offset,
    };
  });

  const activeSeg = activeId ? segments.find((s) => s.id === activeId) : null;

  return (
    <div className="donut-wrap">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Asset allocation chart"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={stroke}
        />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {arcs.map((arc) => {
            const isActive = !activeId || activeId === arc.id;
            return (
              <circle
                key={arc.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={activeId === arc.id ? activeStroke : stroke}
                strokeDasharray={`${arc.dashLen} ${circumference}`}
                strokeDashoffset={arc.offset}
                strokeLinecap="butt"
                opacity={isActive ? 1 : 0.35}
                style={{
                  transition: 'stroke-width 0.18s ease, opacity 0.18s ease',
                  cursor: 'pointer',
                }}
                onMouseEnter={() => onSelect?.(arc.id)}
                onMouseLeave={() => onSelect?.(null)}
                onClick={() => onSelect?.(activeId === arc.id ? null : arc.id)}
              />
            );
          })}
        </g>
      </svg>

      <div className="donut-center">
        {activeSeg ? (
          <>
            <span className="donut-center-label">{activeSeg.label}</span>
            <span className="donut-center-value tabular">
              {total > 0 ? `${((activeSeg.value / total) * 100).toFixed(1)}%` : '0%'}
            </span>
          </>
        ) : (
          <>
            <span className="donut-center-label">{totalLabel}</span>
            <span className="donut-center-value tabular">
              {formatCompact(total, currency, { masked: privacyMode })}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
