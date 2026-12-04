/**
 * Extra Post-Event Analysis charts (telecom acquisition view). Every chart reads the same filtered
 * campaigns as the KPI cards, so totals agree across the page.
 */
import * as React from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend as RLegend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Lightbulb } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChartTooltip, COLORS, KpiInfo } from "@/components/shared";
import { MARKETS, MECHANICS, SEGMENTS } from "@/data";
import type { Campaign } from "@/data/types";
import { fmtNum, fmtPct } from "@/lib/format";
import { CONVERSION_TARGET, summarizeCampaigns } from "@/lib/kpis";
import { cn, groupBy, sum } from "@/lib/utils";

function Insight({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3 flex items-start gap-2 rounded-md bg-page/70 px-3 py-2 text-[12.5px] leading-snug">
      <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
      <span>{children}</span>
    </div>
  );
}

const marketName = (id: string) => MARKETS.find((m) => m.id === id)?.name ?? id;
const marketShort = (id: string) => MARKETS.find((m) => m.id === id)?.short ?? id;

// ---------------------------------------------------------------------------
// 1. From leads to lasting customers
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
    { label: "Still customers at 90 days", hint: "Promotion-won customers who stayed", v: s.net, color: "#178A70" },
  ];
  const top = Math.max(1, steps[0].v);
  const drop = steps.slice(1).map((st, i) => ({ from: steps[i], to: st, keep: st.v / Math.max(1, steps[i].v) }));
  const weakest = drop.reduce((w, d) => (d.keep < w.keep ? d : w), drop[0]);
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title="From leads to lasting customers" subtitle="How many interested shoppers became loyal broadband customers" />
      <CardContent className="flex flex-1 flex-col">
        <div className="space-y-2.5">
          {steps.map((st, i) => (
            <div key={st.label} title={st.hint}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="font-medium">{st.label}</span>
                <span className="flex items-baseline gap-2">
                  {i > 0 && <span className="text-[11.5px] text-ink-muted num">{fmtPct(drop[i - 1].keep, 0)} of previous</span>}
                  <span className="font-semibold num">{fmtNum(st.v)}</span>
                </span>
              </div>
              <div className="mt-1 h-3 overflow-hidden rounded bg-slate-100">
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
              <Bar dataKey="rate" radius={[3, 3, 0, 0]} isAnimationActive={false} cursor={onPick ? "pointer" : undefined} onClick={(d: unknown) => onPick?.((d as { id?: string; payload?: { id: string } }).payload?.id ?? (d as { id: string }).id)}>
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
// 3. Customer quality: mobile add-on, faster plans, early cancellations. Drillable by any dimension.
// ---------------------------------------------------------------------------
type QDim = "mechanic" | "market" | "region" | "segment" | "campaign";
const Q_DIMS: { value: QDim; label: string }[] = [
  { value: "region", label: "Region" },
  { value: "market", label: "Market" },
  { value: "mechanic", label: "Offer" },
  { value: "segment", label: "Segment" },
  { value: "campaign", label: "Campaign" },
];
// Fixed top-to-bottom drill order. Offer is the last level; Segment and Campaign are not drill levels.
const Q_HIER: QDim[] = ["region", "market", "mechanic"];
const regionOf = (c: Campaign) => MARKETS.find((m) => m.id === c.market_id)?.region ?? "";
const dimKey = (c: Campaign, d: QDim) => (d === "mechanic" ? c.mechanic_id : d === "market" ? c.market_id : d === "segment" ? c.segment_id : d === "campaign" ? c.id : regionOf(c));
const dimName = (c: Campaign, d: QDim) =>
  d === "mechanic" ? MECHANICS.find((x) => x.id === c.mechanic_id)?.name ?? c.mechanic_id
  : d === "market" ? marketName(c.market_id)
  : d === "segment" ? SEGMENTS.find((x) => x.id === c.segment_id)?.name ?? c.segment_id
  : d === "campaign" ? c.name
  : regionOf(c);
const dimShort = (c: Campaign, d: QDim) =>
  d === "mechanic" ? MECHANICS.find((x) => x.id === c.mechanic_id)?.short ?? dimName(c, d)
  : d === "market" ? marketShort(c.market_id)
  : dimName(c, d);

function QTick({ x, y, payload, tilt }: { x?: number; y?: number; payload?: { value: string }; tilt?: boolean }) {
  const v = String(payload?.value ?? "");
  const text = tilt && v.length > 16 ? v.slice(0, 15) + "…" : v;
  return (
    <g transform={`translate(${x},${y})`}>
      <title>{v}</title>
      <text x={0} y={0} dy={tilt ? 6 : 12} textAnchor={tilt ? "end" : "middle"} transform={tilt ? "rotate(-30)" : undefined} fontSize={10.5} fill="#64748B">{text}</text>
    </g>
  );
}

interface QStep { dim: QDim; key: string; label: string }

export function OfferQuality({ campaigns, focus, className }: { campaigns: Campaign[]; focus?: { level: QDim; item: string }; className?: string }) {
  const [path, setPath] = React.useState<QStep[]>([]);
  const [dim, setDim] = React.useState<QDim>("region");

  // Stay in sync with the page: filters, chart clicks and breakdown clicks all land here as `focus`.
  React.useEffect(() => {
    if (focus && focus.item !== "all") {
      const c = campaigns.find((x) => dimKey(x, focus.level) === focus.item);
      setPath(c ? [{ dim: focus.level, key: focus.item, label: dimName(c, focus.level) }] : []);
      setDim("region");
    } else {
      setPath([]);
      setDim("region");
    }
  }, [campaigns, focus?.level, focus?.item]); // eslint-disable-line react-hooks/exhaustive-deps

  const used = new Set(path.map((p) => p.dim));
  if (used.has("market")) used.add("region");
  const available = Q_HIER.map((v) => Q_DIMS.find((d) => d.value === v)!).filter((d) => !used.has(d.value));
  const viewDim: QDim = available[0]?.value ?? "campaign"; // always the next level down

  const scoped = campaigns.filter((c) => path.every((p) => dimKey(c, p.dim) === p.key));
  const data = Object.entries(groupBy(scoped, (c) => dimKey(c, viewDim)))
    .map(([id, cs]) => {
      const connects = sum(cs.map((c) => c.actual?.connects ?? 0));
      const incr = sum(cs.map((c) => (c.actual ? c.actual.connects - c.actual.baseline : 0)));
      const early = sum(cs.map((c) => c.actual?.early_disconnects ?? 0));
      const mobile = sum(cs.map((c) => c.actual?.mobile_attach_connects ?? 0));
      const fastN = sum(cs.map((c) => c.actual?.connects_500plus ?? 0));
      return {
        id,
        name: dimShort(cs[0], viewDim),
        full: dimName(cs[0], viewDim),
        connects,
        campaigns: cs.length,
        attach: connects ? mobile / connects : 0,
        fast: connects ? fastN / connects : 0,
        churn: incr ? early / incr : 0,
        early,
      };
    })
    .sort((a, b) => b.attach - a.attach);
  // Long or many labels would collide on the axis, so angle and shorten them (full name stays in the tooltip).
  const tilt = data.length > 5 || data.some((d) => d.name.length > 9);
  const dimTitle = Q_DIMS.find((d) => d.value === viewDim)!.label;
  const lowChurn = [...data].sort((a, b) => a.churn - b.churn)[0];
  const highChurn = [...data].sort((a, b) => b.churn - a.churn)[0];
  const bestAttach = data[0];

  const canDrill = available.length > 0 && viewDim !== "campaign";
  const drill = (id: string) => {
    if (!canDrill) return;
    const row = data.find((d) => d.id === id);
    if (!row) return;
    setPath([...path, { dim: viewDim, key: id, label: row.full }]);
    setDim(viewDim);
  };

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Customer quality"
        subtitle={canDrill ? "Who adds Mobile, picks faster plans and stays. Starts at Region; click a bar or row to go one level deeper (Region › Market › Offer)" : "Who adds Mobile, picks faster plans and stays"}
      />
      <CardContent className="flex flex-1 flex-col">
        <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[12.5px]">
          <button onClick={() => setPath([])} className={cn("rounded-full border px-2.5 py-0.5", path.length ? "border-line text-ink-muted hover:bg-page" : "border-info/30 bg-info-50 font-semibold text-info-700")}>All campaigns</button>
          {Q_HIER.map((lv) => {
            const label = Q_DIMS.find((d) => d.value === lv)!.label;
            const idx = path.findIndex((p) => p.dim === lv || (lv === "region" && p.dim === "market"));
            const step = idx >= 0 ? path[idx] : undefined;
            return (
              <React.Fragment key={lv}>
                <span className="text-ink-muted">›</span>
                {step && step.dim === lv ? (
                  <button onClick={() => setPath(path.slice(0, idx))} title="Go back to this level" className="rounded-full border border-info/30 bg-info-50 px-2.5 py-0.5 font-semibold text-info-700 hover:bg-info-50/70">{label}: {step.label} ×</button>
                ) : step ? (
                  <span className="rounded-full border border-line px-2.5 py-0.5 text-ink-muted">{label}: all</span>
                ) : lv === viewDim ? (
                  <span className="rounded-full bg-navy px-2.5 py-0.5 font-semibold text-white">{label} ▾ viewing</span>
                ) : (
                  <span className="rounded-full border border-dashed border-line px-2.5 py-0.5 text-ink-muted/60">{label}</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
        {data.length === 0 ? (
          <p className="rounded-md bg-page/70 px-3 py-6 text-center text-[13px] text-ink-muted">No campaigns match this selection.</p>
        ) : (
          <>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid stroke={COLORS.grid} vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "#D8DDE3" }} interval={0} height={tilt ? 62 : 30} tick={<QTick tilt={tilt} />} />
                  <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={(v) => fmtPct(v, 0)} />
                  <Tooltip cursor={{ fill: "rgba(14,36,89,0.04)" }} content={({ active, payload }) => (active && payload?.length ? <ChartTooltip title={payload[0].payload.full} rows={[{ label: "Added a Mobile line", value: fmtPct(payload[0].payload.attach, 0), color: COLORS.teal }, { label: "Chose 500 Mbps or faster", value: fmtPct(payload[0].payload.fast, 0), color: COLORS.navy }, { label: "Cancelled within 90 days", value: fmtPct(payload[0].payload.churn, 1), color: COLORS.red }]} /> : null)} />
                  <RLegend verticalAlign="top" height={26} iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} />
                  {[
                    { name: "Added a Mobile line", key: "attach", fill: COLORS.teal },
                    { name: "Chose 500 Mbps or faster", key: "fast", fill: COLORS.navy },
                    { name: "Cancelled within 90 days", key: "churn", fill: COLORS.red },
                  ].map((b) => (
                    <Bar key={b.key} name={b.name} dataKey={b.key} fill={b.fill} radius={[2, 2, 0, 0]} isAnimationActive={false} cursor={canDrill ? "pointer" : undefined} onClick={(d: unknown) => drill((d as { payload?: { id: string } }).payload?.id ?? (d as { id: string }).id)} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 max-h-[220px] overflow-auto rounded-lg border border-line">
              <table className="w-full min-w-[560px] text-[13px]">
                <thead className="sticky top-0 border-b border-line bg-page">
                  <tr>
                    <th className="th">{dimTitle}</th>
                    <th className="th text-right">Campaigns</th>
                    <th className="th text-right">Connects</th>
                    <th className="th text-right">Mobile add-on</th>
                    <th className="th text-right">500 Mbps+</th>
                    <th className="th text-right">Cancelled early</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.map((d) => (
                    <tr key={d.id} onClick={() => drill(d.id)} className={cn(canDrill && "cursor-pointer hover:bg-page/60")}>
                      <td className="td !py-1.5 font-semibold">{d.full}</td>
                      <td className="td !py-1.5 text-right num">{d.campaigns}</td>
                      <td className="td !py-1.5 text-right num">{fmtNum(d.connects)}</td>
                      <td className="td !py-1.5 text-right num">{fmtPct(d.attach, 0)}</td>
                      <td className="td !py-1.5 text-right num">{fmtPct(d.fast, 0)}</td>
                      <td className={cn("td !py-1.5 text-right num", d.churn === highChurn.churn && data.length > 1 && "font-semibold text-danger")}>{fmtPct(d.churn, 1)} <span className="text-ink-muted">({fmtNum(d.early)})</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-auto">
              {data.length > 1 ? (
                <Insight>
                  By {dimTitle.toLowerCase()}: <b>{bestAttach.full}</b> has the highest Mobile add-on ({fmtPct(bestAttach.attach, 0)}). <b>{lowChurn.full}</b> customers stay best ({fmtPct(lowChurn.churn, 1)} cancel early) while <b>{highChurn.full}</b> loses the most ({fmtPct(highChurn.churn, 1)}).
                </Insight>
              ) : (
                <Insight><b>{bestAttach.full}</b>: {fmtPct(bestAttach.attach, 0)} added Mobile, {fmtPct(bestAttach.fast, 0)} chose 500 Mbps or faster, {fmtPct(bestAttach.churn, 1)} cancelled early.</Insight>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
