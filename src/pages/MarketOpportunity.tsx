import * as React from "react";
import { Bar, CartesianGrid, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Info } from "lucide-react";
import { ChartTooltip, EmptyState, KpiCard, KpiRow, Legend } from "@/components/shared";
import { COMPETITORS, COMPETITOR_TYPE_LABEL, COMPLETED, MARKET_TYPE_LABEL, MARKETS, ZIP_CLUSTERS, lowestCompetitorPrice, marketById, mechanicById, planById } from "@/data";
import type { MarketType, ZipCluster } from "@/data/types";
import { fmtCompact, fmtNum, fmtPct, fmtUSD, fmtUSDFull } from "@/lib/format";
import { marketTotals, summarizeCampaigns, type MarketOpportunity as MO } from "@/lib/kpis";
import { cn, groupBy, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { MARKET_SCORES, useFilteredMarkets } from "@/state/selectors";

const TYPE_STYLE: Record<MarketType, { fill: string; stroke: string; text: string }> = {
  "high-demand": { fill: "#0E2459", stroke: "#0E2459", text: "#FFFFFF" },
  "strong-competitor": { fill: "#1FA98A", stroke: "#1FA98A", text: "#FFFFFF" },
  "low-competition": { fill: "#B9D3C7", stroke: "#8FB5A3", text: "#1A1A1A" },
  "low-potential": { fill: "#FFFFFF", stroke: "#64748B", text: "#1A1A1A" },
};
const TYPE_ORDER: MarketType[] = ["high-demand", "strong-competitor", "low-competition", "low-potential"];
// Square tile-grid map of US states (col, row).
const TILES: Record<string, [number, number]> = {
  AK: [0, 0], ME: [11, 0], WI: [6, 1], VT: [10, 1], NH: [11, 1],
  WA: [1, 2], ID: [2, 2], MT: [3, 2], ND: [4, 2], MN: [5, 2], IL: [6, 2], MI: [7, 2], NY: [9, 2], MA: [10, 2],
  OR: [1, 3], NV: [2, 3], WY: [3, 3], SD: [4, 3], IA: [5, 3], IN: [6, 3], OH: [7, 3], PA: [8, 3], NJ: [9, 3], CT: [10, 3], RI: [11, 3],
  CA: [1, 4], UT: [2, 4], CO: [3, 4], NE: [4, 4], MO: [5, 4], KY: [6, 4], WV: [7, 4], VA: [8, 4], MD: [9, 4], DE: [10, 4],
  AZ: [2, 5], NM: [3, 5], KS: [4, 5], AR: [5, 5], TN: [6, 5], NC: [7, 5], SC: [8, 5], DC: [9, 5],
  OK: [4, 6], LA: [5, 6], MS: [6, 6], AL: [7, 6], GA: [8, 6],
  HI: [0, 7], TX: [4, 7], FL: [9, 7],
};
const OFFSET: Record<string, [number, number]> = { la: [-0.2, -0.22], sandiego: [0.26, 0.3], dfw: [0.22, -0.24], austin: [-0.28, 0.16] };
const TILE = 54;
const GAP = 4;

/** Rendered inside the "Market & Customer Insights" page (tab: Markets). */
export function MarketOpportunityView() {
  const { filters } = useApp();
  const scores = useFilteredMarkets();
  const totals = marketTotals(scores.map((s) => s.market));
  const [selected, setSelected] = React.useState<string>("tampa");
  React.useEffect(() => {
    if (filters.markets.length === 1) setSelected(filters.markets[0]);
    else if (scores.length && !scores.some((s) => s.market.id === selected)) setSelected(scores[0].market.id);
  }, [scores, filters.markets]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <KpiRow>
        <KpiCard label="Homes we can serve" kpi="Serviceable passings" value={fmtCompact(totals.passings)} sub={`${scores.length} markets · ${ZIP_CLUSTERS.filter((z) => scores.some((s) => s.market.id === z.market_id)).length} ZIP clusters`} />
        <KpiCard label="Already our customers" kpi="Penetration" value={fmtPct(totals.penetration)} sub={`${fmtCompact(totals.passings * (1 - totals.penetration))} homes not yet customers`} />
        <KpiCard label="Homes with a fiber rival" kpi="Fiber overlap" value={fmtPct(totals.fiberOverlap, 0)} sub="telco and independent fiber" />
        <KpiCard label="New movers (90 days)" kpi="New-mover capture rate" value={fmtCompact(totals.newMovers)} sub="moved into serviceable addresses" />
      </KpiRow>

      {scores.length === 0 ? (
        <EmptyState text="No markets match the current filters." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <MarketMap className="xl:col-span-7" scores={scores} selected={selected} onSelect={setSelected} />
            <ZipDrill className="xl:col-span-5" marketId={selected} />
          </div>
          <ZipRecommendations marketId={selected} />
          <CompetitiveLandscape scores={scores} />
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
function MarketMap({ scores, selected, onSelect, className }: { scores: MO[]; selected: string; onSelect: (id: string) => void; className?: string }) {
  const [hover, setHover] = React.useState<MO | null>(null);
  const inScope = new Set(scores.map((s) => s.market.id));
  const footprintStates = new Set(MARKETS.map((m) => m.state));
  const W = 12 * (TILE + GAP);
  const H = 8 * (TILE + GAP) + 18;
  const maxP = Math.max(...MARKETS.map((m) => m.passings));
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title="Market map" subtitle="Each bubble is a market · bigger = more homes · colour = market type · click one to see its ZIP clusters" />
      <CardContent className="flex flex-1 flex-col">
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[680px]" role="img" aria-label="Tile map of the 14 Spectrum markets">
            {Object.entries(TILES).map(([st, [c, r]]) => (
              <g key={st} transform={`translate(${c * (TILE + GAP)},${r * (TILE + GAP)})`}>
                <rect width={TILE} height={TILE} rx={6} fill={footprintStates.has(st) ? "#E6EBF1" : "#F3F5F8"} />
                <text x={6} y={13} fontSize={9.5} fill="#9AA3AF" fontWeight={600}>{st}</text>
              </g>
            ))}
            {[...MARKET_SCORES].sort((a, b) => b.market.passings - a.market.passings).map((s) => {
              const m = s.market;
              const [c, r] = TILES[m.state];
              const [dx, dy] = OFFSET[m.id] ?? [0, 0];
              const cx = c * (TILE + GAP) + TILE / 2 + dx * TILE;
              const cy = r * (TILE + GAP) + TILE / 2 + dy * TILE;
              const rad = 6 + 13 * Math.sqrt(m.passings / maxP);
              const st = TYPE_STYLE[m.market_type];
              const on = inScope.has(m.id);
              const lowP = m.market_type === "low-potential";
              return (
                <g key={m.id} className={on ? "cursor-pointer" : "pointer-events-none"} opacity={on ? 1 : 0.18} onClick={() => on && onSelect(m.id)} onMouseEnter={() => setHover(s)} onMouseLeave={() => setHover(null)}>
                  {selected === m.id && <circle cx={cx} cy={cy} r={rad + 5} fill="none" stroke="#F59E0B" strokeWidth={2.5} />}
                  <circle cx={cx} cy={cy} r={rad} fill={st.fill} fillOpacity={lowP ? 1 : 0.92} stroke={lowP ? st.stroke : "#FFFFFF"} strokeWidth={lowP ? 1.8 : 2} />
                  <text x={cx} y={cy + rad + 11} textAnchor="middle" fontSize={10} fontWeight={600} fill="#1A1A1A" style={{ paintOrder: "stroke" }} stroke="#fff" strokeWidth={3}>{m.short}</text>
                </g>
              );
            })}
          </svg>
          {hover && (
            <div className="pointer-events-none absolute right-2 top-2 w-56">
              <ChartTooltip
                title={`${hover.market.name}`}
                rows={[
                  { label: "Type", value: MARKET_TYPE_LABEL[hover.market.market_type] },
                  { label: "Passings", value: fmtCompact(hover.market.passings) },
                  { label: "Penetration", value: fmtPct(hover.penetration) },
                  { label: "Fiber overlap", value: fmtPct(hover.market.fiber_overlap_pct, 0) },
                  { label: "Opportunity score", value: Math.round(hover.score) },
                ]}
              />
            </div>
          )}
        </div>
        <Legend items={TYPE_ORDER.map((t) => ({ label: MARKET_TYPE_LABEL[t], color: t === "low-potential" ? "#64748B" : TYPE_STYLE[t].fill, outline: t === "low-potential" }))} />
        <div className="mt-auto pt-4">
          <div className="label-caps mb-1.5">Top opportunities in scope</div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {[...scores].sort((x, y) => y.score - x.score).slice(0, 4).map((s) => (
              <button key={s.market.id} onClick={() => onSelect(s.market.id)} className={cn("rounded-lg border px-2.5 py-2 text-left hover:border-slate-300", selected === s.market.id ? "border-navy bg-navy-50" : "border-line")}>
                <div className="truncate text-[12px] font-semibold">{s.market.name}</div>
                <div className="text-[10.5px] text-ink-muted">score <b className="text-ink num">{Math.round(s.score)}</b> · {fmtPct(s.penetration, 0)} pen.</div>
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
function ZipDrill({ marketId, className }: { marketId: string; className?: string }) {
  const m = marketById(marketId);
  const clusters = ZIP_CLUSTERS.filter((z) => z.market_id === marketId);
  const [zid, setZid] = React.useState<string>(clusters[0]?.id);
  React.useEffect(() => setZid(clusters[0]?.id), [marketId]); // eslint-disable-line react-hooks/exhaustive-deps
  const z = clusters.find((c) => c.id === zid) ?? clusters[0];
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title={`ZIP clusters · ${m.name}`} subtitle={`${m.region} · ${clusters.length} clusters`} />
      <CardContent className="flex flex-1 flex-col space-y-3">
        <div className="grid grid-cols-3 gap-1.5">
          {clusters.map((c) => {
            const st = TYPE_STYLE[c.market_type];
            return (
              <button
                key={c.id}
                onClick={() => setZid(c.id)}
                className={cn("rounded-md border-2 px-2 py-1.5 text-left", z?.id === c.id && "ring-2 ring-amber ring-offset-1")}
                style={{ background: st.fill, borderColor: st.stroke, color: st.text }}
              >
                <div className="truncate text-[11.5px] font-semibold">{c.name}</div>
                <div className="text-[10.5px] opacity-85 num">{fmtCompact(c.passings)} · {fmtPct(c.penetration, 0)} pen.</div>
              </button>
            );
          })}
        </div>
        {z && <ClusterPanel z={z} avg={m.internet_customers / m.passings} />}
      </CardContent>
    </Card>
  );
}

function ClusterPanel({ z, avg }: { z: ZipCluster; avg: number }) {
  const comps = COMPETITORS.filter((c) => z.competitor_ids.includes(c.id));
  const price = lowestCompetitorPrice(z.competitor_ids);
  const boxes: { label: string; value: React.ReactNode; sub?: string; tone?: string }[] = [
    { label: "Passings", value: fmtNum(z.passings), sub: "homes we can serve" },
    { label: "Penetration", value: fmtPct(z.penetration), sub: `market average ${fmtPct(avg, 0)}`, tone: z.penetration < avg ? "text-amber-600" : "text-teal-700" },
    { label: "Not yet customers", value: fmtNum(Math.round(z.passings * (1 - z.penetration))), sub: "room to grow" },
    { label: "New movers (90 days)", value: fmtNum(z.new_movers_90d), sub: "moved in recently" },
    { label: "Fiber rival", value: z.fiber_available ? comps.filter((c) => c.type === "fiber").map((c) => c.name).join(", ") || "Yes" : "None", sub: z.fiveg_available ? "5G home Internet also present" : "no 5G home Internet" },
    { label: "Lowest rival price", value: price ? `$${price}/mo` : "–", sub: "intro price" },
  ];
  return (
    <div className="flex flex-1 flex-col rounded-lg border border-line bg-page/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12.5px] font-semibold">{z.name}</div>
        <span className="text-[10.5px] text-ink-muted">ZIPs {z.zip_codes.slice(0, 3).join(", ")}{z.zip_codes.length > 3 ? "…" : ""}</span>
      </div>
      <div className="mt-2 grid flex-1 grid-cols-2 gap-2">
        {boxes.map((b) => (
          <div key={b.label} className="flex flex-col justify-center rounded-lg border border-line bg-white px-3 py-2">
            <div className="label-caps">{b.label}</div>
            <div className={cn("mt-0.5 text-[16px] font-semibold leading-tight num", b.tone)}>{b.value}</div>
            {b.sub && <div className="text-[10.5px] text-ink-muted">{b.sub}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Recommended promotions by ZIP cluster: chosen from historical campaigns, sized with the simulation model
// ---------------------------------------------------------------------------
interface ClusterRec {
  z: ZipCluster;
  plan: ReturnType<typeof planById>;
  offer: ReturnType<typeof mechanicById>;
  campaigns: number;
  roi: number;
  cost: number;
  uplift: number;
  spend: number;
  weeks: number;
  alts: { name: string; roi: number; campaigns: number }[];
}

const headroomOf = (z: ZipCluster) => z.passings * (1 - z.penetration);

/**
 * Recommendation for each ZIP cluster from completed campaigns only. The best promotion (offer) is the one with the
 * highest ROI in the same kind of market, paired with the plan it has run on most. Its expected uplift and spend are the typical past result per ZIP
 * cluster covered, scaled by this cluster's homes not yet customers relative to the clusters it ran in.
 */
function recommend(marketId: string): ClusterRec[] {
  const usedOffers = new Set<string>();
  const clusters = ZIP_CLUSTERS.filter((z) => z.market_id === marketId).sort((a, b) => headroomOf(b) - headroomOf(a));
  const rank = (pool: typeof COMPLETED) =>
    Object.values(groupBy(pool, (c) => c.mechanic_id))
      .map((cs) => ({ key: cs[0].mechanic_id, cs, s: summarizeCampaigns(cs) }))
      .filter((x) => x.s.incremental > 0)
      .sort((a, b) => b.s.aggregateRoi - a.s.aggregateRoi);
  const all = rank(COMPLETED.filter((c) => c.actual));
  return clusters.map((z) => {
    const same = rank(COMPLETED.filter((c) => c.actual && marketById(c.market_id).market_type === z.market_type));
    // Best promotion for this kind of market; spread across clusters so each ZIP area gets a different promotion where history allows.
    const ranked = [...same, ...all.filter((x) => !same.some((y) => y.key === x.key))];
    const best = ranked.find((x) => !usedOffers.has(x.key)) ?? ranked[0];
    usedOffers.add(best.key);
    const per = best.s.metrics.map((m) => {
      const ids = m.campaign.zip_cluster_ids.length ? m.campaign.zip_cluster_ids : [z.id];
      const cl = ZIP_CLUSTERS.filter((x) => ids.includes(x.id));
      const avgHead = cl.length ? sum(cl.map(headroomOf)) / cl.length : headroomOf(z);
      const f = Math.min(2.5, Math.max(0.4, headroomOf(z) / Math.max(1, avgHead)));
      return { uplift: (m.incremental / ids.length) * f, spend: (m.investment / ids.length) * f, weeks: m.campaign.weeks };
    });
    const c0 = best.cs[0];
    const planCount = new Map<string, number>();
    best.cs.forEach((c) => planCount.set(c.plan_id, (planCount.get(c.plan_id) ?? 0) + 1));
    const topPlan = [...planCount.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return {
      z,
      plan: planById(topPlan),
      offer: mechanicById(c0.mechanic_id),
      campaigns: best.cs.length,
      roi: best.s.aggregateRoi,
      cost: best.s.investment / best.s.incremental,
      uplift: sum(per.map((x) => x.uplift)) / per.length,
      spend: sum(per.map((x) => x.spend)) / per.length,
      weeks: Math.round(sum(per.map((x) => x.weeks)) / per.length),
      alts: [],
    };
  });
}

const selectCls = "h-7 rounded-md border border-line bg-white px-2 text-[12px] text-ink";

function ZipRecommendations({ marketId, className }: { marketId: string; className?: string }) {
  const m = marketById(marketId);
  const all = React.useMemo(() => recommend(marketId), [marketId]);
  const [pick, setPick] = React.useState<string | null>(null);
  const [offerF, setOfferF] = React.useState("all");
  React.useEffect(() => { setOfferF("all"); setPick(null); }, [marketId]);
  const offers = Array.from(new Map(all.map((r) => [r.offer.id, r.offer.name])).entries());
  const recs = all.filter((r) => offerF === "all" || r.offer.id === offerF).sort((a, b) => b.uplift - a.uplift);
  const sel = recs.find((r) => r.z.id === pick) ?? recs[0];
  const axis = { fontSize: 11, fill: "#5B6678" };
  const ClusterTick = (props: { x?: number; y?: number; payload?: { value: string; index: number } }) => {
    const { x = 0, y = 0, payload } = props;
    const d = recs[payload?.index ?? 0];
    if (!d) return <g />;
    const nm = d.z.name.length > 14 ? d.z.name.slice(0, 13) + "…" : d.z.name;
    return (
      <g transform={`translate(${x},${y})`}>
        <text y={14} textAnchor="middle" fontSize={10} fill="#5B6678">{nm}</text>
        <text y={30} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="#0E2459">ROI {Math.round(d.roi * 100)}%</text>
      </g>
    );
  };
  const rows = recs.map((r) => ({ id: r.z.id, tick: r.z.id, name: r.z.name, plan: r.plan.name, offer: r.offer.name, uplift: Math.round(r.uplift), cost: Math.round(r.cost), spend: r.spend, roi: r.roi, roiPct: Math.round(r.roi * 100) }));
  return (
    <Card className={className}>
      <CardHeader
        title={`AI recommended promotions · ${m.name}`}
        subtitle="Select a ZIP cluster (or its bar) to see the detail"
      />
      <CardContent>
        <div className="mb-3 flex flex-wrap items-center gap-3 text-[12px]">
          <label className="flex items-center gap-1.5 text-ink-muted">Promotion
            <select className={selectCls} value={offerF} onChange={(e) => { setOfferF(e.target.value); setPick(null); }}>
              <option value="all">All promotions</option>
              {offers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>
        {!sel ? (
          <EmptyState text="No ZIP clusters match these filters." />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <div className="space-y-1.5">
              {recs.map((r) => {
                const on = r.z.id === sel.z.id;
                return (
                  <button
                    key={r.z.id}
                    type="button"
                    onClick={() => setPick(r.z.id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left transition ${on ? "border-teal bg-teal/5 ring-1 ring-teal/40" : "border-line bg-white hover:bg-page"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate text-[12.5px] font-semibold">{r.z.name}</div>
                      <div className="text-[11px] text-ink-muted num">ZIPs {r.z.zip_codes.slice(0, 2).join(", ")}{r.z.zip_codes.length > 2 ? "…" : ""}</div>
                    </div>
                    <div className="mt-0.5 text-[12px]">
                      <span className="font-semibold text-teal-700">{r.offer.name}</span>
                      <span className="text-ink-muted"> · {r.plan.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-line bg-page/40 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[14px] font-semibold">{sel.z.name} · {sel.offer.name}</div>
                  <div className="text-[11.5px] text-ink-muted">
                    {sel.offer.name} on {sel.plan.name} ({fmtUSD(sel.plan.year1_price)}/mo Year-1) · {sel.weeks}-week campaign · ZIPs {sel.z.zip_codes.join(", ")}
                  </div>
                </div>
                <Badge variant="outline">{MARKET_TYPE_LABEL[sel.z.market_type]}</Badge>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Expected uplift", `+${fmtNum(Math.round(sel.uplift))}`, "connections"],
                  ["Est. spend", fmtUSD(sel.spend), `${fmtUSDFull(sel.cost)} per connection`],
                  ["Expected ROI", fmtPct(sel.roi, 0), `from ${sel.campaigns} past ${sel.campaigns === 1 ? "campaign" : "campaigns"}`],
                  ["Not yet customers", fmtCompact(Math.round(headroomOf(sel.z))), `${fmtPct(sel.z.penetration, 0)} penetration`],
                ].map(([l, v, n]) => (
                  <div key={l} className="rounded-md bg-white px-2 py-1.5 ring-1 ring-line">
                    <div className="label-caps">{l}</div>
                    <div className="text-[15px] font-semibold num">{v}</div>
                    <div className="text-[10.5px] text-ink-muted">{n}</div>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <div className="text-[12px] font-semibold">Expected uplift and cost per connection (ROI under each cluster)</div>
                <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                  <span className="flex items-center gap-1"><span className="inline-block size-2.5 rounded-sm bg-teal" />Uplift</span>
                  <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-3 bg-amber-500" />Cost per connection</span>
                  
                </div>
              </div>
              <div style={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={rows} margin={{ top: 16, right: 4, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="#E5E9F0" />
                    <XAxis dataKey="tick" tick={<ClusterTick />} axisLine={false} tickLine={false} interval={0} height={52} />
                    <YAxis yAxisId="l" tick={axis} axisLine={false} tickLine={false} width={40} domain={[0, (max: number) => Math.ceil(max * 1.15)]} />
                    <YAxis yAxisId="r" orientation="right" tick={axis} axisLine={false} tickLine={false} width={44} domain={[0, (max: number) => Math.ceil(max * 1.15)]} tickFormatter={(v: number) => `$${v}`} />
                    <Tooltip
                      cursor={{ fill: "rgba(14,36,89,0.04)" }}
                      content={({ active, payload }) => {
                        const d = active && payload?.[0]?.payload;
                        if (!d) return null;
                        return (
                          <div className="rounded-md border border-line bg-white px-2.5 py-1.5 text-[11.5px] shadow">
                            <div className="font-semibold">{d.name}</div>
                            <div>{d.offer} · {d.plan}</div>
                            <div className="num">Uplift +{fmtNum(d.uplift)} · Spend {fmtUSD(d.spend)}</div>
                            <div className="num">Cost ${fmtNum(d.cost)} per connection · Expected ROI {fmtPct(d.roi, 0)}</div>
                          </div>
                        );
                      }}
                    />
                    <Bar yAxisId="l" dataKey="uplift" fillOpacity={0.75} radius={[4, 4, 0, 0]} barSize={34} cursor="pointer" animationDuration={900} onClick={(d: { id: string }) => setPick(d.id)}>
                      {rows.map((d) => (
                        <Cell key={d.id} fill={d.id === sel.z.id ? "#0F9D8A" : "#9AD6CC"} />
                      ))}
                      <LabelList dataKey="uplift" position="insideBottom" offset={6} formatter={(v: number) => `+${fmtNum(v)}`} style={{ ...axis, fill: "#0B4F46", fontWeight: 600 }} />
                    </Bar>
                    <Line yAxisId="r" type="monotone" dataKey="cost" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} animationDuration={1200}>
                      <LabelList dataKey="cost" position="top" offset={8} formatter={(v: number) => `$${v}`} style={{ ...axis, fill: "#B45309", fontWeight: 600, stroke: "#fff", strokeWidth: 3, paintOrder: "stroke" }} />
                    </Line>
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 text-[11px] leading-snug text-ink-muted">
                <b className="text-ink">Why:</b> in {MARKET_TYPE_LABEL[sel.z.market_type].toLowerCase()} markets this promotion returned about {fmtPct(sel.roi, 0)} ROI in past campaigns, which is the expected ROI here.
                {sel.z.fiber_available ? " A fiber rival is present." : ""}{sel.z.new_movers_90d > 0 ? ` ${fmtNum(sel.z.new_movers_90d)} new movers in the last 90 days.` : ""}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const COL_INFO: Record<string, string> = {
  Penetration: "Share of the homes Spectrum can serve that already take Spectrum Internet. Lower means more room to grow.",
  "Fiber overlap": "Share of serviceable homes where a fiber rival can also connect. Higher means tougher switching decisions.",
  Rivals: "Competing providers that sell home Internet in this market (fiber, 5G home Internet, satellite).",
  "Lowest rival price": "Cheapest introductory monthly price among rivals in the market. Red means it is below what Spectrum Internet 500 costs after the first year.",
};

function ColHead({ label, align = "left" }: { label: string; align?: "left" | "right" }) {
  return (
    <th className="th">
      <span className="group/info relative inline-flex items-center gap-1">
        {label}
        <Info className="size-3 text-ink-faint group-hover/info:text-ink-muted" aria-label={`About ${label}`} />
        <span role="tooltip" className={cn("pointer-events-none absolute top-5 z-40 hidden w-60 rounded-md border border-line bg-white p-2.5 text-left text-[11.5px] font-normal normal-case tracking-normal text-ink shadow-lg group-hover/info:block", align === "left" ? "left-0" : "right-0")}>
          {COL_INFO[label]}
        </span>
      </span>
    </th>
  );
}

/** Spectrum entry price vs the cheapest rival in each market, with penetration. Click a row for detail. */
function CompetitiveLandscape({ scores }: { scores: MO[] }) {
  const ours = planById("internet-500").list_price;
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = scores.find((s) => s.market.id === openId)?.market;
  const rivals = open ? COMPETITORS.filter((c) => open.competitor_ids.includes(c.id)) : [];
  const low = open ? lowestCompetitorPrice(open.competitor_ids) : null;
  return (
    <Card>
      <CardHeader title="Competitive landscape" subtitle={`Rival entry price vs Spectrum Internet 500 at ${fmtUSD(ours)}/mo after the 12-month ${fmtUSD(planById("internet-500").year1_price)} promo. Click a market for details`} />
      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead className="border-y border-line bg-page/60">
            <tr>
              <th className="th">Market</th>
              <ColHead label="Penetration" />
              <ColHead label="Fiber overlap" />
              <ColHead label="Rivals" />
              <ColHead label="Lowest rival price" align="right" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {scores.map(({ market: m }) => {
              const lp = lowestCompetitorPrice(m.competitor_ids);
              return (
                <tr key={m.id} className="cursor-pointer hover:bg-page/60" onClick={() => setOpenId(m.id)}>
                  <td className="td font-semibold">{m.name}</td>
                  <td className="td num">{fmtPct(m.internet_customers / m.passings)}</td>
                  <td className="td num">{fmtPct(m.fiber_overlap_pct, 0)}</td>
                  <td className="td">{COMPETITORS.filter((c) => m.competitor_ids.includes(c.id)).map((c) => c.name).join(", ") || "None"}</td>
                  <td className={cn("td num", lp !== null && lp < ours && "text-danger font-semibold")}>{lp !== null ? `${fmtUSD(lp)}/mo` : "n/a"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        {open && (
          <DialogContent className="max-w-[560px] p-6">
            <DialogTitle>{open.name}, {open.state}</DialogTitle>
            <DialogDescription>{open.region} region · {MARKET_TYPE_LABEL[open.market_type]} market</DialogDescription>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Homes we can serve", fmtCompact(open.passings)],
                ["Penetration", fmtPct(open.internet_customers / open.passings)],
                ["Fiber overlap", fmtPct(open.fiber_overlap_pct, 0)],
                ["New movers (90d)", fmtCompact(open.new_movers_90d)],
              ].map(([l, v]) => (
                <div key={l} className="rounded-md bg-page/60 px-2.5 py-2 ring-1 ring-line">
                  <div className="label-caps !text-[10px]">{l}</div>
                  <div className="text-[15px] font-semibold num">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-[12px] font-semibold">Rivals in this market</div>
            <table className="mt-1 w-full text-[12px]">
              <thead className="text-left text-ink-muted"><tr><th className="py-1 font-medium">Provider</th><th className="py-1 font-medium">Type</th><th className="py-1 font-medium">Top speed</th><th className="py-1 font-medium">Price lock</th><th className="py-1 text-right font-medium">Price</th></tr></thead>
              <tbody className="divide-y divide-line">
                {rivals.map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 font-semibold">{c.name}</td>
                    <td className="py-1.5">{COMPETITOR_TYPE_LABEL[c.type]}</td>
                    <td className="py-1.5 num">{c.top_speed}</td>
                    <td className="py-1.5">{c.price_lock_years ? `${c.price_lock_years} years` : c.price_lock_years === 0 ? "Flat pricing" : "Price lock"}</td>
                    <td className={cn("py-1.5 text-right num", c.intro_price < ours && "font-semibold text-danger")}>{fmtUSD(c.intro_price)}/mo</td>
                  </tr>
                ))}
                {rivals.length === 0 && <tr><td colSpan={5} className="py-2 text-ink-muted">No rivals recorded.</td></tr>}
              </tbody>
            </table>
            <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-[12px] text-teal-700">
              {low !== null && low < ours
                ? `The cheapest rival is ${fmtUSD(ours - low)}/mo below Spectrum Internet 500 once its Year-1 promo ends. Lead with the 2-year Price Guarantee bundle or a faster plan rather than a deeper Year-1 discount.`
                : "No rival is below Spectrum Internet 500's standard price here, so there is room to win new connections without deep discounting."}
            </p>
          </DialogContent>
        )}
      </Dialog>
    </Card>
  );
}
