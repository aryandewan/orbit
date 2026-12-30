"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { dayMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { bars, niceTop, type Bar } from "../chart";

const when = (bar: Bar) => (bar.from === bar.to ? dayMonth(bar.from) : `${dayMonth(bar.from)} to ${dayMonth(bar.to)}`);
const count = (value: number) => value.toLocaleString("en-GB");

/** One number over time. The latest bar is orange, like every newest thing in Orbit. */
export function BarChart({ name, daily }: { name: string; daily: readonly { day: string; value: number }[] }) {
  const [asTable, setAsTable] = useState(false);
  const [near, setNear] = useState<number | null>(null);
  const list = bars(daily);
  const top = niceTop(Math.max(...list.map((bar) => bar.value)));
  const byWeek = list.length !== daily.length;
  const shown = near === null ? null : list[near];
  const axis = [list[0], list[Math.floor((list.length - 1) / 2)], list[list.length - 1]];

  return (
    <>
      {asTable ? (
        <div
          tabIndex={0}
          role="region"
          aria-label={`${name} by ${byWeek ? "week" : "day"}`}
          className="mt-[22px] max-h-[340px] overflow-auto focus-visible:outline-2 focus-visible:outline-ring"
        >
          <table className="w-full">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b border-[#eaeaea] text-left text-small text-muted-foreground">
                <th scope="col" className="py-2.5 font-normal">
                  {byWeek ? "Week" : "Day"}
                </th>
                <th scope="col" className="py-2.5 text-right font-normal">
                  {name}
                </th>
              </tr>
            </thead>
            <tbody>
              {[...list].reverse().map((bar) => (
                <tr key={bar.from} className="border-b border-[#eaeaea] last:border-0">
                  <th scope="row" className="py-2.5 text-left font-normal">
                    {when(bar)}
                  </th>
                  <td className="py-2.5 text-right tabular-nums">{count(bar.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-[26px] grid grid-cols-[34px_minmax(0,1fr)] nav:grid-cols-[44px_minmax(0,1fr)]">
          <div aria-hidden className="flex h-[210px] -translate-y-2.5 flex-col justify-between text-sm text-muted-foreground tabular-nums nav:h-[290px]">
            <span>{count(top)}</span>
            <span>{count(top / 2)}</span>
            <span>0</span>
          </div>
          <div
            role="img"
            aria-label={`${name}, ${when(list[0])} to ${when(list[list.length - 1])}. The table has every number.`}
            className="relative flex h-[210px] items-stretch border-b border-[#bdbdbd] bg-[linear-gradient(#e6e6e6,#e6e6e6),linear-gradient(#e6e6e6,#e6e6e6)] bg-[length:100%_1px] bg-[position:0_0,0_50%] bg-no-repeat nav:h-[290px]"
            onPointerLeave={() => setNear(null)}
          >
            {list.map((bar, index) => (
              <span
                key={bar.from}
                className="flex min-w-0 flex-1 items-end justify-center px-px nav:px-[2px]"
                onPointerEnter={() => setNear(index)}
                onPointerDown={() => setNear(index)}
              >
                <span
                  className={cn(
                    "block w-full max-w-6 rounded-t-[4px] transition-colors",
                    index === list.length - 1 ? "bg-now" : near === index ? "bg-[#5a5a5a]" : "bg-foreground",
                  )}
                  style={{ height: `${(bar.value / top) * 100}%`, minHeight: bar.value > 0 ? 3 : 0 }}
                />
              </span>
            ))}
            {shown && near !== null ? (
              <span
                className="pointer-events-none absolute z-10 rounded-[9px] bg-primary px-[11px] py-1.5 text-sm whitespace-nowrap text-primary-foreground"
                style={{
                  bottom: `calc(${(shown.value / top) * 100}% + 8px)`,
                  ...(near < list.length / 2 ? { left: `${(near / list.length) * 100}%` } : { right: `${((list.length - 1 - near) / list.length) * 100}%` }),
                }}
              >
                <strong className="font-medium">{count(shown.value)}</strong>
                <span className="ml-2 text-white/75">{when(shown)}</span>
              </span>
            ) : null}
          </div>
          <div aria-hidden className="col-start-2 mt-2 flex justify-between text-sm text-muted-foreground">
            {axis.map((bar, index) => (
              <span key={index}>{dayMonth(index === 2 ? bar.to : bar.from)}</span>
            ))}
          </div>
        </div>
      )}
      <Button variant="secondary" size="sm" className="mt-[18px]" onClick={() => setAsTable((now) => !now)}>
        {asTable ? "Show as a chart" : "Show as a table"}
      </Button>
    </>
  );
}
