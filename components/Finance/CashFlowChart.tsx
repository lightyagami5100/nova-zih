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

  const width = 520;
  const height = 190;
  const padX = 18;
  const padY = 22;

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

    // Smooth cubic bezier curve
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
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Cash Flow Growth
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {currency}
              {activePoint.balance.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                growthPct >= 0
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
              }`}
            >
              {growthPct >= 0 ? '+' : ''}
              {growthPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-zinc-300 tabular-nums">
          {activePoint.date}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[175px] overflow-visible select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="novaAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D4A276" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#D4A276" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="novaLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9AA3B2" />
              <stop offset="50%" stopColor="#D4A276" />
              <stop offset="100%" stopColor="#7FA98B" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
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
                className="text-black/[0.06] dark:text-white/[0.07]"
                strokeDasharray="4 4"
              />
            );
          })}

          <path d={areaD} fill="url(#novaAreaGrad)" />
          <path
            d={pathD}
            fill="none"
            stroke="url(#novaLineGrad)"
            strokeWidth="2.75"
            strokeLinecap="round"
          />

          {/* Active crosshair */}
          <line
            x1={activePoint.x}
            x2={activePoint.x}
            y1={padY}
            y2={height - padY}
            stroke="currentColor"
            className="text-slate-400/40 dark:text-white/25"
            strokeDasharray="3 3"
          />
          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r="5.5"
            className="fill-white dark:fill-[#181A20]"
            stroke="#D4A276"
            strokeWidth="3"
          />

          {/* Invisible hover columns */}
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

        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums px-1">
          <span>
            Low {currency}
            {minVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          <span>
            High {currency}
            {maxVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
        </div>
      </div>
    </div>
  );
};

