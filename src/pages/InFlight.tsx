import * as React from "react";
import { CartesianGrid, Line, ReferenceLine, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronRight, Download, Sparkles } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChartTooltip, COLORS, EmptyState, HealthChip, KpiCard, KpiRow, Legend, ProgressBar } from "@/components/shared";
import { marketById, mechanicById, planById } from "@/data";
import type { Campaign, InflightFlag } from "@/data/types";
import { addDays, fmtDate, fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { cn, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { exportCsv } from "@/lib/exportCsv";
import { PLAN_FILTERS } from "@/lib/filters";
import { useInflight } from "@/state/selectors";

const INTERVENTION: Record<InflightFlag, { text: string; confidence: number }> = {
  Underperform: { text: "Raise paid-search bids on switch-intent keywords and add a $10/mo extra discount for the remaining weeks. Expected to recover 9 pp of orders vs forecast.", confidence: 0.78 },
  Competitor: { text: "Launch a targeted counter-offer in the ZIP clusters where the competitor is active instead of deepening the discount footprint-wide.", confidence: 0.82 },
  "Install backlog": { text: "Throttle paid media on weekday mornings and steer bookings to 12-4pm windows (59-78% booked) to cut the backlog to 3 days.", confidence: 0.86 },
  "Subsidy leakage": { text: "Restrict the offer to new-to-Spectrum households and cut the card to $100. The holdout suggests leakage falls to about 25%.", confidence: 0.8 },
};

const FLAG_LABEL: Record<InflightFlag, string> = {
  Underperform: "Under-promoting",
  Competitor: "Competitor pressure",
  "Install backlog": "Install backlog",
  "Subsidy leakage": "Over-discounting",
};
const FLAG_CLS: Record<InflightFlag, string> = {
  Underperform: "bg-amber-100 text-amber-700",
  Competitor: "bg-danger-50 text-danger-700",
  "Install backlog": "bg-info-50 text-info",
  "Subsidy leakage": "bg-slate-100 text-slate-700",
};

export default function InFlight() {
  const rows = useInflight();
  const [open, setOpen] = React.useState<string | null>(null);
  const action = rows.filter((r) => r.health.status !== "Healthy");
  const orders = sum(rows.map((r) => r.campaign.inflight!.orders_to_date));
  const plannedOrders = sum(rows.map((r) => r.campaign.inflight!.planned_orders_to_date));
  const connects = sum(rows.map((r) => r.campaign.inflight!.connects_to_date));
  const plannedConnects = sum(rows.map((r) => r.campaign.inflight!.connects_to_date / Math.max(0.01, r.health.cvp)));
  const spend = sum(rows.map((r) => r.campaign.inflight!.spend_to_date));
  const pct = (a: number, b: number) => (b ? a / b : 0);

  return (
    <PageShell title="In-Flight" subtitle="Live campaign monitoring · early signals · active interventions" filterScope={PLAN_FILTERS}>
      <KpiRow>
        <KpiCard label="Live campaigns" value={rows.length} sub="running this week" />
        <KpiCard label="Orders vs forecast" value={fmtPct(pct(orders, plannedOrders), 0)} tone={pct(orders, plannedOrders) >= 0.9 ? "teal" : "amber"} sub={`${fmtNum(orders)} of ${fmtNum(plannedOrders)} forecast to date`} />
        <KpiCard label="New connections vs forecast" value={fmtPct(pct(connects, plannedConnects), 0)} tone={pct(connects, plannedConnects) >= 0.9 ? "teal" : "amber"} sub={`${fmtNum(connects)} of ${fmtNum(Math.round(plannedConnects))} forecast to date`} />
        <KpiCard label="Cost per new connection" value={connects ? fmtUSD(spend / connects) : "–"} sub={`${fmtUSD(spend)} promo spend to date`} />
        <KpiCard label="Campaigns needing action" value={action.length} tone={action.length ? "red" : "teal"} sub="behind forecast or at risk" />
      </KpiRow>

      <Card>
        <CardHeader
          title="Live campaigns"
          subtitle="Click a campaign for its orders trend and the suggested action"
          right={
            <Button size="sm" variant="outline" onClick={() => exportCsv("in-flight-campaigns.csv", rows.map(({ campaign: c, health: h }) => ({ Campaign: c.name, Day: c.inflight!.day, "Total days": c.inflight!.total_days, "Orders to date": c.inflight!.orders_to_date, "Forecast orders": c.inflight!.planned_orders_to_date, "Connections to date": c.inflight!.connects_to_date, "Install backlog (days)": c.inflight!.install_backlog_days, Flags: c.inflight!.flags.map((x) => FLAG_LABEL[x]).join("; "), Status: h.status })))}>
              <Download /> Export CSV
            </Button>
          }
        />
        {rows.length === 0 ? (
          <div className="px-5 pb-5"><EmptyState text="No live campaigns match the current filters." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead className="border-y border-line bg-page/60">
                <tr>
                  <th className="th">Campaign</th>
                  <th className="th">Progress</th>
                  <th className="th">Orders vs forecast</th>
                  <th className="th">Flags</th>
                  <th className="th">Status</th>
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
                            <div className="text-[11.5px] text-ink-muted">{marketById(c.market_id).name} · {planById(c.plan_id).name} · {mechanicById(c.mechanic_id).name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="td whitespace-nowrap">
                        <span className="font-semibold num">Day {c.inflight!.day}</span>
                        <span className="text-ink-muted"> of {c.inflight!.total_days}</span>
                        <ProgressBar value={c.inflight!.day} max={c.inflight!.total_days} tone="navy" className="mt-1 w-20" />
                      </td>
                      <td className="td w-48">
                        <div className="font-semibold num">{fmtPct(h.ovp, 0)}</div>
                        <div className="mt-0.5 text-[11px] text-ink-muted num">
                          {fmtNum(c.inflight!.orders_to_date)} of {fmtNum(c.inflight!.planned_orders_to_date)}
                        </div>
                      </td>
                      <td className="td">
                        <div className="flex flex-wrap gap-1">
                          {c.inflight!.flags.length === 0 && <span className="text-ink-muted">None</span>}
                          {c.inflight!.flags.map((fl) => <span key={fl} className={cn("whitespace-nowrap rounded px-1.5 py-0.5 text-[10.5px] font-semibold", FLAG_CLS[fl])}>{FLAG_LABEL[fl]}</span>)}
                        </div>
                      </td>
                      <td className="td">
                        <HealthChip score={h.score} status={h.status} />
                      </td>
                    </tr>
                    {open === c.id && (
                      <tr className="bg-page/40">
                        <td colSpan={4} className="px-5 pb-5 pt-1">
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

      {rows.length > 0 && (
        <Card>
          <CardHeader title="Orders vs forecast: all live campaigns" subtitle="Share of forecast orders achieved to date; 95%+ is on track" />
          <div className="space-y-3 px-5 pb-5">
            {[...rows].sort((a, b) => a.health.ovp - b.health.ovp).map(({ campaign: c, health: h }) => (
              <div key={c.id}>
                <div className="flex items-baseline justify-between gap-3 text-[12px]">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-[11px] text-ink-muted">{marketById(c.market_id).name} · Day {c.inflight!.day}/{c.inflight!.total_days}</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <ProgressBar value={h.ovp} max={1.1} tone={h.ovp >= 0.95 ? "teal" : h.ovp >= 0.85 ? "amber" : "red"} />
                  <span className="w-24 text-right text-[11.5px] font-semibold num">{fmtPct(h.ovp, 0)} ({h.ovp >= 1 ? "+" : "-"}{Math.abs((h.ovp - 1) * 100).toFixed(0)}pp)</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </PageShell>
  );
}

function Detail({ c }: { c: Campaign }) {
  const { toast } = useApp();
    const f = c.inflight!;
  let ca = 0, cp = 0;
  const data = f.daily.map((d) => {
    ca += d.orders; cp += d.plan;
    return { ...d, label: `D${d.day}`, cum: ca, cplan: cp };
  });
  const first = f.explanation.split(/(?<=\.)\s/)[0];
  const tip = f.flags.length > 0 ? INTERVENTION[f.flags[0]] : undefined;
  return (
    <div className="py-3">
      <div className="mb-3 text-[11.5px] text-ink-muted">
        {fmtDate(c.start)} – {fmtDate(addDays(c.start, f.total_days - 1))} · {fmtUSD(f.spend_to_date)} spent of {fmtUSD(f.planned_spend_to_date)} planned · forecast ROI {fmtPct(c.predicted.roi, 0)}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[12px] font-semibold">Cumulative orders vs forecast</span>
            <Legend items={[{ label: "Orders", color: COLORS.navy }, { label: "Forecast", color: COLORS.slate }]} />
          </div>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={Math.ceil(data.length / 6)} />
                <YAxis tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof data)[number];
                    return <ChartTooltip title={`Day ${d.day}`} rows={[{ label: "Orders to date", value: fmtNum(d.cum), color: COLORS.navy }, { label: "Forecast", value: fmtNum(d.cplan), color: COLORS.slate }]} />;
                  }}
                />
                <ReferenceLine x={`D${f.day}`} stroke={COLORS.slate} strokeDasharray="2 3" label={{ value: "Today", fontSize: 10, position: "top" }} />
                <Line dataKey="cplan" stroke={COLORS.slate} strokeDasharray="4 3" strokeWidth={2} dot={false} />
                <Line dataKey="cum" stroke={COLORS.navy} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="flex flex-col justify-center gap-3">
          <p className="text-[12.5px] leading-snug text-ink">{first}</p>
          {tip ? (
            <div className="border-l-2 border-teal pl-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                <Sparkles className="size-3.5" /> Suggested action
              </div>
              <p className="mt-1 text-[12px] leading-snug text-ink-muted">{tip.text}</p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="accept" onClick={() => toast(`Action for ${c.name} sent for approval.`, "teal")}>Accept</Button>
                <Button size="sm" variant="outline" onClick={() => toast("Action dismissed.")}>Not now</Button>
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-ink-muted">No action needed: tracking within tolerance.</p>
          )}
        </div>
      </div>
    </div>
  );
}
