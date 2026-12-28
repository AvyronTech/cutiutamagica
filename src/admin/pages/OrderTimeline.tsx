import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatCount, formatMoney, formatDay } from "@/lib/analytics-report";
import type { OrderSeries, Indicator } from "@/admin/order-insights";

import { shortOrderDay as short } from "@/admin/order-insights";
const axisNumber = new Intl.NumberFormat("ro-RO", {
  notation: "compact",
  maximumFractionDigits: 1,
});
function scale(peak: number) {
  const raw = Math.max(peak, 1) / 4;
  const order = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(
    1,
    ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * order >= raw) ?? 10) * order,
  );
  const gap = Math.ceil(step);
  const count = Math.max(2, Math.ceil(peak / gap));
  return { max: count * gap, ticks: Array.from({ length: count + 1 }, (_, i) => i * gap) };
}
type Props = {
  current: OrderSeries;
  previous: OrderSeries;
  metric: Indicator;
  label: string;
  color: string;
  currency: string;
  cumulative: boolean;
  compare: boolean;
};
export default function OrderTimeline({
  current,
  previous,
  metric,
  label,
  color,
  currency,
  cumulative,
  compare,
}: Props) {
  const key = cumulative ? "total" : "counts";
  const points = current.points.map((point, i) => ({
    day: point.day,
    value: point[key][metric],
    secondary: previous.points[i][key][metric],
    comparisonLabel: formatDay(previous.points[i].day),
    details: [
      ["Comenzi Valide", point[key].orders],
      ["Valoare netă", formatMoney(point[key].value, currency)],
      ["Livrate", point[key].delivered],
      ["Anulate", point[key].cancelled],
      ["Returnate", point[key].returned],
    ] as const,
  }));
  return (
    <InteractiveTimeline
      {...{ points, label, color, currency, cumulative, compare }}
      money={metric === "value"}
    />
  );
}

