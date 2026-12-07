import * as React from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, Segmented } from "@/components/ui/select";
import { COLORS, EmptyState, KpiCard, KpiInfo, KpiRow, delta } from "@/components/shared";
import { PortfolioModal } from "@/components/PortfolioModal";
import { BroadbandPlanIntelligence } from "@/components/BroadbandPlanIntelligence";
import { AcquisitionFunnel, ConversionByMarket } from "@/components/PostEventInsightCharts";
import { MARKETS, MECHANICS, SEGMENTS } from "@/data";
import type { Campaign } from "@/data/types";
import { POST_EVENT_FILTERS, type Filters } from "@/lib/filters";
import { fmtNum, fmtPct, fmtUSD, fmtUSDFull } from "@/lib/format";
import { summarizeCampaigns, type PortfolioSummary } from "@/lib/kpis";
import { cn, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { LEVEL_LABEL, analyticsOmitting, breakdown, useAnalytics, type Level } from "@/state/selectors";

const roiClass = (roi: number) => (roi >= 0.5 ? "text-teal-700" : roi >= 0.15 ? "text-amber-600" : "text-danger");
const wasted = (x: PortfolioSummary) => sum(x.metrics.map((m) => m.investment * m.leakage));

type WfLevel = "market" | "campaign" | "segment" | "mechanic";
export interface WfState { level: WfLevel; item: string; promo: string }
const WF_DEFAULT: WfState = { level: "market", item: "all", promo: "all" };

/** The "Where the return comes from" view starts on whatever the filters have narrowed the data to. */
function wfFromFilters(f: Filters, campaigns: Campaign[]): WfState {
  const has = (level: WfLevel, id: string) => campaigns.some((c) => (level === "market" ? c.market_id : level === "campaign" ? c.id : level === "segment" ? c.segment_id : c.mechanic_id) === id);
  if (f.campaigns.length === 1 && has("campaign", f.campaigns[0])) return { level: "campaign", item: f.campaigns[0], promo: "all" };
  if (f.markets.length === 1 && has("market", f.markets[0])) return { level: "market", item: f.markets[0], promo: "all" };
  if (f.mechanics.length === 1 && has("mechanic", f.mechanics[0])) return { level: "mechanic", item: f.mechanics[0], promo: "all" };
  if (f.segments.length === 1 && has("segment", f.segments[0])) return { level: "segment", item: f.segments[0], promo: "all" };
  return WF_DEFAULT;
}

export default function PostEventAnalytics() {
  const { fy, filters } = useApp();
  const a = useAnalytics();
  const { summary: s, prev: p, campaigns } = a;
  const [modalOpen, setModalOpen] = React.useState(false);
  const [moreKpis, setMoreKpis] = React.useState(false);
  const [wf, setWf] = React.useState<WfState>(WF_DEFAULT);
  React.useEffect(() => setWf(wfFromFilters(filters, campaigns)), [a]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chart clicks zoom "Where the return comes from" to the clicked item and bring it into view.
  const focusOn = (level: WfLevel, item: string) => {
    setWf({ level, item, promo: "all" });
    document.getElementById("return-source")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <PageShell title="Post Event Analytics" subtitle={`Which broadband plans and promotional offers added connections · Jan – Jun ${fy} vs ${fy - 1}`} showFy filterScope={POST_EVENT_FILTERS}>
      <section aria-label="Key results" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold">Key results</h2>
          </div>
          <Button variant="outline" size="sm" onClick={() => setModalOpen(true)}>
            <LayoutGrid /> Campaign portfolio analysis
          </Button>
        </div>
        <KpiRow>
          <KpiCard label="Incremental broadband connections" kpi="Incremental connects" value={fmtNum(s.incremental)} delta={delta(s.incremental, p.incremental, { mode: "rel", digits: 0 })} />
          <KpiCard label="Return on promo spend" kpi="Return on promo spend" value={fmtPct(s.aggregateRoi)} delta={delta(s.aggregateRoi, p.aggregateRoi, { mode: "pp" })} sub={`profit on ${fmtUSD(s.investment)} spent`} />
          <KpiCard label="Cost per new customer" kpi="Cost per new customer" value={fmtUSDFull(s.cpic)} delta={delta(s.cpic, p.cpic, { mode: "rel", better: "down" })} sub="promo spend ÷ new customers · lower is better" />
          <KpiCard label="Value per customer (2 years)" kpi="Value per customer (2 years)" infoAlign="right" value={fmtUSDFull(s.value24m)} delta={delta(s.value24m, p.value24m, { mode: "rel" })} sub="expected revenue over 24 months" />
        </KpiRow>
        {moreKpis && (
        <KpiRow>
          <KpiCard size="sm" label="Leads that ordered" kpi="Leads that ordered" value={fmtPct(s.conversion)} delta={delta(s.conversion, p.conversion, { mode: "pp" })} sub="target 30%" />
          <KpiCard size="sm" label="Also took Mobile" kpi="Also took Mobile" value={fmtPct(s.attach, 0)} delta={delta(s.attach, p.attach, { mode: "pp" })} sub="new customers with a Mobile line" />
          <KpiCard size="sm" label="Wasted discount spend" kpi="Wasted discount spend" value={fmtUSD(wasted(s))} delta={delta(wasted(s), wasted(p), { mode: "rel", better: "down", digits: 0 })} sub="on households that would have connected anyway" />
          <KpiCard size="sm" label="Share caused by promotion" kpi="Incrementality" infoAlign="right" value={fmtPct(s.incrementality, 0)} delta={delta(s.incrementality, p.incrementality, { mode: "pp" })} sub="of promo connections that would not have happened otherwise" />
        </KpiRow>
        )}
        <button type="button" onClick={() => setMoreKpis((v) => !v)} aria-expanded={moreKpis} className="flex items-center gap-1 text-[11.5px] font-semibold text-info hover:underline">
          {moreKpis ? "Hide other KPIs" : "Show other KPIs (4)"}
          <ChevronDown className={cn("size-3.5 transition-transform", moreKpis && "rotate-180")} />
        </button>
      </section>

      <BroadbandPlanIntelligence fy={fy} />

      {s.count === 0 ? (
        <EmptyState text="No completed campaigns match the current filters. Clear a filter to see results." />
      ) : (
        <>
        <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
          <AcquisitionFunnel className="xl:col-span-5" campaigns={campaigns} />
          <ConversionByMarket className="xl:col-span-7" campaigns={campaigns} onPick={(id) => focusOn("market", id)} />
        </div>
        <div id="return-source" className="grid scroll-mt-32 grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
          <ReturnSource className="xl:col-span-5" campaigns={campaigns} wf={wf} setWf={setWf} />
          <BreakdownTable className="xl:col-span-7" fy={fy} filters={filters} summary={s} wf={wf} onPick={(level, key) => setWf({ level, item: key, promo: "all" })} />
        </div>
        
        </>
      )}

      <PortfolioModal open={modalOpen} onOpenChange={setModalOpen} summary={s} campaignsCount={campaigns.length} fy={fy} />
    </PageShell>
  );
}

// ---------------------------------------------------------------------------
// 2. Where the return comes from (incrementality waterfall)
// ---------------------------------------------------------------------------
const WF_LEVELS: { value: WfLevel; label: string; all: string }[] = [
  { value: "market", label: "By market", all: "All markets" },
  { value: "campaign", label: "By campaign", all: "All campaigns" },
  { value: "mechanic", label: "By offer mechanic", all: "All offer mechanics" },
];
const keyOf = (c: Campaign, level: WfLevel) => (level === "market" ? c.market_id : level === "campaign" ? c.id : level === "segment" ? c.segment_id : c.mechanic_id);
const labelOf = (level: WfLevel, key: string, campaigns: Campaign[]) =>
  level === "market" ? MARKETS.find((m) => m.id === key)!.name : level === "segment" ? SEGMENTS.find((x) => x.id === key)!.name : level === "mechanic" ? MECHANICS.find((x) => x.id === key)!.name : campaigns.find((c) => c.id === key)?.name ?? key;

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v))));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v * 1.08) ?? v;
}

