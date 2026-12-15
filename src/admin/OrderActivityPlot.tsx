import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatCount, formatMoney } from "@/lib/analytics-report";

export type ActivityMetric = "orders" | "value";
export type ActivityBucket = { from: string; to: string; orders: number; value: number };

const shortDate = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const compactNumber = new Intl.NumberFormat("ro-RO", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const formatShortDay = (day: string) => shortDate.format(new Date(`${day}T12:00:00Z`));
const formatBucket = ({ from, to }: ActivityBucket) =>
  from === to ? formatShortDay(from) : `${formatShortDay(from)} – ${formatShortDay(to)}`;

export function TrendPlot({
  buckets,
  metric,
  currency,
}: {
  buckets: ActivityBucket[];
  metric: ActivityMetric;
  currency: string;
}) {
  const gradient = useId();
  const reveal = useId();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const values = buckets.map((bucket) => bucket[metric]);
  const last = buckets.length - 1;
  const latest = values.reduce((latest, value, index) => (value > 0 ? index : latest), -1);
  const focused = picked ?? (latest < 0 ? last : latest);
  const active = hovered ?? focused;
  const top = Math.max(2, Math.ceil(Math.max(...values) / 2) * 2);
  const points = values.map((value, i) => ({
    x: (100 * (i + 0.5)) / buckets.length,
    y: 94 - (88 * value) / top,
  }));
  const path = points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const area = `${path} L${points[last].x},94 H${points[0].x} Z`;
  const display = (value: number) =>
    metric === "value"
      ? formatMoney(value, currency)
      : `${formatCount(value)} ${value === 1 ? "comandă" : "comenzi"}`;
  const pick = (index: number) => {
    setHovered(null);
    setPicked(Math.max(0, Math.min(last, index)));
  };
  const handlePointKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(last, target));
    pick(next);
    buttons.current[next]?.focus();
  };
  const stepStyle =
    "grid size-9 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/[.04] text-slate-200 enabled:hover:bg-white/10 disabled:opacity-40";

  return (
    <div className="mt-2.5">
      <div className="flex items-stretch gap-1.5" data-dashboard-order-chart>
        <div
          aria-hidden="true"
          className="flex shrink-0 flex-col justify-between pb-[5px] pt-[3px] text-right text-[11px] tabular-nums text-slate-400"
        >
          {[top, top / 2, 0].map((value) => (
            <span key={value}>{compactNumber.format(value)}</span>
          ))}
        </div>
        <div
          className="relative h-28 min-w-0 flex-1 overflow-hidden rounded-lg border border-white/10 bg-[#0b1525] sm:h-32"
          onPointerLeave={() => setHovered(null)}
        >
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <clipPath id={reveal}>
                <rect className="admin-order-trend-reveal" width="100" height="100" />
              </clipPath>
              <linearGradient id={gradient} x2="0" y2="100%">
                <stop offset="0" stopColor="#e9b86f" stopOpacity=".32" />
                <stop offset="1" stopColor="#e9b86f" stopOpacity=".02" />
              </linearGradient>
            </defs>
            {[6, 50, 94].map((y) => (
              <path
                key={y}
                d={`M0,${y} H100`}
                stroke="#334155"
                strokeWidth="1"
                strokeDasharray="3 5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <g clipPath={`url(#${reveal})`}>
              <path d={area} fill={`url(#${gradient})`} />
              <path
                d={path}
                fill="none"
                stroke="#f4ce98"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
            <path
              d={`M${points[active].x},6 V94`}
              stroke="#f4ce98"
              strokeOpacity=".65"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b1525] bg-[#f4ce98] ring-1 ring-amber-200/50"
            style={{ left: `${points[active].x}%`, top: `${points[active].y}%` }}
          />
          <div
            className="absolute inset-0 grid"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {buckets.map((bucket, index) => (
              <button
                key={bucket.from}
                ref={(element) => {
                  buttons.current[index] = element;
                }}
                type="button"
                aria-label={`${formatBucket(bucket)} · ${display(values[index])}`}
                aria-pressed={focused === index}
                tabIndex={focused === index ? 0 : -1}
                className="min-w-0 cursor-pointer bg-transparent focus-visible:outline-offset-[-2px]"
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setHovered(index);
                }}
                onKeyDown={(event) => handlePointKey(event, index)}
                onClick={() => pick(index)}
              />
            ))}
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-1 flex justify-between gap-2 pl-6 text-[11px] text-slate-400"
      >
        <time dateTime={buckets[0].from}>{formatShortDay(buckets[0].from)}</time>
        <time dateTime={buckets[last].to}>{formatShortDay(buckets[last].to)}</time>
      </div>
      <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 text-xs text-slate-300">
          {formatBucket(buckets[active])}
          <strong className="ml-1.5 whitespace-nowrap font-semibold tabular-nums text-amber-100">
            {display(values[active])}
          </strong>
        </p>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            className={stepStyle}
            disabled={focused === 0}
            onClick={() => pick(focused - 1)}
            aria-label="Intervalul anterior"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            className={stepStyle}
            disabled={focused === last}
            onClick={() => pick(focused + 1)}
            aria-label="Intervalul următor"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <p className="sr-only" role="status">
        {formatBucket(buckets[focused])} · {display(values[focused])}
      </p>
    </div>
  );
}
