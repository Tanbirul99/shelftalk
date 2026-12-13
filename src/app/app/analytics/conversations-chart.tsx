"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { niceMax } from "@/core/analytics";
import { formatDay } from "@/core/time/dhaka";

type Point = { day: string; count: number };

/**
 * Conversations per day. The line is an SVG stretched to the box; text, dots and the tooltip are
 * HTML on top, so they keep their size on every screen.
 */
export function ConversationsChart({ points }: { points: Point[] }) {
  const [active, setActive] = useState<number | null>(null);
  const last = points.length - 1;
  const { max, step } = niceMax(Math.max(...points.map((p) => p.count)));
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);

  const x = (i: number) => (i / last) * 100;
  const y = (count: number) => 100 - (count / max) * 100;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.count)}`).join(" ");

  const labelEvery = Math.ceil(points.length / 4.5);
  const total = points.reduce((sum, p) => sum + p.count, 0);
  const shown = active === null ? null : points[active];

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    setActive(Math.min(last, Math.max(0, Math.round(ratio * last))));
  }

  function onKeyDown(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((i) => Math.min(last, Math.max(0, (i ?? last) + move)));
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="relative h-52 w-6 text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${y(t)}%` }}
              aria-hidden
            >
              {t}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={`Line chart: ${total} conversations from ${formatDay(points[0]!.day)} to ${formatDay(points[last]!.day)}. Use the left and right arrow keys to read each day.`}
          tabIndex={0}
          className="relative h-52 touch-pan-y rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((i) => i ?? last)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${y(t)}%` }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            <path d={`${line} L100 100 L0 100 Z`} className="fill-primary/10" />
            <path
              d={line}
              fill="none"
              className="stroke-primary"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {shown && active !== null && (
            <>
              <span
                className="absolute inset-y-0 w-px bg-muted-foreground/50"
                style={{ left: `${x(active)}%` }}
              />
              <span
                className="absolute size-2.5 -translate-1/2 rounded-full bg-primary ring-2 ring-card"
                style={{ left: `${x(active)}%`, top: `${y(shown.count)}%` }}
              />
              <span
                className="pointer-events-none absolute -top-2 z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-md"
                style={{
                  left: `${x(active)}%`,
                  transform: `translateX(${active > last / 2 ? "calc(-100% - 10px)" : "10px"})`,
                }}
              >
                <span className="block text-sm font-semibold tabular-nums">{shown.count}</span>
                <span className="text-muted-foreground">{formatDay(shown.day)}</span>
              </span>
            </>
          )}
          <span className="sr-only" role="status">
            {shown && `${formatDay(shown.day)}: ${shown.count}`}
          </span>
        </div>
        <span />
        <div className="relative mt-2 h-4 text-xs text-muted-foreground" aria-hidden>
          {points.map(
            (p, i) =>
              (last - i) % labelEvery === 0 && (
                <span
                  key={p.day}
                  className="absolute whitespace-nowrap"
                  style={{
                    left: `${x(i)}%`,
                    transform: `translateX(-${x(i) > 95 ? 100 : x(i) < 5 ? 0 : 50}%)`,
                  }}
                >
                  {formatDay(p.day)}
                </span>
              ),
          )}
        </div>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
          Show as a table
        </summary>
        <div className="relative mt-2 max-h-56 overflow-y-auto rounded-lg border">
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-1.5 font-medium">Day</th>
                <th className="px-3 py-1.5 text-right font-medium">Conversations</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {points.toReversed().map((p) => (
                <tr key={p.day}>
                  <td className="px-3 py-1.5">{formatDay(p.day)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{p.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