function ReturnSource({ campaigns, wf, setWf, className }: { campaigns: Campaign[]; wf: WfState; setWf: (w: WfState) => void; className?: string }) {
  const [unit, setUnit] = React.useState<"connects" | "value">("connects");
  const lv = WF_LEVELS.find((l) => l.value === wf.level)!;
  const keys = [...new Set(campaigns.map((c) => keyOf(c, wf.level)))];
  const itemOpts = keys.map((k) => ({ value: k, label: labelOf(wf.level, k, campaigns) })).sort((x, y) => x.label.localeCompare(y.label));
  const inItem = wf.item === "all" ? campaigns : campaigns.filter((c) => keyOf(c, wf.level) === wf.item);
  const shown = wf.promo === "all" ? inItem : inItem.filter((c) => c.id === wf.promo);
  const S = summarizeCampaigns(shown);
  const label = wf.promo !== "all" ? shown[0]?.name ?? "" : wf.item === "all" ? lv.all : labelOf(wf.level, wf.item, campaigns);
  const mult = unit === "value" ? S.value24m : 1;
  const fmt = (x: number) => (unit === "value" ? fmtUSD(x) : fmtNum(x));
  const bars = [
    { name: "Total promo connects", value: S.campaignConnects * mult, fill: "#0B1A2E" },
    { name: "Baseline", value: S.baseline * mult, fill: "url(#wf-grey)" },
    { name: "Uplift", value: S.incremental * mult, fill: "url(#wf-green)" },
  ];
  const max = niceMax(bars[0].value);
  const W = 480, H = 220, L = 46, R = 8, T = 18, B = 26;
  const pw = W - L - R, ph = H - T - B;
  const y = (v: number) => T + ph - (v / max) * ph;
  const col = pw / 3, bw = Math.min(70, col * 0.55);
  const cx = (i: number) => L + col * i + col / 2;

  return (
    <Card className={className}>
      <CardHeader
        title={<span className="flex items-center gap-1.5">Where the return comes from <KpiInfo name="Incrementality" /></span>}
        subtitle="Connects during the promotions, split into households who would have connected anyway (baseline) and the extra connects the promotion caused (uplift)"
      />
      <CardContent>
       <div className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Sel label="Level" value={wf.level} onChange={(v) => setWf({ level: v as WfLevel, item: "all", promo: "all" })} options={WF_LEVELS.map((l) => ({ value: l.value, label: l.label }))} />
          <Sel label={LEVEL_LABEL[wf.level]} value={wf.item} onChange={(v) => setWf({ ...wf, item: v, promo: "all" })} options={[{ value: "all", label: lv.all }, ...itemOpts]} />
          <Sel
            label="Promotion"
            value={wf.promo}
            disabled={wf.level === "campaign"}
            onChange={(v) => setWf({ ...wf, promo: v })}
            options={[{ value: "all", label: wf.level === "campaign" ? "—" : `All promotions (${inItem.length})` }, ...(wf.level === "campaign" ? [] : inItem.map((c) => ({ value: c.id, label: c.name })))]}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 text-[11px] text-ink-muted">
            <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-sidebar" />Total promo connects</span>
            <span className="flex items-center gap-1"><svg className="size-2.5"><rect width="10" height="10" fill="url(#wf-grey)" /></svg>Baseline</span>
            <span className="flex items-center gap-1"><svg className="size-2.5"><rect width="10" height="10" fill="url(#wf-green)" /></svg>Uplift</span>
          </div>
          <Segmented value={unit} onChange={setUnit} options={[{ value: "connects", label: "Connects" }, { value: "value", label: "Value $" }]} />
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-[640px]" role="img" aria-label={`${label}: total ${fmt(bars[0].value)}, baseline ${fmt(bars[1].value)}, uplift ${fmt(bars[2].value)}`}>
          <defs>
            <pattern id="wf-grey" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="#9AA6B8" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="#C9D1DC" strokeWidth="3" />
            </pattern>
            <pattern id="wf-green" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="#1FA98A" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="#6FD0B6" strokeWidth="3" />
            </pattern>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} stroke={COLORS.grid} />
              <text x={L - 6} y={y(max * f) + 3.5} textAnchor="end" fontSize={10} fill={COLORS.axis}>{fmt(max * f)}</text>
            </g>
          ))}
          <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="#B8C2D3" />
          <line x1={cx(0) + bw / 2} x2={cx(1) + bw / 2 + 10} y1={y(bars[0].value)} y2={y(bars[0].value)} stroke="#64748B" strokeDasharray="2 3" />
          <line x1={cx(1) + bw / 2} x2={cx(2) - bw / 2} y1={y(bars[1].value)} y2={y(bars[1].value)} stroke="#64748B" strokeDasharray="2 3" />
          {bars.map((b, i) => (
            <g key={b.name}>
              <rect x={cx(i) - bw / 2} y={y(b.value)} width={bw} height={Math.max(0, y(0) - y(b.value))} rx={3} fill={b.fill} />
              <text x={cx(i)} y={y(b.value) - 5} textAnchor="middle" fontSize={11} fontWeight={600} fill="#1A1A1A">{fmt(b.value)}</text>
              <text x={cx(i)} y={H - 8} textAnchor="middle" fontSize={10.5} fill={COLORS.axis}>{b.name}</text>
            </g>
          ))}
        </svg>

        <div className="space-y-1.5 rounded-lg bg-page/70 px-3.5 py-2.5 text-[11.5px] leading-snug text-ink-muted">
          <div className={cn(unit === "connects" && "text-ink")}>
            <b>Connects</b>: the number of new broadband customers who got connected (installed and working) during the promotion.
          </div>
          <div className={cn(unit === "value" && "text-ink")}>
            <b>Value $</b>: the same connects expressed in money, using the revenue we expect each new customer to bring in over 24 months.
          </div>
        </div>

       </div>
      </CardContent>
    </Card>
  );
}

