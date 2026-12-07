/**
 * Extra Post-Event Analysis charts (telecom acquisition view). Every chart reads the same filtered
 * campaigns as the KPI cards, so totals agree across the page.
 */
import * as React from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Lightbulb } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChartTooltip, COLORS, KpiInfo } from "@/components/shared";
import { MARKET_TYPE_LABEL, MARKETS } from "@/data";
import type { Campaign, MarketType } from "@/data/types";
import { fmtNum, fmtPct, fmtUSD, fmtUSDFull } from "@/lib/format";
import { CONVERSION_TARGET, summarizeCampaigns } from "@/lib/kpis";
import { cn, groupBy, sum } from "@/lib/utils";

function Insight({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 flex items-start gap-2 rounded-md bg-page/70 px-3 py-2 text-[11.5px] leading-snug">
      <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
      <span>{children}</span>
    </div>
  );
}

const marketName = (id: string) => MARKETS.find((m) => m.id === id)?.name ?? id;
const marketShort = (id: string) => MARKETS.find((m) => m.id === id)?.short ?? id;

// ---------------------------------------------------------------------------
// 1. From leads to new broadband connections
// ---------------------------------------------------------------------------
export function AcquisitionFunnel({ campaigns, className }: { campaigns: Campaign[]; className?: string }) {
  const s = summarizeCampaigns(campaigns);
  const leads = sum(campaigns.map((c) => c.actual?.leads ?? 0));
  const orders = sum(campaigns.map((c) => c.actual?.orders ?? 0));
  const steps = [
    { label: "Interested leads", hint: "Shoppers who asked for a quote or checked an address", v: leads, color: "#0B1A2E" },
    { label: "Orders placed", hint: "Leads that ordered broadband", v: orders, color: "#22355E" },
    { label: "Installed connections", hint: "Orders that became a working connection", v: s.campaignConnects, color: "#3B5288" },
    { label: "Won by the promotion", hint: "Connections the offer caused (not the ones that would have come anyway)", v: s.incremental, color: "#1FA98A" },
  ];
  const top = Math.max(1, steps[0].v);
  const drop = steps.slice(1).map((st, i) => ({ from: steps[i], to: st, keep: st.v / Math.max(1, steps[i].v) }));
  const weakest = drop.reduce((w, d) => (d.keep < w.keep ? d : w), drop[0]);
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title="From leads to new broadband connections" subtitle="How interested shoppers became installed connections, and how many the promotion caused" />
      <CardContent className="flex flex-1 flex-col">
        <div className="flex flex-1 flex-col justify-evenly gap-3 pb-3">
          {steps.map((st, i) => (
            <div key={st.label} title={st.hint}>
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="font-medium">{st.label}</span>
                <span className="flex items-baseline gap-2">
                  {i > 0 && <span className="text-[10.5px] text-ink-muted num">{fmtPct(drop[i - 1].keep, 0)} of previous</span>}
                  <span className="font-semibold num">{fmtNum(st.v)}</span>
                </span>
              </div>
              <div className="mt-1.5 h-3.5 overflow-hidden rounded bg-slate-100">
                <div className="h-full rounded" style={{ width: `${Math.max(1.5, (st.v / top) * 100)}%`, background: st.color }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-auto">
          {weakest && (
            <Insight>
              The biggest drop is <b>{weakest.from.label.toLowerCase()} → {weakest.to.label.toLowerCase()}</b>: only {fmtPct(weakest.keep, 0)} make it through. {weakest.to.label === "Orders placed" ? "Better follow-up on leads is the fastest way to more customers." : weakest.to.label === "Won by the promotion" ? "Many promo customers would have joined anyway, so offers can be targeted more tightly." : "Focus here first."}
            </Insight>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 2. Lead-to-order rate by market vs the 30% target
// ---------------------------------------------------------------------------
export function ConversionByMarket({ campaigns, onPick, className }: { campaigns: Campaign[]; onPick?: (marketId: string) => void; className?: string }) {
  const data = Object.entries(groupBy(campaigns, (c) => c.market_id))
    .map(([id, cs]) => {
      const leads = sum(cs.map((c) => c.actual?.leads ?? 0));
      const orders = sum(cs.map((c) => c.actual?.orders ?? 0));
      return { id, name: marketShort(id), full: marketName(id), rate: leads ? orders / leads : 0, leads, orders };
    })
    .sort((a, b) => b.rate - a.rate);
  const above = data.filter((d) => d.rate >= CONVERSION_TARGET);
  const best = data[0];
  const worst = data[data.length - 1];
  const max = Math.max(0.35, ...data.map((d) => d.rate)) * 1.12;
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title={<span className="flex items-center gap-1.5">Leads that ordered, by market <KpiInfo name="Leads that ordered" /></span>} subtitle={`Share of interested leads who ordered · dashed line = ${fmtPct(CONVERSION_TARGET, 0)} target${onPick ? " · click a bar to see where that market's return comes from" : ""}`} />
      <CardContent className="flex flex-1 flex-col">
        <div className="h-[230px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "#D8DDE3" }} interval={0} />
              <YAxis tickLine={false} axisLine={false} width={40} domain={[0, max]} tickFormatter={(v) => fmtPct(v, 0)} />
              <Tooltip cursor={{ fill: "rgba(14,36,89,0.04)" }} content={({ active, payload }) => (active && payload?.length ? <ChartTooltip title={payload[0].payload.full} rows={[{ label: "Leads that ordered", value: fmtPct(payload[0].payload.rate) }, { label: "Leads", value: fmtNum(payload[0].payload.leads) }, { label: "Orders", value: fmtNum(payload[0].payload.orders) }]} /> : null)} />
              <ReferenceLine y={CONVERSION_TARGET} stroke={COLORS.amber} strokeDasharray="5 4" label={{ value: "Target", position: "insideTopRight", fill: "#B45309", fontSize: 10.5 }} />
              <Bar dataKey="rate" radius={[3, 3, 0, 0]} cursor={onPick ? "pointer" : undefined} onClick={(d: unknown) => onPick?.((d as { id?: string; payload?: { id: string } }).payload?.id ?? (d as { id: string }).id)}>
                {data.map((d) => <Cell key={d.id} fill={d.rate >= CONVERSION_TARGET ? COLORS.teal : d.rate >= CONVERSION_TARGET * 0.75 ? "#3B5288" : COLORS.amber} />)}
                <LabelList dataKey="rate" position="top" formatter={(v: number) => fmtPct(v, 0)} style={{ fontSize: 10, fill: "#1A1A1A", fontWeight: 600 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-auto">
          {data.length > 0 && (
            <Insight>
              {above.length ? <><b>{above.length}</b> of {data.length} markets beat the {fmtPct(CONVERSION_TARGET, 0)} target. </> : <>No market reaches the {fmtPct(CONVERSION_TARGET, 0)} target yet. </>}
              {data.length > 1 && <><b>{best.full}</b> converts best ({fmtPct(best.rate, 0)}); <b>{worst.full}</b> is lowest ({fmtPct(worst.rate, 0)}), so its sales follow-up is the first place to look.</>}
            </Insight>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 3. Promotion efficiency by market type: cost of each net new connection
// ---------------------------------------------------------------------------
export function MarketTypeEfficiency({ campaigns, className }: { campaigns: Campaign[]; className?: string }) {
  const portfolio = summarizeCampaigns(campaigns);
  const data = Object.entries(groupBy(campaigns, (c) => MARKETS.find((m) => m.id === c.market_id)?.market_type ?? "low-potential"))
    .map(([type, cs]) => {
      const s = summarizeCampaigns(cs);
      return {
        type,
        name: MARKET_TYPE_LABEL[type as MarketType] ?? type,
        cost: s.cpic,
        net: s.net,
        spend: s.investment,
        roi: s.aggregateRoi,
        markets: new Set(cs.map((c) => c.market_id)).size,
      };
    })
    .filter((d) => d.net > 0)
    .sort((a, b) => a.cost - b.cost);
  const best = data[0];
  const worst = data[data.length - 1];
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Cost per new connection by market type"
        subtitle={`What each net new broadband connection cost, by kind of market · dashed line = portfolio average ${fmtUSDFull(portfolio.cpic)} · lower is better`}
      />
      <CardContent className="flex flex-1 flex-col">
        {data.length === 0 ? (
          <p className="rounded-md bg-page/70 px-3 py-6 text-center text-[12px] text-ink-muted">No campaigns match this selection.</p>
        ) : (
          <>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
                  <CartesianGrid stroke={COLORS.grid} vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "#D8DDE3" }} interval={0} tick={{ fontSize: 10.5 }} />
                  <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmtUSDFull(v)} />
                  <Tooltip
                    cursor={{ fill: "rgba(14,36,89,0.04)" }}
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <ChartTooltip
                          title={payload[0].payload.name}
                          rows={[
                            { label: "Cost per new connection", value: fmtUSDFull(payload[0].payload.cost), color: COLORS.teal },
                            { label: "Net new connections", value: fmtNum(payload[0].payload.net) },
                            { label: "Promo spend", value: fmtUSD(payload[0].payload.spend) },
                            { label: "ROI", value: fmtPct(payload[0].payload.roi, 0) },
                          ]}
                        />
                      ) : null
                    }
                  />
                  <ReferenceLine y={portfolio.cpic} stroke={COLORS.amber} strokeDasharray="5 4" />
                  <Bar dataKey="cost" radius={[3, 3, 0, 0]}>
                    {data.map((d) => <Cell key={d.type} fill={d.cost <= portfolio.cpic ? COLORS.teal : "#3B5288"} />)}
                    <LabelList dataKey="cost" position="top" formatter={(v: number) => fmtUSDFull(v)} style={{ fontSize: 10, fill: "#1A1A1A", fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-auto">
              {data.length > 1 ? (
                <Insight>
                  <b>{best.name}</b> markets add connections most cheaply ({fmtUSDFull(best.cost)} each across {best.markets} {best.markets === 1 ? "market" : "markets"}); <b>{worst.name}</b> markets cost the most ({fmtUSDFull(worst.cost)}). Teal bars beat the portfolio average.
                </Insight>
              ) : (
                <Insight><b>{best.name}</b> markets: {fmtUSDFull(best.cost)} per net new connection.</Insight>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
