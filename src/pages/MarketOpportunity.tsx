import * as React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/select";
import { ChartTooltip, EmptyState, KpiCard, KpiRow, Legend } from "@/components/shared";
import { COMPETITORS, MARKET_TYPE_LABEL, MARKETS, ZIP_CLUSTERS, lowestCompetitorPrice, marketById } from "@/data";
import type { MarketType, ZipCluster } from "@/data/types";
import { fmtCompact, fmtNum, fmtPct } from "@/lib/format";
import { marketTotals, type Approach, type MarketOpportunity as MO } from "@/lib/kpis";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { MARKET_SCORES, useFilteredMarkets } from "@/state/selectors";

const TYPE_STYLE: Record<MarketType, { fill: string; stroke: string; text: string }> = {
  "high-demand": { fill: "#0E2459", stroke: "#0E2459", text: "#FFFFFF" },
  "strong-competitor": { fill: "#1FA98A", stroke: "#1FA98A", text: "#FFFFFF" },
  "low-competition": { fill: "#B9D3C7", stroke: "#8FB5A3", text: "#1A1A1A" },
  "low-potential": { fill: "#FFFFFF", stroke: "#64748B", text: "#1A1A1A" },
};
const TYPE_ORDER: MarketType[] = ["high-demand", "strong-competitor", "low-competition", "low-potential"];
const APPROACH_STYLE: Record<Approach, { badge: "navy" | "teal" | "neutral" | "outline"; color: string }> = {
  "Acquisition push": { badge: "navy", color: "#0E2459" },
  "Targeted competitive offer": { badge: "teal", color: "#1FA98A" },
  "Standard offer": { badge: "neutral", color: "#94A3B8" },
  "Little or no spend": { badge: "outline", color: "#D6DCE3" },
};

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
        <KpiCard label="New-mover households (90 days)" kpi="New-mover capture rate" value={fmtCompact(totals.newMovers)} sub="moved into serviceable addresses" />
      </KpiRow>

      {scores.length === 0 ? (
        <EmptyState text="No markets match the current filters." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <MarketMap className="xl:col-span-7" scores={scores} selected={selected} onSelect={setSelected} />
            <ZipDrill className="xl:col-span-5" marketId={selected} />
          </div>
          <OpportunityTable scores={scores} selected={selected} onSelect={setSelected} />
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
                title={`${hover.market.name} · ${hover.market.footprint}`}
                rows={[
                  { label: "Type", value: MARKET_TYPE_LABEL[hover.market.market_type] },
                  { label: "Passings", value: fmtCompact(hover.market.passings) },
                  { label: "Penetration", value: fmtPct(hover.penetration) },
                  { label: "Homes with fiber rival", value: fmtPct(hover.market.fiber_overlap_pct, 0) },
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
                <div className="truncate text-[13px] font-semibold">{s.market.name}</div>
                <div className="text-[11.5px] text-ink-muted">{fmtPct(s.penetration, 0)} penetration</div>
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Local competitor intelligence for the selected market
// ---------------------------------------------------------------------------
const OUR_INTRO_PRICE = 40; // Internet 500 Year-1 price
function CompetitorModal({ marketId, score, onClose }: { marketId: string | null; score?: MO; onClose: () => void }) {
  const m = marketId ? marketById(marketId) : null;
  const comps = m ? COMPETITORS.filter((c) => m.competitor_ids.includes(c.id)).sort((a, b) => a.intro_price - b.intro_price) : [];
  return (
    <Dialog open={!!m} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="top-1/2 max-w-[720px] -translate-y-1/2">
        <div className="border-b border-line px-6 pt-5 pb-3.5 pr-12">
          <DialogTitle>{m?.name} · Local competitors</DialogTitle>
          <DialogDescription className="mt-0.5">Rival technology, intro price and speed. Offers should respond to what households can buy next door.</DialogDescription>
        </div>
        <div className="space-y-4 px-6 py-5">
          {m && score && (
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "Penetration", value: fmtPct(score.penetration) },
                { label: "Homes with fiber rival", value: fmtPct(m.fiber_overlap_pct, 0) },
                { label: "5G home Internet", value: m.has_5g_home ? "Available" : "None" },
              ].map((k) => (
                <div key={k.label} className="rounded-lg border border-line bg-page/40 p-3">
                  <div className="label-caps">{k.label}</div>
                  <div className="mt-1 text-[17px] font-semibold num">{k.value}</div>
                </div>
              ))}
            </div>
          )}
          {comps.length === 0 ? (
            <EmptyState text="No tracked rivals in this market." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[460px] text-[13px]">
                <thead className="border-b border-line bg-page/60"><tr><th className="th">Rival</th><th className="th">Technology</th><th className="th text-right">Intro price</th><th className="th text-right">vs Spectrum ${OUR_INTRO_PRICE}</th><th className="th text-right">Top speed</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {comps.map((c) => {
                    const d = c.intro_price - OUR_INTRO_PRICE;
                    return (
                      <tr key={c.id}>
                        <td className="td !py-2"><div className="font-semibold">{c.name}</div><div className="text-[11.5px] text-ink-muted">{c.profile}</div></td>
                        <td className="td !py-2"><Badge variant={c.type === "fiber" ? "navy" : c.type === "5g-home" ? "teal" : "neutral"}>{c.type === "fiber" ? "Fiber" : c.type === "5g-home" ? "5G home" : "Satellite"}</Badge></td>
                        <td className="td !py-2 text-right num">${c.intro_price}/mo</td>
                        <td className={cn("td !py-2 text-right font-semibold num", d < 0 ? "text-danger" : "text-teal-700")}>{d < 0 ? `-$${-d} cheaper` : `+$${d}`}</td>
                        <td className="td !py-2 text-right num">{c.top_speed}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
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
      <CardHeader title={`ZIP clusters · ${m.name}`} subtitle={`${m.region} · ${m.footprint} footprint · ${clusters.length} clusters`} />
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
                <div className="truncate text-[12.5px] font-semibold">{c.name}</div>
                <div className="text-[11.5px] opacity-85 num">{fmtCompact(c.passings)} · {fmtPct(c.penetration, 0)} pen.</div>
              </button>
            );
          })}
        </div>
        {z && <ClusterPanel z={z} />}
      </CardContent>
    </Card>
  );
}

function ClusterPanel({ z }: { z: ZipCluster }) {
  const comps = COMPETITORS.filter((c) => z.competitor_ids.includes(c.id));
  const price = lowestCompetitorPrice(z.competitor_ids);
  const rows: [string, React.ReactNode][] = [
    ["Passings", fmtNum(z.passings)],
    ["Penetration", fmtPct(z.penetration)],
    ["Fiber", z.fiber_available ? comps.filter((c) => c.type === "fiber").map((c) => c.name).join(", ") || "Yes" : "None"],
    ["5G home Internet", z.fiveg_available ? "AirLink 5G" : "None"],
    ["Lowest rival intro price", price ? `$${price}/mo` : "–"],
    ["New movers (90 days)", fmtNum(z.new_movers_90d)],
  ];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13.5px] font-semibold">{z.name}</div>
        <span className="text-[11.5px] text-ink-muted">ZIPs {z.zip_codes.slice(0, 3).join(", ")}{z.zip_codes.length > 3 ? "…" : ""}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-md border border-line bg-page/40 px-2.5 py-1.5">
            <div className="label-caps">{k}</div>
            <div className="text-[14px] font-semibold num">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

type SortBy = "score" | "room" | "movers";
function OpportunityTable({ scores, selected, onSelect, className }: { scores: MO[]; selected: string; onSelect: (id: string) => void; className?: string }) {
  const [sortBy, setSortBy] = React.useState<SortBy>("score");
  const [detail, setDetail] = React.useState<string | null>(null);
  const key = (s: MO) => (sortBy === "score" ? s.score : sortBy === "room" ? 1 - s.penetration : s.market.new_movers_90d);
  const sorted = [...scores].sort((a, b) => key(b) - key(a)).map((s) => ({ s }));
  return (
    <Card className={className}>
      <CardHeader
        title={<span className="flex items-center gap-1.5">Market opportunity</span>}
        subtitle="Click a market to see its local competitors"
        right={<Segmented value={sortBy} onChange={setSortBy} options={[{ value: "score", label: "Best opportunity" }, { value: "room", label: "Most room to grow" }, { value: "movers", label: "Most new movers" }]} />}
      />
      <table className="w-full table-fixed text-[13px]">
        <thead className="border-y border-line bg-page/60">
          <tr>
            <th className="th">Market · homes we can serve</th>
            <th className="th">Penetration</th>
            <th className="th">Competition</th>
            <th className="th">Recommended approach</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sorted.map(({ s }) => (
            <tr key={s.market.id} className={cn("cursor-pointer hover:bg-page/50", selected === s.market.id && "bg-navy-50")} onClick={() => { onSelect(s.market.id); setDetail(s.market.id); }}>
              <td className="td !py-2">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: TYPE_STYLE[s.market.market_type].fill, border: `1.5px solid ${TYPE_STYLE[s.market.market_type].stroke}` }} />
                  <span className="whitespace-nowrap font-semibold">{s.market.name}</span>
                  <span className="text-[11.5px] text-ink-muted">{fmtCompact(s.market.passings)} homes</span>
                </div>
              </td>
              <td className="td !py-2 num">{fmtPct(s.penetration)}</td>
              <td className="td !py-2 text-[12.5px]">
                {fmtPct(s.market.fiber_overlap_pct, 0)} of homes have a fiber rival{s.market.has_5g_home ? " · 5G" : ""}
                <span className="text-ink-muted">{s.lowestCompetitorPrice ? ` · $${s.lowestCompetitorPrice}` : ""}</span>
              </td>
              <td className="td !py-2"><Badge variant={APPROACH_STYLE[s.approach].badge}>{s.approach}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
      <CompetitorModal marketId={detail} score={scores.find((x) => x.market.id === detail)} onClose={() => setDetail(null)} />
    </Card>
  );
}
