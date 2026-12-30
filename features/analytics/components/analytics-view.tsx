"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { CopyButton } from "@/components/copy-button";
import { Segmented } from "@/components/ui/controls";
import { PageHeader, Panel } from "@/components/ui/panel";
import { CoverThumb } from "@/features/journeys/components/strand";
import { cn } from "@/lib/utils";
import { ranges, type Range } from "../chart";
import type { AnalyticsReport } from "../queries";
import { BarChart } from "./bar-chart";

type Metric = Exclude<keyof AnalyticsReport["daily"][number], "day">;
type Show = "journeys" | "page";
const metrics: Record<Show, ReadonlyArray<{ key: Metric; name: string }>> = {
  journeys: [
    { key: "journeyViews", name: "Journey views" },
    { key: "episodeOpens", name: "Episodes opened" },
    { key: "episodeOutbound", name: "Went to Instagram" },
  ],
  page: [
    { key: "profileViews", name: "Page views" },
    { key: "taps", name: "Taps" },
  ],
};
const count = (value: number) => value.toLocaleString("en-GB");

export type AnalyticsProps = {
  range: Range;
  daily: AnalyticsReport["daily"];
  journeys: { id: string; title: string; coverUrl: string | null; views: number; opens: number; outbound: number }[];
  episodes: { id: string; name: string; line: string; coverUrl: string | null; opens: number }[];
  taps: { label: string; taps: number }[];
  sources: { label: string; views: number }[];
  /** Nobody has ever visited, rather than nobody in this range. */
  neverVisited: boolean;
  live: boolean;
  address: string;
  url: string;
};

