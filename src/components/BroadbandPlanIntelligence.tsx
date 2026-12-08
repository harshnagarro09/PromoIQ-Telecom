import * as React from "react";
import { Bar, BarChart, CartesianGrid, Legend as RLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NativeSelect, Segmented } from "@/components/ui/select";
import { ChartTooltip, COLORS } from "@/components/shared";
import { COMPLETED, PLANS, marketById, mechanicById } from "@/data";
import type { Campaign } from "@/data/types";
import { campaignMatches } from "@/lib/filters";
import { summarizeCampaigns } from "@/lib/kpis";
import { fmtNum, fmtPct, fmtUSD, fmtUSDFull } from "@/lib/format";
import { cn, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

/**
 * Plan performance, current vs previous period. Incremental connections (uplift) = campaign connects
 * minus the holdout baseline. Everything comes from the existing completed-campaign data.
 */
interface Perf { roi: number; campaigns: number; connects: number; uplift: number; spend: number; mobile: number }

function perf(rows: Campaign[]): Perf {
  const done = rows.filter((c) => c.actual);
  return {
    roi: done.length ? summarizeCampaigns(done).aggregateRoi : 0,
    campaigns: done.length,
    connects: sum(done.map((c) => c.actual!.connects)),
    uplift: sum(done.map((c) => Math.max(0, c.actual!.connects - c.actual!.baseline))),
    spend: sum(done.map((c) => c.budget)),
    mobile: sum(done.map((c) => c.actual!.mobile_attach_connects)),
  };
}

type Period = "yearly" | "quarterly" | "monthly";
type Metric = "connects" | "uplift";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const monthOf = (c: Campaign) => Number(c.start.slice(5, 7));
const COMPARE_MONTHS = [1, 2, 3, 4, 5].map((i) => ({ value: String(i + 1), label: `${MONTHS[i]} vs ${MONTHS[i - 1]}` }));

function Change({ cur, prev }: { cur: number; prev: number }) {
  if (!prev) return <Badge variant="neutral">{cur ? "New" : "No data"}</Badge>;
  const ch = (cur - prev) / prev;
  return <Badge variant={ch >= 0 ? "teal" : "amber"}>{ch >= 0 ? "+" : ""}{fmtPct(ch, 0)}</Badge>;
}

/** Spectrum standard broadband plans: current price plus current vs previous period results. */
export function BroadbandPlanIntelligence({ fy, className }: { fy: number; className?: string }) {
  const { filters } = useApp();
  const [period, setPeriod] = React.useState<Period>("yearly");
  const [metric, setMetric] = React.useState<Metric>("uplift");
  const [month, setMonth] = React.useState("6");

  const pool = COMPLETED.filter((c) => campaignMatches(c, filters));
  const inFy = pool.filter((c) => c.fy === fy);
  const m = Number(month);
  const scope =
    period === "yearly"
      ? { cur: pool.filter((c) => c.fy === fy), prev: pool.filter((c) => c.fy === fy - 1), curLabel: `FY${fy}`, prevLabel: `FY${fy - 1}`, note: "Jan – Jun results vs the same period last year" }
      : period === "quarterly"
        ? { cur: inFy.filter((c) => monthOf(c) >= 4), prev: inFy.filter((c) => monthOf(c) <= 3), curLabel: "Q2 (Apr – Jun)", prevLabel: "Q1 (Jan – Mar)", note: `FY${fy} · campaigns grouped by launch quarter` }
        : { cur: inFy.filter((c) => monthOf(c) === m), prev: inFy.filter((c) => monthOf(c) === m - 1), curLabel: MONTHS[m - 1], prevLabel: MONTHS[m - 2], note: `FY${fy} · campaigns grouped by launch month` };

  const data = PLANS.map((plan) => ({
    plan,
    cur: perf(scope.cur.filter((c) => c.plan_id === plan.id)),
    prev: perf(scope.prev.filter((c) => c.plan_id === plan.id)),
  }));
  const rankOf = new Map(
    [...data].filter((d) => d.cur.campaigns).sort((a, b) => b.cur.roi - a.cur.roi).map((d, i) => [d.plan.id, i + 1] as const),
  );
  const val = (p: Perf) => (metric === "connects" ? p.connects : p.uplift);
  const show = (v: number) => fmtNum(v);
  const chart = data.map((d) => ({ name: d.plan.name, speed: `${fmtNum(d.plan.speed_mbps)} Mbps`, price: `${fmtUSD(d.plan.year1_price)}/mo`, full: d.plan.name, cur: val(d.cur), prev: val(d.prev), roiCur: d.cur.campaigns ? fmtPct(d.cur.roi, 0) : "—", roiPrev: d.prev.campaigns ? fmtPct(d.prev.roi, 0) : "—", rank: rankOf.get(d.plan.id) }));
  const hasData = data.some((d) => d.cur.campaigns || d.prev.campaigns);
  const metricLabel = { connects: "New broadband connections", uplift: "Incremental connections (uplift)" }[metric];
  const PlanTick = ({ x, y, payload }: { x?: number; y?: number; payload?: { value: string; index: number } }) => {
    const d = chart[payload?.index ?? 0];
    return (
      <g transform={`translate(${x},${y})`}>
        <text textAnchor="middle" dy={14} fontSize={11.5} fontWeight={600} fill="#1A1A1A">{d?.name}</text>
        <text textAnchor="middle" dy={28} fontSize={10.5} fill="#5B6678">{d?.speed} · {d?.price}</text>
      </g>
    );
  };

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Broadband plans: current vs previous"
        subtitle={`Spectrum plan pricing with ${scope.curLabel} vs ${scope.prevLabel} results · ${scope.note}`}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {period === "monthly" && <NativeSelect ariaLabel="Month comparison" value={month} onChange={setMonth} options={COMPARE_MONTHS} className="w-[130px] [&_select]:h-7" />}
            <Segmented value={period} onChange={setPeriod} options={[{ value: "yearly", label: "Yearly" }, { value: "quarterly", label: "Quarterly" }, { value: "monthly", label: "Monthly" }]} />
            <Segmented value={metric} onChange={setMetric} options={[{ value: "uplift", label: "Incremental connections" }, { value: "connects", label: "All new connections" }]} />
          </div>
        }
      />
      <CardContent>
        {!hasData ? (
          <p className="rounded-md bg-page/70 px-3 py-6 text-center text-[12px] text-ink-muted">No completed campaigns for this comparison and the current filters.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="h-[300px] xl:col-span-6 xl:h-auto xl:min-h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 8, bottom: 14, left: 0 }} barGap={3} barCategoryGap="24%">
                  <CartesianGrid stroke={COLORS.grid} vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "#D8DDE3" }} interval={0} height={44} tick={<PlanTick />} />
                  <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => show(v)} />
                  <Tooltip
                    cursor={{ fill: "rgba(14,36,89,0.04)" }}
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <ChartTooltip
                          title={`${payload[0].payload.full} · ${metricLabel}`}
                          rows={[
                            { label: scope.curLabel, value: show(payload[0].payload.cur), color: COLORS.teal },
                            { label: scope.prevLabel, value: show(payload[0].payload.prev), color: "#9AA6B8" },
                            { label: `Return on promo spend · ${scope.curLabel}`, value: payload[0].payload.roiCur },
                            { label: `Return on promo spend · ${scope.prevLabel}`, value: payload[0].payload.roiPrev },
                            { label: "ROI rank", value: payload[0].payload.rank ? `#${payload[0].payload.rank}` : "—" },
                          ]}
                        />
                      ) : null
                    }
                  />
                  <RLegend verticalAlign="top" height={26} iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} />
                  <Bar name={scope.prevLabel} dataKey="prev" fill="#9AA6B8" radius={[3, 3, 0, 0]} />
                  <Bar name={scope.curLabel} dataKey="cur" fill={COLORS.teal} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:col-span-6">
              {[...data].sort((a, b) => (rankOf.get(a.plan.id) ?? 99) - (rankOf.get(b.plan.id) ?? 99)).map((d) => (
                <div key={d.plan.id} className="rounded-lg border border-line bg-page/40 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                        {rankOf.has(d.plan.id) && <span className="grid size-5 place-items-center rounded-full bg-navy text-[10.5px] font-bold text-white" title="Rank by return on promo spend">#{rankOf.get(d.plan.id)}</span>}
                        {d.plan.name}
                      </div>
                      <div className="text-[11px] text-ink-muted">{fmtNum(d.plan.speed_mbps)} Mbps</div>
                    </div>
                    <Change cur={val(d.cur)} prev={val(d.prev)} />
                  </div>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-[18px] font-semibold num">{fmtUSD(d.plan.year1_price)}</span>
                    <span className="text-[11px] text-ink-muted">/mo Year-1 · then {fmtUSD(d.plan.list_price)}</span>
                  </div>
                  <dl className="mt-2 grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-0.5 text-[11.5px]">
                    <dt />
                    <dd className="text-right text-[10.5px] text-ink-muted">{scope.curLabel}</dd>
                    <dd className="text-right text-[10.5px] text-ink-muted">{scope.prevLabel}</dd>
                    {[
                      { k: "New connections", c: fmtNum(d.cur.connects), p: fmtNum(d.prev.connects) },
                      { k: "Incremental", c: fmtNum(d.cur.uplift), p: fmtNum(d.prev.uplift) },
                      { k: "Return on promo spend", c: d.cur.campaigns ? fmtPct(d.cur.roi, 0) : "—", p: d.prev.campaigns ? fmtPct(d.prev.roi, 0) : "—" },
                      { k: "Incremental share", c: d.cur.connects ? fmtPct(d.cur.uplift / d.cur.connects, 0) : "—", p: d.prev.connects ? fmtPct(d.prev.uplift / d.prev.connects, 0) : "—" },
                    ].map((row) => (
                      <React.Fragment key={row.k}>
                        <dt className="text-ink-muted">{row.k}</dt>
                        <dd className="text-right font-semibold num">{row.c}</dd>
                        <dd className="text-right text-ink-muted num">{row.p}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Historical evidence for the plan, offer and market selected in Simulation. */
export function PlanContext({ planId, mechanicId, marketId }: { planId: string; mechanicId: string; marketId: string }) {
  const plan = PLANS.find((x) => x.id === planId)!;
  const offer = mechanicById(mechanicId);
  const rows: { label: string; p: Perf }[] = [
    { label: `${plan.name}, all offers and markets`, p: perf(COMPLETED.filter((c) => c.plan_id === planId)) },
    { label: `${offer.name}, all plans and markets`, p: perf(COMPLETED.filter((c) => c.mechanic_id === mechanicId)) },
    { label: `${marketById(marketId).name}, all plans and offers`, p: perf(COMPLETED.filter((c) => c.market_id === marketId)) },
  ];
  return (
    <Card>
      <CardHeader
        title="Historical evidence for this scenario"
        subtitle={`${plan.name} · ${fmtUSD(plan.year1_price)}/mo Year-1, ${fmtUSD(plan.list_price)}/mo standard · completed campaigns only`}
      />
      <CardContent>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {rows.map((r) => (
            <div key={r.label} className="rounded-lg border border-line bg-page/40 p-3">
              <div className="text-[11.5px] font-semibold">{r.label}</div>
              <div className="mt-1.5 text-[18px] font-semibold num">{fmtNum(r.p.uplift)}</div>
              <div className="text-[11px] text-ink-muted">uplift from {r.p.campaigns} campaigns</div>
              <div className="mt-1 text-[11.5px] num">{r.p.uplift ? fmtUSDFull(r.p.spend / r.p.uplift) : "—"} <span className="text-ink-muted">per uplift connection</span></div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
