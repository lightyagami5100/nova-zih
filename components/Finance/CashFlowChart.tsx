import { FC, useMemo, useState } from 'react';
import { Transaction } from '@/types/finance';

interface Props {
  transactions: Transaction[];
  baseIncome: number;
  currency: string;
}

interface ChartPoint {
  date: string;
  balance: number;
  delta: number;
}

export const CashFlowChart: FC<Props> = ({
  transactions,
  baseIncome,
  currency,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const points: ChartPoint[] = useMemo(() => {
    const sorted = [...transactions].sort((a, b) =>
      (a.date || '').localeCompare(b.date || ''),
    );
    if (sorted.length === 0) {
      return [
        { date: 'Start', balance: baseIncome, delta: 0 },
        { date: 'Today', balance: baseIncome, delta: 0 },
      ];
    }

    const byDate = new Map<string, number>();
    for (const tx of sorted) {
      const signed = tx.type === 'income' ? tx.amount : -tx.amount;
      byDate.set(tx.date, (byDate.get(tx.date) || 0) + signed);
    }

    let running = baseIncome;
    const out: ChartPoint[] = [];
    for (const [date, delta] of Array.from(byDate.entries())) {
      running += delta;
      out.push({ date, balance: running, delta });
    }

    if (out.length === 1) {
      out.unshift({
        date: 'Base',
        balance: baseIncome,
        delta: 0,
      });
    }

    return out;
  }, [transactions, baseIncome]);

  const width = 540;
  const height = 220;
  const padX = 18;
  const padY = 24;

  const { coords, pathD, areaD, minVal, maxVal } = useMemo(() => {
    const vals = points.map((p) => p.balance);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || Math.max(Math.abs(max) * 0.2, 100);
    const paddedMin = min - span * 0.12;
    const paddedMax = max + span * 0.12;
    const paddedSpan = paddedMax - paddedMin || 1;

    const pts = points.map((p, idx) => {
      const x =
        padX + (idx / Math.max(points.length - 1, 1)) * (width - padX * 2);
      const y =
        height -
        padY -
        ((p.balance - paddedMin) / paddedSpan) * (height - padY * 2);
      return { x, y, ...p };
    });

    let line = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      line += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const area = `${line} L ${pts[pts.length - 1].x} ${height - padY} L ${pts[0].x} ${
      height - padY
    } Z`;

    return {
      coords: pts,
      pathD: line,
      areaD: area,
      minVal: min,
      maxVal: max,
    };
  }, [points]);

  const activePoint =
    hoverIdx !== null && coords[hoverIdx]
      ? coords[hoverIdx]
      : coords[coords.length - 1];

  const firstBal = points[0]?.balance ?? 0;
  const lastBal = points[points.length - 1]?.balance ?? 0;
  const growthPct =
    firstBal !== 0 ? ((lastBal - firstBal) / Math.abs(firstBal)) * 100 : 0;

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <div className="text-[12.5px] font-bold uppercase tracking-wider text-[#5F5A54] dark:text-[#A69E94]">
            Cash Flow Trajectory
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-3xl font-extrabold tracking-tight tabular-nums">
              {currency}
              {activePoint.balance.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold tabular-nums ${
                growthPct >= 0
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
              }`}
            >
              {growthPct >= 0 ? '+' : ''}
              {growthPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="studio-card-subtle rounded-full px-3.5 py-1 text-[12px] font-semibold tabular-nums">
          {activePoint.date}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[210px] overflow-visible select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="novaStudioAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F48444" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#F48444" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="novaStudioLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6D28D9" />
              <stop offset="50%" stopColor="#F48444" />
              <stop offset="100%" stopColor="#E8F042" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padY + ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-black/[0.08] dark:text-white/[0.08]"
                strokeDasharray="4 4"
              />
            );
          })}

          <path d={areaD} fill="url(#novaStudioAreaGrad)" />
          <path
            d={pathD}
            fill="none"
            stroke="url(#novaStudioLineGrad)"
            strokeWidth="3.25"
            strokeLinecap="round"
          />

          <line
            x1={activePoint.x}
            x2={activePoint.x}
            y1={padY}
            y2={height - padY}
            stroke="currentColor"
            className="text-[#5F5A54]/35 dark:text-white/25"
            strokeDasharray="3 3"
          />
          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r="6"
            className="fill-[#FCFBF8] dark:fill-[#181614]"
            stroke="#F48444"
            strokeWidth="3.5"
          />

          {coords.map((pt, idx) => (
            <rect
              key={idx}
              x={pt.x - (width / Math.max(coords.length, 2)) / 2}
              y={0}
              width={width / Math.max(coords.length, 2)}
              height={height}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoverIdx(idx)}
            />
          ))}
        </svg>

        <div className="mt-2 flex items-center justify-between text-[12px] font-semibold text-[#5F5A54] dark:text-[#A69E94] tabular-nums px-1">
          <span>
            Low {currency}
            {minVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          <span>
            Peak {currency}
            {maxVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
        </div>
      </div>
    </div>
  );
};