function Sel({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) {
  return (
    <div className={cn("min-w-0", disabled && "opacity-45")}>
      <div className="label-caps mb-1">{label}</div>
      <div className={cn(disabled && "pointer-events-none")}>
        <NativeSelect ariaLabel={label} value={value} onChange={onChange} options={options} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Performance breakdown: markets only; click a market for its plan / offer / campaign detail
// ---------------------------------------------------------------------------
/** Which filter dimension corresponds to each breakdown level (channel has no filter). */
const LEVEL_FILTER: Partial<Record<Level, keyof Filters>> = { market: "markets", mechanic: "mechanics", campaign: "campaigns", payment: "payments" };
/** Breakdowns shown in the pop-up once a market is picked. */
const DETAIL_LEVELS: Level[] = ["plan", "mechanic", "campaign", "channel", "payment"];
const DETAIL_TITLE: Record<string, string> = { plan: "Broadband plans", mechanic: "Promotional offers", campaign: "Campaigns", channel: "Sales channels", payment: "Payment methods" };

function computeBreakdown(level: Level, fy: number, filters: Filters) {
  const filterKey = LEVEL_FILTER[level] ?? null;
  // Peers stay visible: this level's own filter is lifted, every other filter still applies.
  const ctx = analyticsOmitting(fy, filters, filterKey);
  return breakdown(level, ctx, { campaigns: ctx.prevCampaigns, summary: ctx.prev }, filterKey === "payments" ? [] : filters.payments, filters.payments);
}

function BreakdownTable({ fy, filters, wf, onPick, className }: { fy: number; filters: Filters; summary: PortfolioSummary; wf: WfState; onPick: (level: WfLevel, key: string) => void; className?: string }) {
  const [detail, setDetail] = React.useState<string | null>(null);
  const rows = React.useMemo(() => computeBreakdown("market", fy, filters), [fy, filters]);
  const sel = new Set(filters.markets);
  const sorted = [...rows.filter((r) => sel.has(r.key)), ...rows.filter((r) => !sel.has(r.key))];
  const totalNet = sum(rows.map((r) => r.net));

  return (
    <Card className={className}>
      <CardHeader title="Performance breakdown" subtitle="By market · click a market for its plans, offers, campaigns, channels and payment methods" />
      <div className="max-h-[470px] overflow-auto">
        <table className="w-full min-w-[560px] text-[12px]">
          <thead className="sticky top-0 z-10 border-y border-line bg-page">
            <tr>
              <th className="th">Market</th>
              <th className="th text-right">Spend</th>
              <th className="th text-right">Net adds</th>
              <th className="th text-right">ROI</th>
              <th className="th text-right">Cost / add</th>
              <th className="th w-[120px]">Share of net adds</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sorted.map((r) => {
              const isSel = sel.has(r.key);
              const sNet = totalNet ? r.net / totalNet : 0;
              return (
                <tr
                  key={r.key}
                  onClick={() => { onPick("market", r.key); setDetail(r.key); }}
                  className={cn("cursor-pointer hover:bg-page/60", isSel && "bg-teal-50/70 shadow-[inset_3px_0_0_#1FA98A]", !isSel && wf.level === "market" && wf.item === r.key && "bg-navy-50")}
                >
                  <td className="td !py-1.5">
                    <div className="font-semibold">{r.label}</div>
                    <div className="whitespace-nowrap text-[10.5px] text-ink-muted">{r.sub}</div>
                  </td>
                  <td className="td !py-1.5 text-right num">{fmtUSD(r.investment)}</td>
                  <td className="td !py-1.5 text-right num">{fmtNum(r.net)}</td>
                  <td className={cn("td !py-1.5 text-right font-semibold num", roiClass(r.roi))}>{fmtPct(r.roi)}</td>
                  <td className="td !py-1.5 text-right num">{fmtUSDFull(r.cpic)}</td>
                  <td className="td !py-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div className={cn("h-full rounded-full", isSel ? "bg-teal" : "bg-navy/60")} style={{ width: `${Math.min(100, sNet * 100)}%` }} /></div>
                      <span className="w-8 text-right text-[11px] num">{fmtPct(sNet, 0)}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <MarketDetailModal fy={fy} filters={filters} marketId={detail} onClose={() => setDetail(null)} />
    </Card>
  );
}

const ROI_TONE = {
  teal: { box: "border-teal/40 bg-teal-50", title: "text-teal-700", bar: "bg-teal" },
  blue: { box: "border-info/30 bg-info-50", title: "text-info-700", bar: "bg-info" },
  amber: { box: "border-amber/50 bg-amber-50", title: "text-amber-700", bar: "bg-amber" },
  red: { box: "border-danger/30 bg-danger-50", title: "text-danger-700", bar: "bg-danger" },
};
const roiTone = (roi: number) => ROI_TONE[roi > 0.3 ? "teal" : roi >= 0.15 ? "blue" : roi >= 0 ? "amber" : "red"];

/** Pop-up for one market: every breakdown is a collapsed name row; click to dive into the details. */
function MarketDetailModal({ fy, filters, marketId, onClose }: { fy: number; filters: Filters; marketId: string | null; onClose: () => void }) {
  const market = marketId ? MARKETS.find((m) => m.id === marketId) : null;
  // Every other filter still applies; only the market is pinned to the one that was clicked.
  const scoped = React.useMemo(() => ({ ...filters, markets: marketId ? [marketId] : [] }), [filters, marketId]);
  const sections = React.useMemo(() => (marketId ? DETAIL_LEVELS.map((l) => ({ level: l, rows: computeBreakdown(l, fy, scoped) })) : []), [fy, scoped, marketId]);
  const [open, setOpen] = React.useState<Set<Level>>(new Set());
  React.useEffect(() => setOpen(new Set()), [marketId]);
  const toggle = (l: Level) => setOpen((o) => { const n = new Set(o); if (n.has(l)) n.delete(l); else n.add(l); return n; });
  const total = React.useMemo(() => (marketId ? summarizeCampaigns(analyticsOmitting(fy, scoped, null).campaigns) : null), [fy, scoped, marketId]);

  return (
    <Dialog open={!!marketId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <div className="border-b border-line px-6 pt-5 pb-3.5">
          <DialogTitle>{market?.name ?? "Market"} · Performance Breakdown</DialogTitle>
          <DialogDescription className="mt-0.5">FY{fy} (Jan – Jun) · {total?.count ?? 0} campaigns</DialogDescription>
        </div>
        <div className="space-y-4 px-6 py-5">
          {total && (
            <div className="grid grid-cols-4 gap-2.5">
              {[
                { label: "Spend", value: fmtUSD(total.investment) },
                { label: "Net adds", value: fmtNum(total.net) },
                { label: "ROI", value: fmtPct(total.aggregateRoi), cls: roiClass(total.aggregateRoi) },
                { label: "Cost / add", value: fmtUSDFull(total.cpic) },
              ].map((k) => (
                <div key={k.label} className="rounded-lg border border-line bg-page/40 p-3">
                  <div className="label-caps">{k.label}</div>
                  <div className={cn("mt-1 text-[18px] font-semibold num", k.cls)}>{k.value}</div>
                </div>
              ))}
            </div>
          )}
          {sections.map(({ level, rows }) => {
            const totalNet = sum(rows.map((r) => r.net));
            return (
              <section key={level} aria-label={DETAIL_TITLE[level]} className="rounded-lg border border-line">
                <button type="button" onClick={() => toggle(level)} aria-expanded={open.has(level)} className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-page/60">
                  <span className="text-[12.5px] font-semibold">{DETAIL_TITLE[level]}</span>
                  <span className="flex items-center gap-2 text-[11px] text-ink-muted">
                    {rows.length} {rows.length === 1 ? "item" : "items"}
                    <ChevronDown className={cn("size-4 transition-transform", open.has(level) && "rotate-180")} />
                  </span>
                </button>
                {open.has(level) && (
                  <div className="border-t border-line px-3.5 py-3">
                    {rows.length === 0 ? (
                      <p className="text-[12px] text-ink-muted">No data for this market.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {rows.map((r) => {
                          const t = roiTone(r.roi);
                          const sNet = totalNet ? r.net / totalNet : 0;
                          return (
                            <div key={r.key} className={cn("rounded-lg border p-3", t.box)}>
                              <div className="flex items-start justify-between gap-2">
                                <span className={cn("min-w-0 truncate text-[12.5px] font-semibold", t.title)} title={r.label}>{r.label}</span>
                                <span className={cn("shrink-0 text-[15px] font-semibold num", t.title)}>{fmtPct(r.roi)}</span>
                              </div>
                              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                                <div className={cn("h-full rounded-full", t.bar)} style={{ width: `${Math.min(100, sNet * 100)}%` }} />
                              </div>
                              <div className={cn("mt-1.5 text-[11px] num", t.title)}>
                                {fmtNum(r.net)} net adds ({fmtPct(sNet, 0)}) · {fmtUSD(r.investment)} spend · {fmtUSDFull(r.cpic)}/add
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
