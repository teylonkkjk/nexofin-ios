import { formatCompactBRL } from '../core/money';

export function HealthGauge({
  score,
  label,
  color,
}: {
  score: number;
  label: string;
  color: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 46;
  const cx = 60;
  const cy = 60;
  const circumference = Math.PI * r; // semicircular 180 deg
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <svg
      viewBox="0 0 120 76"
      style={{ width: 126, height: 80, flexShrink: 0 }}
      aria-label={`Saúde financeira: ${clamped} de 100`}
    >
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
      />
      <text
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize="22"
        fontWeight="800"
      >
        {clamped}
      </text>
      <text
        x={cx}
        y={cy + 8}
        textAnchor="middle"
        fill={color}
        fontSize="10"
        fontWeight="700"
      >
        {label}
      </text>
    </svg>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  slices,
  centerTop,
  centerBottom,
}: {
  slices: DonutSlice[];
  centerTop: string;
  centerBottom: string;
}) {
  const total = slices.reduce((s, item) => s + Math.max(0, item.value), 0);
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg viewBox="0 0 130 130" style={{ width: 124, height: 124, flexShrink: 0 }}>
      <circle
        cx="65"
        cy="65"
        r={r}
        fill="none"
        stroke="var(--border-subtle)"
        strokeWidth="15"
      />
      {total > 0 &&
        slices.map((s) => {
          const val = Math.max(0, s.value);
          if (val === 0) return null;
          const frac = val / total;
          const len = frac * c;
          const seg = (
            <circle
              key={s.label}
              cx="65"
              cy="65"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="15"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 65 65)"
            />
          );
          offset += len;
          return seg;
        })}
      <text
        x="65"
        y="61"
        textAnchor="middle"
        fill="var(--text-secondary)"
        fontSize="9.5"
        fontWeight="600"
      >
        {centerTop}
      </text>
      <text
        x="65"
        y="76"
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize="12"
        fontWeight="800"
      >
        {centerBottom}
      </text>
    </svg>
  );
}

export interface BarMonthPoint {
  label: string;
  incomeCents: number;
  expenseCents: number;
}

export function CashflowBarChart({
  data,
  masked = false,
}: {
  data: BarMonthPoint[];
  masked?: boolean;
}) {
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.incomeCents, d.expenseCents)),
  );
  const w = 320;
  const h = 140;
  const padBottom = 24;
  const plotH = h - padBottom - 14;
  const groupW = w / Math.max(1, data.length);

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 145 }}>
        <line
          x1="0"
          y1={h - padBottom}
          x2={w}
          y2={h - padBottom}
          stroke="var(--border-subtle)"
          strokeWidth="1"
        />
        {data.map((d, idx) => {
          const xCenter = groupW * idx + groupW / 2;
          const incH = Math.max(3, (d.incomeCents / maxVal) * plotH);
          const expH = Math.max(3, (d.expenseCents / maxVal) * plotH);
          return (
            <g key={d.label}>
              <rect
                x={xCenter - 11}
                y={h - padBottom - incH}
                width="9"
                height={incH}
                rx="3"
                fill="#10B981"
              />
              <rect
                x={xCenter + 2}
                y={h - padBottom - expH}
                width="9"
                height={expH}
                rx="3"
                fill="#EF4444"
                opacity="0.88"
              />
              <text
                x={xCenter}
                y={h - 7}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="10"
                fontWeight="600"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11,
          color: 'var(--text-secondary)',
          marginTop: 2,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 2,
              background: '#10B981',
              display: 'inline-block',
            }}
          />
          Receitas (máx. {formatCompactBRL(maxVal, masked)})
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 2,
              background: '#EF4444',
              display: 'inline-block',
            }}
          />
          Despesas
        </span>
      </div>
    </div>
  );
}

export interface LinePoint {
  label: string;
  primary: number;
  secondary?: number;
}

export function AreaLineChart({
  points,
  primaryColor = '#10B981',
  secondaryColor = '#3B82F6',
}: {
  points: LinePoint[];
  primaryColor?: string;
  secondaryColor?: string;
}) {
  if (points.length < 2) return null;
  const w = 320;
  const h = 138;
  const padX = 10;
  const padTop = 12;
  const padBottom = 22;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBottom;

  const allVals = points.flatMap((p) =>
    p.secondary !== undefined ? [p.primary, p.secondary] : [p.primary],
  );
  const minVal = Math.min(0, ...allVals);
  const maxVal = Math.max(1, ...allVals);
  const span = Math.max(1, maxVal - minVal);

  const mapX = (i: number) =>
    padX + (i / (points.length - 1)) * plotW;
  const mapY = (v: number) =>
    padTop + plotH - ((v - minVal) / span) * plotH;

  const primaryPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(i).toFixed(1)} ${mapY(p.primary).toFixed(1)}`)
    .join(' ');
  const areaPath = `${primaryPath} L ${mapX(points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${mapX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const hasSecondary = points.some((p) => p.secondary !== undefined);
  const secondaryPath = hasSecondary
    ? points
        .map(
          (p, i) =>
            `${i === 0 ? 'M' : 'L'} ${mapX(i).toFixed(1)} ${mapY(p.secondary ?? p.primary).toFixed(1)}`,
        )
        .join(' ')
    : '';

  const zeroY = mapY(0);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 145 }}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0.34" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {minVal < 0 && (
        <line
          x1={padX}
          y1={zeroY}
          x2={w - padX}
          y2={zeroY}
          stroke="var(--danger)"
          strokeDasharray="4 4"
          strokeWidth="1"
          opacity="0.6"
        />
      )}
      <path d={areaPath} fill="url(#areaGrad)" />
      {hasSecondary && (
        <path
          d={secondaryPath}
          fill="none"
          stroke={secondaryColor}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      )}
      <path
        d={primaryPath}
        fill="none"
        stroke={primaryColor}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <text
        x={padX}
        y={h - 5}
        fill="var(--text-secondary)"
        fontSize="10"
        fontWeight="600"
      >
        {points[0].label}
      </text>
      <text
        x={w / 2}
        y={h - 5}
        textAnchor="middle"
        fill="var(--text-secondary)"
        fontSize="10"
        fontWeight="600"
      >
        {points[Math.floor(points.length / 2)].label}
      </text>
      <text
        x={w - padX}
        y={h - 5}
        textAnchor="end"
        fill="var(--text-secondary)"
        fontSize="10"
        fontWeight="600"
      >
        {points[points.length - 1].label}
      </text>
    </svg>
  );
}