export function AnalyticsView({ range, daily, journeys, episodes, taps, sources, neverVisited, live, address, url }: AnalyticsProps) {
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const [show, setShow] = useState<Show>(journeys.length > 0 ? "journeys" : "page");
  const [metric, setMetric] = useState<Metric>(metrics[show][0].key);
  const total = (key: Metric) => daily.reduce((sum, day) => sum + day[key], 0);
  const current = metrics[show].find((item) => item.key === metric) ?? metrics[show][0];
  const span = ranges.find((item) => item.value === range)?.label.toLowerCase();

  if (neverVisited) {
    return (
      <>
        <PageHeader title="Analytics" />
        <Panel className="grid justify-items-start gap-3.5 nav:px-12 nav:py-16">
          <h2 className="text-[32px] font-medium tracking-[-0.05em] nav:text-[42px]">Nobody’s been yet</h2>
          {live ? (
            <>
              <p className="text-lead">Put {address} in your Instagram bio. Numbers show up here from the first visit.</p>
              <CopyButton text={url}>Copy the address</CopyButton>
            </>
          ) : (
            <p className="text-lead">
              Your page isn’t live yet.{" "}
              <Link href="/dashboard/editor" className="text-foreground underline decoration-1 underline-offset-4">
                Put it live
              </Link>{" "}
              and numbers show up here from the first visit.
            </p>
          )}
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        actions={
          <>
            <Segmented
              label="How far back"
              value={range}
              options={ranges}
              onChange={(value) => startLoading(() => router.push(`/dashboard/analytics?days=${value}`, { scroll: false }))}
              className="bg-[#e4e4e4] max-nav:[&_label]:px-3"
            />
            <Segmented
              label="Show"
              value={show}
              options={[
                { value: "journeys", label: "Journeys" },
                { value: "page", label: "Page" },
              ]}
              onChange={(value) => {
                setShow(value);
                setMetric(metrics[value][0].key);
              }}
              className="bg-[#e4e4e4]"
            />
          </>
        }
      />
      <div aria-busy={loading} className={cn("grid grid-cols-1 gap-3 transition-opacity nav:gap-5", loading && "opacity-50")}>
        <Panel aria-label={`${current.name}, last ${span}`}>
          <div role="group" aria-label="Choose a number to chart" className="flex flex-wrap gap-1.5">
            {metrics[show].map(({ key, name }) => (
              <button
                key={key}
                type="button"
                aria-pressed={key === current.key}
                onClick={() => setMetric(key)}
                className="group flex min-w-[210px] items-center justify-between gap-4 rounded-[18px] px-3.5 py-2 text-left hover:bg-muted aria-pressed:bg-secondary max-nav:w-full nav:block nav:py-3.5 nav:pr-[22px] nav:pl-[18px]"
              >
                <span className="flex items-center gap-[9px] text-muted-foreground">
                  <span aria-hidden className="size-[9px] rounded-full bg-[#d2d2d2] group-aria-pressed:bg-foreground" />
                  {name}
                </span>
                <span className="block text-[32px] leading-[1.1] font-medium tracking-[-0.055em] nav:text-[46px]">{count(total(key))}</span>
              </button>
            ))}
          </div>
          <BarChart key={current.key} name={current.name} daily={daily.map((day) => ({ day: day.day, value: day[current.key] }))} />
        </Panel>
        {show === "journeys" ? (
          <div className="grid grid-cols-1 items-start gap-3 nav:gap-5 wide:grid-cols-2">
            <Panel>
              <h2 className="mb-5 text-panel">By journey</h2>
              <Table empty="No journey was opened in this time." columns={["Journey", "Views", "Opened", "To Instagram"]} hideLastOnPhone>
                {journeys.map((journey) => (
                  <Row key={journey.id} label={<Named coverUrl={journey.coverUrl} name={journey.title} />} values={[journey.views, journey.opens, journey.outbound]} hideLastOnPhone />
                ))}
              </Table>
            </Panel>
            <Panel>
              <h2 className="mb-5 text-panel">Opened most</h2>
              <Table empty="No episode was opened in this time." columns={["Episode", "Opened"]}>
                {episodes.map((episode) => (
                  <Row key={episode.id} label={<Named coverUrl={episode.coverUrl} name={episode.name} line={episode.line} />} values={[episode.opens]} />
                ))}
              </Table>
            </Panel>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-3 nav:gap-5 wide:grid-cols-2">
            <Panel>
              <h2 className="mb-5 text-panel">Tapped most</h2>
              <Table empty="Nothing was tapped in this time." columns={["On your page", "Taps"]}>
                {taps.map((item) => (
                  <Row key={item.label} label={item.label} values={[item.taps]} />
                ))}
              </Table>
            </Panel>
            <Panel>
              <h2 className="mb-5 text-panel">Where they came from</h2>
              <Table empty="No visits in this time." columns={["From", "Visits"]}>
                {sources.map((source) => (
                  <Row key={source.label} label={source.label} values={[source.views]} />
                ))}
              </Table>
            </Panel>
          </div>
        )}
        <p className="mx-1.5 max-w-[62em] text-small text-muted-foreground nav:mx-0">
          These are visits to your Orbit page, not counting yours. Coming back within half an hour counts once, and days follow UTC. Plays and likes on Instagram stay in
          Instagram.
        </p>
      </div>
    </>
  );
}

function Named({ coverUrl, name, line }: { coverUrl: string | null; name: string; line?: string }) {
  return (
    <span className="flex items-center gap-2.5 nav:gap-3.5">
      <CoverThumb url={coverUrl} className="w-[42px] shrink-0 rounded-lg" />
      <span className="min-w-0">
        <span className="line-clamp-2">{name}</span>
        {line ? <span className="block truncate text-small font-normal text-muted-foreground max-nav:hidden">{line}</span> : null}
      </span>
    </span>
  );
}

function Table({ columns, children, empty, hideLastOnPhone }: { columns: string[]; children: ReactNode[]; empty: string; hideLastOnPhone?: boolean }) {
  if (children.length === 0) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <table className="w-full">
      <thead>
        <tr className="text-small text-muted-foreground">
          {columns.map((column, index) => (
            <th
              key={column}
              scope="col"
              className={cn("pb-2.5 font-normal", index === 0 ? "text-left" : "pl-3 text-right whitespace-nowrap", hideLastOnPhone && index === columns.length - 1 && "max-nav:hidden")}
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Row({ label, values, hideLastOnPhone }: { label: ReactNode; values: number[]; hideLastOnPhone?: boolean }) {
  return (
    <tr className="border-t border-[#eaeaea]">
      <th scope="row" className="max-w-0 w-full py-3 text-left font-medium">
        {typeof label === "string" ? <span className="block truncate">{label}</span> : label}
      </th>
      {values.map((value, index) => (
        <td key={index} className={cn("py-3 pl-3 text-right tabular-nums", hideLastOnPhone && index === values.length - 1 && "max-nav:hidden")}>
          {count(value)}
        </td>
      ))}
    </tr>
  );
}