type TimelinePoint = {
  day: string;
  value: number;
  secondary: number;
  comparisonLabel: string;
  subtitle?: string;
  details: readonly (readonly [string, string | number])[];
};
export function InteractiveTimeline({
  points,
  money,
  label,
  color,
  currency,
  cumulative,
  compare,
  interactive = false,
}: Omit<Props, "current" | "previous" | "metric"> & {
  points: TimelinePoint[];
  money: boolean;
  interactive?: boolean;
}) {
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const uid = useId().replace(/:/g, "");
  useEffect(() => {
    if (!box.current) return;
    // Keep the last usable layout during transient collapses of the admin workspace.
    const observer = new ResizeObserver(([entry]) => {
      const measured = Math.floor(entry.contentRect.width);
      if (measured >= 120) setWidth(measured);
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const values = points.map((p) => p.value);
  const past = points.map((p) => p.secondary);
  const len = values.length;
  const peak = Math.max(...values);
  const preferred = cumulative || !peak ? len - 1 : values.lastIndexOf(peak);
  const [cursor, setCursor] = useState<number | null>(null);
  const idx = Math.min(cursor ?? preferred, len - 1);
  const point = points[idx];
  const { max, ticks } = scale(Math.max(peak, compare ? Math.max(...past) : 0));
  const left = money ? 51 : 25,
    right = 18,
    top = 24,
    bottom = 206;
  const span = Math.max(1, width - left - right),
    unit = span / len;
  const x = (i: number) => left + (i + 0.5) * unit;
  const y = (v: number) => bottom - ((bottom - top) * v) / max;
  const barWidth = Math.min(48, unit * (compare ? 0.38 : 0.62));
  const labels = Math.min(len, Math.max(2, Math.floor(span / 83)));
  const tickIndices = Array.from({ length: labels }, (_, i) =>
    labels === 1 ? 0 : Math.round((i * (len - 1)) / (labels - 1)),
  );
  const fmt = (n: number) => (money ? formatMoney(n, currency) : formatCount(n));
  const path = (a: number[]) =>
    len === 1
      ? "M" + left + " " + y(a[0]) + " H" + (width - right)
      : a.map((v, i) => (i === 0 ? "M" + x(0) + " " + y(v) : "H" + x(i) + " V" + y(v))).join(" ");
  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const offset = e.clientX - e.currentTarget.getBoundingClientRect().left - left;
    setCursor(Math.max(0, Math.min(len - 1, Math.floor(offset / unit))));
  };
  const move = (by: number) => setCursor(Math.min(len - 1, Math.max(0, idx + by)));
  const arrow =
    "grid size-10 sm:size-8 place-items-center rounded-lg border border-slate-600/70 text-slate-200 hover:bg-white/10 disabled:opacity-30";
  return (
    <div className="grid min-w-0 items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_238px]">
      <div className="min-w-0">
        <div
          ref={box}
          className="relative h-[240px] cursor-crosshair touch-pan-y rounded-lg focus-visible:outline-2 focus-visible:outline-violet-300"
          tabIndex={0}
          role="slider"
          aria-label={"Ziua din grafic · " + label}
          aria-valuemin={1}
          aria-valuemax={len}
          aria-valuenow={idx + 1}
          aria-valuetext={formatDay(point.day) + " · " + fmt(values[idx])}
          onPointerMove={(e) => {
            if (!pinned && (e.pointerType === "mouse" || e.buttons)) handleMove(e);
            if (interactive && e.pointerType === "mouse") setHover(true);
          }}
          onPointerDown={(e) => {
            handleMove(e);
            if (interactive) setPinned(e.pointerType === "touch" || !pinned);
          }}
          onPointerLeave={() => setHover(false)}
          onBlur={() => setPinned(false)}
          onKeyDown={(e) => {
            if (interactive && e.key === "Escape") {
              setPinned(false);
              setHover(false);
            }
            if (interactive && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              setPinned(!pinned);
            }
            if (
              ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)
            ) {
              e.preventDefault();
              move(
                e.key === "Home"
                  ? -len
                  : e.key === "End"
                    ? len
                    : e.key === "ArrowLeft" || e.key === "ArrowDown"
                      ? -1
                      : 1,
              );
            }
          }}
        >
          {interactive && width > 0 && (hover || pinned) && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 z-10 rounded-xl border border-white/15 bg-[#091222]/95 p-3 text-xs text-slate-300 shadow-lg"
              style={{
                width: Math.min(218, width - 12),
                ...(x(idx) > width / 2 ? { left: 6 } : { right: 6 }),
              }}
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 font-semibold text-white">
                {short(point.day)} · {cumulative ? "Cumulat" : "Zilnic"}
                {pinned && <span className="text-[10px] text-cyan-200">Fixat</span>}
              </div>
              {point.details.map(([title, value]) => (
                <div
                  key={title}
                  className="flex flex-wrap justify-between gap-1 py-0.5 tabular-nums"
                  style={title === label ? { color, fontWeight: 600 } : undefined}
                >
                  <span>{title}</span>
                  <span>{value}</span>
                </div>
              ))}
            </div>
          )}
          {width > 0 && (
            <svg
              aria-hidden="true"
              width="100%"
              height="240"
              className="block overflow-visible tabular-nums"
            >
              <defs>
                <linearGradient id={uid + "-bars"} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor={color} />
                  <stop offset="1" stopColor={color} stopOpacity=".45" />
                </linearGradient>
                <linearGradient id={uid + "-area"} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor={color} stopOpacity=".32" />
                  <stop offset="1" stopColor={color} stopOpacity=".02" />
                </linearGradient>
              </defs>
              {ticks.map((n) => (
                <g key={n}>
                  <text x={left - 9} y={y(n) + 4} fontSize={11} fill="#a3b2ca" textAnchor="end">
                    {axisNumber.format(n)}
                  </text>
                  <line
                    x1={left}
                    x2={width - right}
                    y1={y(n)}
                    y2={y(n)}
                    stroke="#9eb2d4"
                    strokeOpacity={n ? 0.18 : 0.36}
                    strokeDasharray={n ? "3 5" : undefined}
                  />
                </g>
              ))}
              {tickIndices.map((i) => (
                <text
                  key={i}
                  x={Math.max(left + 6, Math.min(width - 25, x(i)))}
                  y="230"
                  textAnchor="middle"
                  fill="#b3c1d6"
                  fontSize="11"
                >
                  {short(points[i].day)}
                </text>
              ))}
              <rect
                x={x(idx) - Math.max(3, unit / 2)}
                y={5}
                width={Math.max(6, unit)}
                height={bottom - 5}
                rx={Math.min(7, unit / 3)}
                fill={color}
                opacity=".09"
              />
              {cumulative ? (
                <g>
                  {compare && (
                    <path
                      d={path(past)}
                      stroke="#97a6be"
                      strokeWidth="2"
                      fill="none"
                      strokeDasharray="5 4"
                    />
                  )}
                  <path
                    d={path(values) + " V" + bottom + " H" + (len === 1 ? left : x(0)) + " Z"}
                    fill={"url(#" + uid + "-area)"}
                  />
                  <path
                    d={path(values)}
                    stroke={color}
                    strokeLinejoin="round"
                    fill="none"
                    strokeWidth="2.8"
                  />
                  {values.map((n, i) =>
                    n !== values[i - 1] && n > 0 && unit > 7 ? (
                      <circle key={i} cx={x(i)} cy={y(n)} r="3" fill={color} />
                    ) : null,
                  )}
                  <line
                    x1={x(idx)}
                    x2={x(idx)}
                    y1={top}
                    y2={bottom}
                    stroke={color}
                    strokeDasharray="3 4"
                  />
                  <circle
                    cx={x(idx)}
                    cy={y(values[idx])}
                    r={5}
                    stroke="#111b2b"
                    strokeWidth={2}
                    fill={color}
                  />
                </g>
              ) : (
                values.map((n, i) => {
                  const mid = x(i) + (compare ? Math.min(28, unit * 0.21) : 0);
                  return (
                    <g key={i}>
                      {compare && past[i] > 0 && (
                        <rect
                          x={x(i) - Math.min(28, unit * 0.21) - barWidth / 2}
                          y={y(past[i])}
                          width={barWidth}
                          height={bottom - y(past[i])}
                          rx={Math.min(4, barWidth / 4)}
                          fill="#8091ac"
                          opacity=".74"
                        />
                      )}
                      {n > 0 && (
                        <rect
                          x={mid - barWidth / 2}
                          y={y(n)}
                          width={barWidth}
                          height={bottom - y(n)}
                          rx={Math.min(5, barWidth / 4)}
                          fill={i === idx ? color : "url(#" + uid + "-bars)"}
                        />
                      )}
                      {n > 0 && unit > (money ? 43 : 19) && (
                        <text
                          x={mid}
                          y={y(n) - 7}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill={i === idx ? "white" : color}
                        >
                          {axisNumber.format(n)}
                        </text>
                      )}
                      {!n && unit >= 8 && <circle cx={mid} cy={bottom} r="1.7" fill="#65758d" />}
                    </g>
                  );
                })
              )}
              {!peak && (!compare || !past.some(Boolean)) && (
                <text x={width / 2} y="108" textAnchor="middle" fontSize="12" fill="#cbd5e1">
                  Nicio valoare în interval
                </text>
              )}
            </svg>
          )}
        </div>
      </div>
      <aside className="min-w-0 rounded-xl border border-white/10 bg-[#0b1424]/75 p-3.5 text-xs text-slate-300">
        <div className="flex items-center justify-between gap-1">
          <p className="font-semibold text-white">{formatDay(point.day)}</p>
          <div className="flex gap-1">
            <button
              className={arrow}
              type="button"
              aria-label="Ziua anterioară"
              disabled={!idx}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={arrow}
              aria-label="Ziua următoare"
              disabled={idx === len - 1}
              onClick={() => move(1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true" className="mt-2">
          <p className="text-[11px]">
            {cumulative ? "Cumulat" : "În această zi"} · {label}
          </p>
          <strong
            className="block my-1 break-words text-xl tracking-tight tabular-nums"
            style={{ color }}
          >
            {fmt(values[idx])}
          </strong>
          {(point.subtitle || compare) && (
            <p className="text-[11px] text-slate-400">
              {point.subtitle ?? point.comparisonLabel + " · " + fmt(past[idx])}
            </p>
          )}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
          {point.details
            .filter(([k]) => k !== label)
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] text-slate-400">{k}</dt>
                <dd className="mt-0.5 break-words font-semibold tabular-nums text-slate-100">
                  {v}
                </dd>
              </div>
            ))}
        </dl>
      </aside>
    </div>
  );
}
