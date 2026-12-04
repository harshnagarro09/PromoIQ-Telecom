import * as React from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronRight, Sparkles } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartTooltip, COLORS, ConfidencePill, EmptyState, HealthChip, KpiCard, KpiRow, Legend, ProgressBar } from "@/components/shared";
import { marketById, mechanicById } from "@/data";
import type { Campaign, InflightFlag } from "@/data/types";
import { fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { healthStatus, inflightHealth } from "@/lib/kpis";
import { cn, mean, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { useInflight } from "@/state/selectors";
import { LeadPriority } from "@/components/LeadPriority";

const FLAG_STYLE: Record<InflightFlag, "red" | "amber" | "blue"> = {
  Underperform: "red",
  Competitor: "amber",
  "Install backlog": "amber",
  "Subsidy leakage": "red",
};

const INTERVENTION: Record<InflightFlag, { text: string; confidence: number }> = {
  Underperform: { text: "Raise paid-search bids on switch-intent keywords and add a $10/mo extra discount for the remaining weeks. Predicted to recover 9 pp of orders vs plan.", confidence: 0.78 },
  Competitor: { text: "Launch a targeted counter-offer in the ZIP clusters where the competitor is active instead of deepening the discount footprint-wide.", confidence: 0.82 },
  "Install backlog": { text: "Throttle paid media on weekday mornings and steer bookings to 12-4pm windows (59-78% booked) to cut the backlog to 3 days.", confidence: 0.86 },
  "Subsidy leakage": { text: "Restrict the offer to new-to-Spectrum households and cut the card to $100. The holdout suggests leakage falls to about 25%.", confidence: 0.8 },
};

export default function InFlight() {
  const rows = useInflight();
  const [open, setOpen] = React.useState<string | null>(null);
  const atRisk = rows.filter((r) => r.health.status === "Critical");
  const avg = Math.round(mean(rows.map((r) => r.health.score)));

  return (
    <PageShell title="In-Flight" subtitle="Live campaign monitoring · early signals · active interventions">
      <KpiRow>
        <KpiCard label="Active campaigns" value={rows.length} sub="live this week" />
        <KpiCard label="Avg health score" kpi="Health score" value={rows.length ? avg : "–"} tone={healthStatus(avg) === "Critical" ? "red" : healthStatus(avg) === "Watch" ? "amber" : "teal"} sub="vs 100 at plan" />
        <KpiCard label="Campaigns at risk" value={atRisk.length} tone="red" sub="health score under 50" />
        <KpiCard label="Budget at risk" value={fmtUSD(sum(atRisk.map((r) => r.health.remainingBudget)))} tone="red" sub="unspent budget across flagged campaigns" />
      </KpiRow>

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-danger" />
              </span>
              Active campaign monitor
              <span className="text-[13px] font-normal text-ink-muted">Live · click a row to inspect</span>
            </span>
          }
          subtitle="Click a row for the daily trend, health breakdown and suggested intervention"
        />
        {rows.length === 0 ? (
          <div className="px-5 pb-5"><EmptyState text="No live campaigns match the current filters." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-[13px]">
              <thead className="border-y border-line bg-page/60">
                <tr>
                  <th className="th w-[24%]">Market / mechanic</th>
                  <th className="th">Day</th>
                  <th className="th w-[17%]">Orders vs plan</th>
                  <th className="th w-[14%] pl-6">Connects vs pred.</th>
                  <th className="th w-[11%]">Install backlog</th>
                  <th className="th">Health</th>
                  <th className="th">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ campaign: c, health: h }) => (
                  <React.Fragment key={c.id}>
                    <tr className={cn("cursor-pointer hover:bg-page/60", open === c.id && "bg-page/60")} onClick={() => setOpen(open === c.id ? null : c.id)}>
                      <td className="td">
                        <div className="flex items-start gap-1.5">
                          <ChevronRight className={cn("mt-0.5 size-3.5 shrink-0 text-ink-muted transition-transform", open === c.id && "rotate-90")} />
                          <div>
                            <div className="font-semibold">{c.name}</div>
                            <div className="text-[12.5px] text-ink-muted">
                              {marketById(c.market_id).footprint} · {mechanicById(c.mechanic_id).name} · {fmtUSD(c.budget)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="td whitespace-nowrap">
                        <span className="font-semibold num">D{c.inflight!.day}</span>
                        <span className="text-ink-muted"> of {c.inflight!.total_days}</span>
                        <ProgressBar value={c.inflight!.day} max={c.inflight!.total_days} tone="navy" className="mt-1 w-16" />
                      </td>
                      <td className="td">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={h.ovp} max={1.1} tone={h.ovp >= 0.95 ? "teal" : h.ovp >= 0.85 ? "amber" : "red"} />
                          <span className="w-12 text-right font-semibold num">{fmtPct(h.ovp)}</span>
                        </div>
                        <div className="mt-0.5 text-[12px] text-ink-muted num">
                          {fmtNum(c.inflight!.orders_to_date)} of {fmtNum(c.inflight!.planned_orders_to_date)} planned
                        </div>
                      </td>
                      <td className="td pl-6">
                        <div className="font-semibold num">{fmtNum(c.inflight!.connects_to_date)}</div>
                        <div className={cn("text-[12.5px] num", h.cvp >= 1 ? "text-teal-700" : "text-danger")}>
                          {h.cvp >= 1 ? "+" : "-"}{Math.abs((h.cvp - 1) * 100).toFixed(1)}% vs pred
                        </div>
                      </td>
                      <td className="td">
                        <span className={cn("font-semibold num", c.inflight!.install_backlog_days >= 5 ? "text-danger" : "text-ink")}>
                          {c.inflight!.install_backlog_days} days
                        </span>
                      </td>
                      <td className="td">
                        <HealthChip score={h.score} status={h.status} />
                      </td>
                      <td className="td">
                        <div className="flex flex-wrap gap-1">
                          {c.inflight!.flags.length === 0 && <span className="text-ink-muted">–</span>}
                          {c.inflight!.flags.map((f) => (
                            <Badge key={f} variant={FLAG_STYLE[f]}>{f}</Badge>
                          ))}
                        </div>
                      </td>
                    </tr>
                    {open === c.id && (
                      <tr className="bg-page/40">
                        <td colSpan={7} className="px-5 pb-5 pt-1">
                          <Detail c={c} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {rows.length > 0 && (() => {
        const sel = open ? rows.find((r) => r.campaign.id === open)?.campaign : undefined;
        return <LeadPriority campaigns={sel ? [sel] : rows.map((r) => r.campaign)} scopeLabel={sel ? sel.name : `All ${rows.length} live campaigns · expand a campaign above to focus on it`} />;
      })()}
    </PageShell>
  );
}

function Detail({ c }: { c: Campaign }) {
  const { toast } = useApp();
  const h = inflightHealth(c);
  const f = c.inflight!;
  const data = f.daily.map((d) => ({ ...d, label: `D${d.day}` }));
  const comps: { label: string; v: number; w: string }[] = [
    { label: "Orders vs plan", v: h.components.ordersVsPlan, w: "40%" },
    { label: "Connects vs predicted", v: h.components.connectsVsPredicted, w: "25%" },
    { label: "Cost vs plan", v: h.components.costVsPlan, w: "15%" },
    { label: "Install capacity", v: h.components.capacity, w: "10%" },
    { label: "Competitor", v: h.components.competitor, w: "10%" },
  ];
  return (
    <div className="grid grid-cols-1 gap-5 rounded-lg border border-line bg-white p-4 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <div className="label-caps mb-1">Daily orders vs plan</div>
        <div className="h-[150px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -20 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval={Math.ceil(data.length / 6)} />
              <YAxis tickLine={false} axisLine={false} width={44} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload as (typeof data)[number];
                  return <ChartTooltip title={`Day ${d.day}`} rows={[{ label: "Orders", value: fmtNum(d.orders), color: COLORS.navy }, { label: "Plan", value: fmtNum(d.plan), color: COLORS.slate }]} />;
                }}
              />
              <Line isAnimationActive={false} dataKey="plan" stroke={COLORS.slate} strokeDasharray="4 3" strokeWidth={2} dot={false} />
              <Line isAnimationActive={false} dataKey="orders" stroke={COLORS.navy} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <Legend items={[{ label: "Orders", color: COLORS.navy }, { label: "Plan", color: COLORS.slate }]} />
      </div>
      <div className="lg:col-span-3">
        <div className="label-caps mb-2">Health breakdown</div>
        <div className="space-y-2">
          {comps.map((x) => (
            <div key={x.label}>
              <div className="flex justify-between text-[12.5px]">
                <span>{x.label} <span className="text-ink-muted">({x.w})</span></span>
                <span className="font-semibold num">{Math.round(x.v)}</span>
              </div>
              <ProgressBar value={x.v} max={100} tone={x.v >= 70 ? "teal" : x.v >= 50 ? "amber" : "red"} className="mt-0.5" />
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3 lg:col-span-4">
        <div>
          <div className="label-caps mb-1">Why it's flagged</div>
          <p className="text-[13px] leading-snug">{f.explanation}</p>
        </div>
        {f.flags.length > 0 && (
          <div className="rounded-lg border border-teal/40 bg-teal-50/60 p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-teal-700">
                <Sparkles className="size-3.5" /> Suggested intervention
              </span>
              <ConfidencePill value={INTERVENTION[f.flags[0]].confidence} />
            </div>
            <p className="mt-1 text-[13px] leading-snug">{INTERVENTION[f.flags[0]].text}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="accept" onClick={() => toast(`Intervention for ${c.name} sent for approval.`, "teal")}>
                Accept
              </Button>
              <Button size="sm" variant="outline" onClick={() => toast("Intervention dismissed.")}>
                Not now
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
