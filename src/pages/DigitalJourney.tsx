import * as React from "react";
import { Ban, RotateCcw, Gift, Lightbulb, LogOut, Megaphone, ShieldOff, Smartphone, Target } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { NativeSelect, Segmented } from "@/components/ui/select";
import { KpiCard, KpiInfo, KpiRow, Legend, ProgressBar } from "@/components/shared";
import { FUNNEL, APP_TODAY, MARKETS, SEGMENTS, UPLIFT_SHARES, SOURCES, applyScale, intentDistribution, sourceScale } from "@/data";
import type { Device, FunnelSnapshot } from "@/data/types";
import { funnelRowMatches } from "@/lib/filters";
import { addDays, fmtCompact, fmtDate, fmtNum, fmtPct } from "@/lib/format";
import { summarizeFunnel, type FunnelSummary } from "@/lib/kpis";
import { cn, groupBy, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

/** Validated categorical palette (dataviz validator: lightness, chroma, CVD and normal-vision checks pass). */
export const SEGMENT_COLORS: Record<string, string> = {
  switchers: "#2563EB",
  speed: "#1FA98A",
  movers: "#7C3AED",
  "mobile-first": "#C2410C",
  families: "#0891B2",
  wfh: "#DB2777",
};

type StageKey = "visits" | "address_checks" | "serviceable" | "plan_browse" | "carts" | "checkouts" | "orders" | "installs";
const STAGES: { key: StageKey; label: string; phase: string; fix: string }[] = [
  { key: "visits", label: "Visit", phase: "Discover", fix: "Match the landing page to the traffic source and segment" },
  { key: "address_checks", label: "Address check", phase: "Discover", fix: "Put the address check above the fold on the homepage and plan pages" },
  { key: "serviceable", label: "Serviceable", phase: "Qualify", fix: "Suggest unit numbers and nearby serviceable addresses; offer a waitlist when not serviceable" },
  { key: "plan_browse", label: "Plan browse", phase: "Qualify", fix: "Pre-select the next-best tier and show the Year-1 price beside the speed" },
  { key: "carts", label: "Cart", phase: "Buy", fix: "Show what is included and the Year-1 price next to the total" },
  { key: "checkouts", label: "Checkout", phase: "Buy", fix: "Pre-fill details from the address check and save progress by email or SMS" },
  { key: "orders", label: "Order", phase: "Buy", fix: "Show AutoPay credit and payment options before the final step" },
  { key: "installs", label: "Installed", phase: "Activate", fix: "Lead with capacity-aware install dates and offer self-install" },
];

type Period = "7" | "14" | "30";
const PRESETS: { value: string; label: string; from: number; to: number }[] = [
  { value: "full", label: "Full journey", from: 0, to: 7 },
  { value: "browse", label: "Browse & qualify", from: 0, to: 3 },
  { value: "buy", label: "Buy & install", from: 4, to: 7 },
];

const sumRows = (rows: FunnelSnapshot[], k: keyof FunnelSnapshot) => sum(rows.map((r) => r[k] as number));

/** Rendered inside the "Market & Customer Insights" page (tab: Online customer journey). */
export function CustomerJourneyView() {
  const { filters } = useApp();
  const [period, setPeriod] = React.useState<Period>("30");
  const [device, setDevice] = React.useState<Device | "all">("all");
  const [sources, setSources] = React.useState<string[]>([]);
  const [range, setRange] = React.useState<[number, number]>([0, 7]);
  const [focus, setFocus] = React.useState<{ by: GroupBy; key: string } | null>(null);
  const days = Number(period);
  const from = addDays(APP_TODAY, -(days - 1));

  // 1. global filters (market, segment) + time period
  const periodRows = React.useMemo(() => FUNNEL.filter((r) => funnelRowMatches(r, filters) && r.date >= from), [filters, from]);
  // 2. traffic source ("channel") selection re-weights the funnel
  const baseAll = React.useMemo(() => (sources.length ? applyScale(periodRows, sourceScale(sources)) : periodRows), [periodRows, sources]);
  // 3. a row clicked in "Which visitors turn into orders" focuses the rest of the page (that table itself never changes)
  const base = React.useMemo(() => {
    if (!focus) return baseAll;
    if (focus.by === "source") return applyScale(periodRows, sourceScale([focus.key]));
    if (focus.by === "segment") return baseAll.filter((r) => r.segment === focus.key);
    if (focus.by === "market") return baseAll.filter((r) => r.market_id === focus.key);
    return baseAll;
  }, [baseAll, periodRows, focus]);
  // 4. device
  const scoped = React.useMemo(
    () => base.filter((r) => (focus?.by === "device" ? r.device === focus.key : device === "all" || r.device === device)),
    [base, device, focus],
  );
  const kpi = summarizeFunnel(scoped);
  const bySeg = groupBy(scoped, (r) => r.segment);
  const segVisits = Object.fromEntries(Object.entries(bySeg).map(([k, rs]) => [k, sum(rs.map((r) => r.visits))]));
  const preset = PRESETS.find((p) => p.from === range[0] && p.to === range[1])?.value ?? "custom";
  const toggleSource = (id: string) => setSources((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <>
      <KpiRow>
        <KpiCard label={`Site visits (${days} days)`} value={fmtCompact(kpi.visits)} sub={`${fmtDate(from)} – ${fmtDate(APP_TODAY)}`} />
        <KpiCard label={`Address checks (${days} days)`} kpi="Serviceability rate" value={fmtCompact(kpi.address_checks)} sub={`${fmtPct(kpi.serviceability, 0)} serviceable · ${fmtPct(kpi.address_checks / Math.max(1, kpi.visits), 0)} of visits`} />
        <KpiCard label="Checkout abandonment" kpi="Checkout abandonment" value={fmtPct(kpi.abandonment, 0)} tone="red" sub={`${fmtCompact(kpi.carts - kpi.orders)} carts did not order · lower is better`} />
        <KpiCard label="Abandonment recovery rate" kpi="Abandonment recovery rate" infoAlign="right" value={fmtPct(kpi.recovery, 0)} sub={`${fmtNum(kpi.recovered_orders)} orders recovered within 14 days`} />
      </KpiRow>

      <Card>
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3 px-4 py-3">
          <div>
            <div className="label-caps mb-1">Time period</div>
            <Segmented value={period} onChange={setPeriod} options={[{ value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} />
          </div>
          <div>
            <div className="label-caps mb-1">Device</div>
            <Segmented value={device} onChange={setDevice} options={[{ value: "all", label: "All devices" }, { value: "mobile", label: "Mobile" }, { value: "desktop", label: "Desktop" }]} />
          </div>
          <div>
            <div className="label-caps mb-1">Journey stages</div>
            <div className="flex flex-wrap items-center gap-2">
              <Segmented value={preset} onChange={(v) => { const p = PRESETS.find((x) => x.value === v); if (p) setRange([p.from, p.to]); }} options={PRESETS.map((p) => ({ value: p.value, label: p.label }))} />
              <div className="flex items-center gap-1 text-[12.5px] text-ink-muted">
                <NativeSelect ariaLabel="From stage" value={String(range[0])} onChange={(v) => setRange([Number(v), Math.max(Number(v) + 1, range[1])])} options={STAGES.slice(0, 7).map((s, i) => ({ value: String(i), label: s.label }))} className="w-[140px] [&_select]:h-8" />
                to
                <NativeSelect ariaLabel="To stage" value={String(range[1])} onChange={(v) => setRange([Math.min(range[0], Number(v) - 1), Number(v)])} options={STAGES.map((s, i) => ({ value: String(i), label: s.label })).slice(1)} className="w-[140px] [&_select]:h-8" />
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-2">
          <span className="label-caps mr-1">Traffic source</span>
          <button onClick={() => setSources([])} aria-pressed={sources.length === 0} className={cn("rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium", sources.length === 0 ? "border-navy bg-navy text-white" : "border-line text-ink-muted hover:text-ink")}>All sources</button>
          {SOURCES.map((s) => {
            const on = sources.includes(s.id);
            return (
              <button key={s.id} onClick={() => toggleSource(s.id)} aria-pressed={on} className={cn("rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium", on ? "border-navy bg-navy text-white" : "border-line text-ink-muted hover:text-ink")}>{s.name}</button>
            );
          })}
        </div>
      </Card>

      <JourneyInsights rows={scoped} all={base} range={range} periodRows={periodRows} device={device} />

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Funnel className="xl:col-span-7" rows={scoped} all={base} range={range} />
        <ConversionByGroup className="xl:col-span-5" rows={baseAll} sourceRows={periodRows.filter((r) => device === "all" || r.device === device)} focus={focus} onFocus={setFocus} />
      </div>
      <Section
        title="Experience"
        subtitle="Where shoppers struggle on the website, and what to show them"
        tabs={[{ value: "offer", label: "Best offer per group" }, { value: "exits", label: "Where shoppers give up" }, { value: "recover", label: "Win back lost carts" }]}
        render={(t) => (t === "exits" ? <ExitPoints rows={scoped} device={device} /> : t === "offer" ? <NextBestOffer segVisits={segVisits} /> : <Recovery rows={scoped} />)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Abandonment recovery: win back shoppers who leave checkout
// ---------------------------------------------------------------------------
function Recovery({ rows }: { rows: FunnelSnapshot[] }) {
  const f = summarizeFunnel(rows);
  const abandoned = f.carts - f.orders;
  const lift = f.abandoned_contacted * 0.05; // +5 points of recovery on contacted carts
  const playbook = [
    { when: "Within 1 hour of leaving", what: "Send a reminder by email or text with their saved cart and first-year price", who: "Everyone who left contact details" },
    { when: "Next day", what: "Offer help: install dates, self-install, or a plan comparison", who: "Visitors who were ready to buy" },
    { when: "Day 3", what: "A small incentive, such as free installation or a bill credit", who: "Only people who need an offer to buy. Never those who'd buy anyway" },
  ];
  return (
    <Card>
      <CardHeader title="Winning back shoppers who left checkout" subtitle="Remind people who added a plan to their cart but didn't order, and only offer a deal where it changes their mind" />
      <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="grid grid-cols-2 gap-2">
          {[
            ["Left without ordering", fmtCompact(abandoned), `${Math.round(f.abandonment * 100)} in 100 carts`],
            ["Sent a reminder", fmtCompact(f.abandoned_contacted), `${Math.round((f.abandoned_contacted / Math.max(1, abandoned)) * 100)} in 100 of those who left`],
            ["Came back and ordered", fmtNum(f.recovered_orders), `${Math.round(f.recovery * 100)} in 100 within 14 days`],
            ["If 5 more in 100 came back", `+${fmtNum(lift)}`, "extra orders in this period"],
          ].map(([k, v, sub]) => (
            <div key={k} className="rounded-lg border border-line px-3 py-2.5">
              <div className="label-caps">{k}</div>
              <div className="mt-0.5 text-[19px] font-semibold num">{v}</div>
              <div className="text-[11.5px] text-ink-muted">{sub}</div>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <div className="label-caps">Suggested follow-up steps</div>
          {playbook.map((p, i) => (
            <div key={p.when} className="flex gap-2.5 rounded-lg border border-line px-3 py-2">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-navy text-[11.5px] font-semibold text-white">{i + 1}</span>
              <div className="text-[12.5px] leading-snug"><div className="font-semibold">{p.when}</div><div>{p.what}</div><div className="text-ink-muted">For: {p.who}</div></div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Journey insights: plain-language reading of the selected scope
// ---------------------------------------------------------------------------
function JourneyInsights({ rows, all, range, periodRows, device }: { rows: FunnelSnapshot[]; all: FunnelSnapshot[]; range: [number, number]; periodRows: FunnelSnapshot[]; device: Device | "all" }) {
  const f = summarizeFunnel(rows);
  const shown = STAGES.slice(range[0], range[1] + 1);
  const steps = shown.slice(1).map((st, i) => {
    const prevStage = shown[i];
    const v = f[st.key] as number;
    const pv = f[prevStage.key] as number;
    return { st, prevStage, v, pv, rate: v / Math.max(1, pv) };
  });
  const leak = steps.length ? steps.reduce((w, s) => (s.rate < w.rate ? s : w), steps[0]) : null;
  const finalPerStage = leak ? (f.installs / Math.max(1, f[leak.st.key] as number)) : 0;
  const recoverable = leak ? leak.pv * 0.05 * finalPerStage : 0;

  const devs = (["mobile", "desktop"] as Device[]).map((d) => ({ d, f: summarizeFunnel(all.filter((r) => r.device === d)) }));
  const dRate = devs.map((x) => x.f.orders / Math.max(1, x.f.visits));
  const bestDev = dRate[0] >= dRate[1] ? 0 : 1;

  const srcRates = SOURCES.map((s) => {
    const sf = summarizeFunnel(applyScale(periodRows.filter((r) => device === "all" || r.device === device), sourceScale([s.id])));
    return { s, rate: sf.orders / Math.max(1, sf.visits) };
  }).sort((a, b) => b.rate - a.rate);

  const items = [
    leak && { icon: LogOut, tone: "text-danger", title: "Biggest leak", text: <><b>{leak.prevStage.label} → {leak.st.label}</b>: only {fmtPct(leak.rate, 0)} continue, so {fmtCompact(leak.pv - leak.v)} visitors drop here. Gaining 5 points at this step would add about <b>{fmtNum(recoverable)}</b> installed customers.</> },
    { icon: Smartphone, tone: "text-info", title: "Device gap", text: <><b>{bestDev === 0 ? "Mobile" : "Desktop"}</b> converts better: {fmtPct(dRate[bestDev], 1)} of visits order vs {fmtPct(dRate[1 - bestDev], 1)} on {bestDev === 0 ? "desktop" : "mobile"}.</> },
    { icon: Megaphone, tone: "text-teal-700", title: "Best and weakest source", text: <><b>{srcRates[0].s.name}</b> converts best ({fmtPct(srcRates[0].rate, 1)} of visits order); <b>{srcRates[srcRates.length - 1].s.name}</b> is weakest ({fmtPct(srcRates[srcRates.length - 1].rate, 1)}).</> },
  ].filter(Boolean) as { icon: typeof LogOut; tone: string; title: string; text: React.ReactNode }[];
  return (
    <Card className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
      {items.map((it) => (
        <div key={it.title} className="flex items-start gap-2 px-4 py-3 text-[13px] leading-snug">
          <it.icon className={cn("mt-0.5 size-4 shrink-0", it.tone)} />
          <div><div className="label-caps mb-0.5">{it.title}</div>{it.text}</div>
        </div>
      ))}
    </Card>
  );
}

function Section({ title, subtitle, tabs, render }: { title: string; subtitle?: string; tabs: { value: string; label: string }[]; render: (tab: string) => React.ReactNode }) {
  const [tab, setTab] = React.useState(tabs[0].value);
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <div>
          <h2 className="text-[14px] font-semibold">{title}</h2>
          {subtitle && <p className="text-[12.5px] text-ink-muted">{subtitle}</p>}
        </div>
        <Segmented value={tab} onChange={setTab} options={tabs} />
      </div>
      {render(tab)}
    </section>
  );
}


// ---------------------------------------------------------------------------
// 1. Funnel (shaped) with step conversion; click a stage to see why people leave
// ---------------------------------------------------------------------------
function Funnel({ rows, all, range, className }: { rows: FunnelSnapshot[]; all: FunnelSnapshot[]; range: [number, number]; className?: string }) {
  const [focus, setFocus] = React.useState<StageKey | null>(null);
  const f = summarizeFunnel(rows);
  const shown = STAGES.slice(range[0], range[1] + 1);
  const top = Math.max(1, f[shown[0].key] as number);
  const steps = shown.map((st, i) => {
    const v = f[st.key] as number;
    const prev = i > 0 ? (f[shown[i - 1].key] as number) : v;
    return { ...st, v, step: i > 0 ? v / Math.max(1, prev) : 1, prevV: prev };
  });
  const worst = steps.length > 1 ? steps.slice(1).reduce((w, s) => (s.step < w.step ? s : w), steps[1]) : null;
  const active = steps.find((s) => s.key === focus && steps.indexOf(s) > 0) ?? null;

  // Detail for the clicked stage: how each device and segment moves into it.
  const detail = active && (() => {
    const i = steps.indexOf(active);
    const prevKey = shown[i - 1].key;
    const rate = (rs: FunnelSnapshot[]) => sumRows(rs, active.key) / Math.max(1, sumRows(rs, prevKey));
    const devs = (["mobile", "desktop"] as Device[]).map((d) => ({ label: d === "mobile" ? "Mobile" : "Desktop", r: rate(all.filter((x) => x.device === d)) }));
    const segs = SEGMENTS.map((s) => ({ label: s.name, r: rate(rows.filter((x) => x.segment === s.id)), n: rows.filter((x) => x.segment === s.id).length })).filter((x) => x.n > 0).sort((a, b) => a.r - b.r);
    return { devs, weakSeg: segs[0], strongSeg: segs[segs.length - 1] };
  })();

  return (
    <Card className={className}>
      <CardHeader
        title="Shopping funnel"
        subtitle={`${shown[0].label} to ${shown[shown.length - 1].label} · visitors at each step and the share that continue · click a stage for detail`}
      />
      <CardContent className="space-y-1.5">
        <div className="grid grid-cols-[116px_1fr_160px] gap-3 pb-1 label-caps sm:grid-cols-[116px_1fr_190px]">
          <span>Step</span>
          <span className="text-center">Visitors</span>
          <span className="text-right">Continue</span>
        </div>
        {steps.map((s, i) => {
          const w = Math.max(9, Math.sqrt(s.v / top) * 100);
          const leak = worst?.key === s.key;
          const newPhase = i === 0 || steps[i - 1].phase !== s.phase;
          return (
            <React.Fragment key={s.key}>
              {newPhase && <div className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{s.phase}</div>}
              <button
                onClick={() => setFocus(focus === s.key ? null : s.key)}
                aria-pressed={focus === s.key}
                className={cn("grid w-full grid-cols-[116px_1fr_160px] items-center gap-3 rounded-md text-left hover:bg-page/60 sm:grid-cols-[116px_1fr_190px]", focus === s.key && "bg-navy-50 ring-1 ring-navy/20")}
              >
                <div>
                  <div className="text-[13px] font-semibold">{s.label}</div>
                  <div className="text-[11.5px] text-ink-muted num">{fmtPct(s.v / top)} of {shown[0].label.toLowerCase()}</div>
                </div>
                <div className="flex justify-center">
                  <div
                    className={cn("flex h-7 items-center justify-center rounded text-[12.5px] font-semibold text-white num", s.key === "installs" ? "bg-teal" : "bg-navy")}
                    style={{ width: `${w}%`, opacity: 1 - i * 0.07 }}
                    title={`${s.label}: ${fmtNum(s.v)}`}
                  >
                    {fmtCompact(s.v)}
                  </div>
                </div>
                <div className="text-right">
                  {i > 0 && (
                    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[12px] font-semibold num", leak ? "bg-danger-50 text-danger-700" : s.step >= 0.8 ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600")}>
                      {fmtPct(s.step, 0)} continue{leak && " · biggest leak"}
                    </span>
                  )}
                </div>
              </button>
            </React.Fragment>
          );
        })}
        {active && detail && (
          <div className="mt-2 rounded-lg border border-info/30 bg-info-50 px-3.5 py-2.5 text-[12.5px] leading-snug text-info-700">
            <div className="font-semibold">{shown[steps.indexOf(active) - 1].label} → {active.label}: {fmtCompact(active.prevV - active.v)} visitors do not continue ({fmtPct(1 - active.step, 0)})</div>
            <div className="mt-0.5">
              {detail.devs.map((d) => `${d.label} ${fmtPct(d.r, 0)}`).join(" · ")}. {detail.weakSeg && detail.strongSeg && detail.weakSeg.label !== detail.strongSeg.label && <>Weakest segment: <b>{detail.weakSeg.label}</b> ({fmtPct(detail.weakSeg.r, 0)}); strongest: <b>{detail.strongSeg.label}</b> ({fmtPct(detail.strongSeg.r, 0)}).</>}
            </div>
            <div className="mt-0.5"><b>Try:</b> {active.fix}.</div>
          </div>
        )}
        <div className="mt-2 flex items-center justify-between rounded-md bg-page/70 px-3 py-2 text-[12.5px]">
          <span className="text-ink-muted">{shown[0].label} → {shown[shown.length - 1].label}</span>
          <span className="font-semibold num">{fmtPct((f[shown[shown.length - 1].key] as number) / top, 2)} · {fmtNum(f[shown[shown.length - 1].key] as number)} {shown[shown.length - 1].label.toLowerCase()}</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 2. Conversion by group, in plain words: out of every 1,000 visitors, how many order?
// ---------------------------------------------------------------------------
type GroupBy = "segment" | "device" | "market" | "source";
const STEP_CHECKS: { label: string; title: string; calc: (f: FunnelSummary) => number }[] = [
  { label: "Checked address", title: "Visitors who checked if we serve their address", calc: (f) => f.address_checks / f.visits },
  { label: "Can get service", title: "Address checks where we offer service", calc: (f) => f.serviceable / f.address_checks },
  { label: "Added to cart", title: "Plan browsers who added a plan to the cart", calc: (f) => f.carts / f.plan_browse },
  { label: "Placed order", title: "Carts that became an order", calc: (f) => f.orders / f.carts },
];
const orderRate = (f: FunnelSummary) => f.orders / Math.max(1, f.visits);
const per1000 = (r: number) => Math.round(r * 1000);

function ConversionByGroup({ rows, sourceRows, focus, onFocus, className }: { rows: FunnelSnapshot[]; sourceRows: FunnelSnapshot[]; focus: { by: GroupBy; key: string } | null; onFocus: (f: { by: GroupBy; key: string } | null) => void; className?: string }) {
  const [by, setBy] = React.useState<GroupBy>("segment");
  const all = summarizeFunnel(rows);
  const keyFn = (r: FunnelSnapshot) => (by === "segment" ? r.segment : by === "device" ? r.device : r.market_id);
  const groups = (
    by === "source"
      ? SOURCES.map((s) => ({ key: s.id as string, f: summarizeFunnel(applyScale(sourceRows, sourceScale([s.id]))) }))
      : Object.entries(groupBy(rows, keyFn))
          .map(([k, rs]) => ({ key: k, f: summarizeFunnel(rs) }))
          .sort((a, b) => b.f.visits - a.f.visits)
          .slice(0, by === "market" ? 8 : 6)
  ).sort((a, b) => orderRate(b.f) - orderRate(a.f));
  const name = (k: string) => (by === "source" ? SOURCES.find((s) => s.id === k)!.name : by === "segment" ? SEGMENTS.find((s) => s.id === k)!.name : by === "device" ? (k === "mobile" ? "Mobile" : "Desktop") : MARKETS.find((m) => m.id === k)!.name);
  const avg = orderRate(all);
  const max = Math.max(avg, ...groups.map((g) => orderRate(g.f))) * 1.12 || 1;
  const clickable = true;
  // The step where a group falls furthest behind the average.
  const weakStep = (f: FunnelSummary) => STEP_CHECKS.map((s) => ({ s, gap: s.calc(f) / Math.max(1e-9, s.calc(all)) - 1 })).sort((a, b) => a.gap - b.gap)[0];
  const verdict = (r: number) => {
    const d = r / avg - 1;
    return d > 0.03 ? { label: "Above average", cls: "bg-teal-50 text-teal-700" } : d < -0.03 ? { label: "Below average", cls: "bg-danger-50 text-danger-700" } : { label: "About average", cls: "bg-slate-100 text-slate-600" };
  };
  const best = groups[0];
  const worst = groups[groups.length - 1];

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title="Which visitors turn into orders"
        subtitle={`Orders for every 1,000 website visitors${clickable ? " · click a row to update the rest of the page" : ""}`}
        right={<div className="flex items-center gap-2">{focus && <button type="button" onClick={() => onFocus(null)} className="flex items-center gap-1 rounded px-2 py-1 text-[13px] font-medium text-info hover:bg-info-50"><RotateCcw className="size-3.5" /> Reset</button>}<Segmented value={by} onChange={setBy} options={[{ value: "segment", label: "Customer group" }, { value: "device", label: "Device" }, { value: "market", label: "Market" }, { value: "source", label: "Source" }]} /></div>}
      />
      <CardContent className="flex flex-1 flex-col">
        <div className="mb-2 rounded-md bg-page/70 px-3 py-2 text-[13px]">
          On average, <b className="num">{per1000(avg)}</b> of every 1,000 visitors place an order. The dashed line on each bar marks that average.
        </div>
        <div className="space-y-2">
          {groups.map((g) => {
            const r = orderRate(g.f);
            const v = verdict(r);
            const ws = weakStep(g.f);
            return (
              <button
                key={g.key}
                type="button"
                disabled={!clickable}
                onClick={() => onFocus(focus?.by === by && focus.key === g.key ? null : { by, key: g.key })}
                aria-pressed={focus?.by === by && focus.key === g.key}
                className={cn("block w-full rounded-md px-1.5 py-1 text-left", clickable && "hover:bg-page/60", focus?.by === by && focus.key === g.key && "bg-navy-50 ring-1 ring-navy/20")}
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">
                    {by === "segment" && <span className="size-2 shrink-0 rounded-sm" style={{ background: SEGMENT_COLORS[g.key] }} />}
                    <span className="truncate">{name(g.key)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="num"><b>{per1000(r)}</b> <span className="text-ink-muted">orders</span></span>
                    <span className={cn("rounded px-1.5 py-0.5 text-[11.5px] font-semibold", v.cls)}>{v.label}</span>
                  </span>
                </div>
                <div className="relative mt-1 h-2 rounded-full bg-slate-100">
                  <div className={cn("h-full rounded-full", r >= avg ? "bg-teal" : "bg-navy/50")} style={{ width: `${(r / max) * 100}%` }} />
                  <div className="absolute -top-0.5 h-3 border-l-2 border-dashed border-ink/50" style={{ left: `${(avg / max) * 100}%` }} />
                </div>
                {ws.gap < -0.03 && <div className="mt-0.5 text-[11.5px] text-ink-muted">Falls behind most at: <b className="text-ink">{ws.s.label.toLowerCase()}</b></div>}
              </button>
            );
          })}
        </div>
        {groups.length > 1 && (
          <div className="mt-3 flex items-start gap-2 rounded-md bg-page/70 px-3 py-2 text-[12.5px] leading-snug">
            <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
            <span>
              <b>{name(best.key)}</b> turns the most visitors into orders ({per1000(orderRate(best.f))} per 1,000). <b>{name(worst.key)}</b> turns the fewest ({per1000(orderRate(worst.f))} per 1,000). If it reached the average, that would be about <b>{fmtNum(Math.max(0, worst.f.visits * (avg - orderRate(worst.f))))}</b> more orders.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 3. How ready visitors are to buy, by customer group
// ---------------------------------------------------------------------------
const BANDS = [
  { label: "Just browsing", color: "#CDEFE4", text: "#0B3B30", from: 0, to: 4 },
  { label: "Thinking about it", color: "#6FD0B6", text: "#0B3B30", from: 4, to: 7 },
  { label: "Ready to buy", color: "#178A70", text: "#FFFFFF", from: 7, to: 10 },
];

function IntentBands({ segVisits, className }: { segVisits: Record<string, number>; className?: string }) {
  const { setFilter } = useApp();
  const dist = intentDistribution(segVisits);
  const rows = SEGMENTS.filter((s) => segVisits[s.id])
    .map((s) => {
      const vals = BANDS.map((b) => sum(dist.slice(b.from, b.to).map((d) => Number(d[s.id]))));
      const tot = sum(vals);
      return { s, vals, shares: vals.map((v) => v / tot), tot };
    })
    .sort((a, b) => b.shares[2] - a.shares[2]);
  const top = rows[0];
  const low = rows[rows.length - 1];
  return (
    <Card className={className}>
      <CardHeader
        title={<span className="flex items-center gap-1.5">How ready are visitors to buy? <KpiInfo name="Intent score" /></span>}
        subtitle="Each visitor is scored on how likely they are to order. Click a group to focus the page on it"
      />
      <CardContent className="space-y-2">
        <Legend items={BANDS.map((b) => ({ label: b.label, color: b.color }))} />
        {rows.map((r) => (
          <button key={r.s.id} onClick={() => setFilter("segments", [r.s.id])} className="grid w-full grid-cols-[200px_1fr_120px] items-center gap-3 text-left hover:opacity-85">
            <span className="flex items-center gap-1.5 truncate text-[13px] font-medium">
              <span className="size-2 shrink-0 rounded-sm" style={{ background: SEGMENT_COLORS[r.s.id] }} />
              <span className="truncate">{r.s.name}</span>
            </span>
            <span className="flex h-6 overflow-hidden rounded">
              {r.shares.map((sh, i) => (
                <span key={i} className="flex items-center justify-center text-[11.5px] font-semibold num" style={{ width: `${sh * 100}%`, background: BANDS[i].color, color: BANDS[i].text }} title={`${BANDS[i].label}: ${fmtCompact(r.vals[i])} visitors`}>
                  {sh > 0.12 ? fmtPct(sh, 0) : ""}
                </span>
              ))}
            </span>
            <span className="text-right text-[12px] text-ink-muted num"><b className="text-teal-700">{Math.round(r.shares[2] * 10)} in 10</b> ready</span>
          </button>
        ))}
        {rows.length > 1 && (
          <div className="mt-1 flex items-start gap-2 rounded-md bg-page/70 px-3 py-2 text-[12.5px] leading-snug">
            <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
            <span>
              <b>{top.s.name}</b> have the most visitors ready to buy ({fmtPct(top.shares[2], 0)}). Make checkout quick and easy for them; they don't need a big discount. <b>{low.s.name}</b> are mostly still looking, so help them compare plans before pushing an offer.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 4. Who an offer actually changes
// ---------------------------------------------------------------------------
function Uplift({ segVisits, className }: { segVisits: Record<string, number>; className?: string }) {
  const tot = [0, 1, 2, 3].map((q) => sum(Object.entries(segVisits).map(([sid, v]) => v * UPLIFT_SHARES[sid][q])));
  const all = sum(tot) || 1;
  const quads = [
    { name: "Need an offer to buy", desc: "Only order when they see a deal", action: "Give them the offer", icon: Target, cls: "border-teal bg-teal-50 text-teal-700", n: tot[0] },
    { name: "Will buy anyway", desc: "Order with or without a deal", action: "Skip the discount, it's wasted money", icon: Gift, cls: "border-info/40 bg-info-50 text-info-700", n: tot[1] },
    { name: "Won't buy either way", desc: "A deal won't change their mind", action: "Don't spend on them", icon: Ban, cls: "border-line bg-page text-slate-600", n: tot[2] },
    { name: "Put off by offers", desc: "Less likely to buy when shown a deal", action: "Leave them out", icon: ShieldOff, cls: "border-danger/30 bg-danger-50 text-danger-700", n: tot[3] },
  ];
  const pers = SEGMENTS.filter((s) => segVisits[s.id]).map((s) => ({ s, n: segVisits[s.id] * UPLIFT_SHARES[s.id][0], share: UPLIFT_SHARES[s.id][0] })).sort((a, b) => b.n - a.n);
  const maxP = Math.max(1, ...pers.map((p) => p.n));
  return (
    <Card className={className}>
      <CardHeader
        title={<span className="flex items-center gap-1.5">Who should get an offer? <KpiInfo name="Uplift score" /></span>}
        subtitle="Based on tests where some visitors saw the offer and others didn't"
      />
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="grid grid-cols-2 gap-1.5">
            {quads.map((q) => (
              <div key={q.name} className={cn("rounded-lg border-2 px-2.5 py-2", q.cls)}>
                <div className="flex items-center gap-1 text-[12.5px] font-semibold"><q.icon className="size-3.5" />{q.name}</div>
                <div className="mt-0.5 text-[18px] font-semibold num">{Math.round((q.n / all) * 100)} <span className="text-[12px] font-medium">in 100 visitors</span></div>
                <div className="text-[11.5px] opacity-80">{q.desc}</div>
                <div className="mt-0.5 text-[11.5px] font-semibold">→ {q.action}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="label-caps mb-1.5">Where the people who need an offer are</div>
            <div className="space-y-1.5">
              {pers.map((p) => (
                <div key={p.s.id}>
                  <div className="flex justify-between text-[12px]">
                    <span className="truncate font-medium">{p.s.name}</span>
                    <span className="shrink-0 text-ink-muted num">{fmtCompact(p.n)} visitors · {Math.round(p.share * 100)} in 100</span>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full" style={{ width: `${(p.n / maxP) * 100}%`, background: SEGMENT_COLORS[p.s.id] }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-md bg-page/70 px-3 py-2 text-[12.5px] leading-snug">
          <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
          <span>
            Only <b>{Math.round((tot[0] / all) * 100)} in 100</b> visitors actually need a deal to buy. Aim discounts at them{pers[0] ? <> (most are <b>{pers[0].s.name}</b>)</> : null}. Giving deals to the {Math.round((tot[1] / all) * 100)} in 100 who will buy anyway is budget spent for nothing.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 5. Where shoppers give up
// ---------------------------------------------------------------------------
/** Demo: derived from the same funnel as "Shopping funnel", so the two always agree. */
function ExitPoints({ rows, device, className }: { rows: FunnelSnapshot[]; device: Device | "all"; className?: string }) {
  const f = summarizeFunnel(rows);
  const items = STAGES.slice(1)
    .map((st, i) => {
      const prev = STAGES[i];
      const v = f[st.key] as number;
      const p = f[prev.key] as number;
      return { from: prev, to: st, v: 1 - v / Math.max(1, p), lost: p - v };
    })
    .sort((a, b) => b.v - a.v)
    .slice(0, 6);
  const max = items[0]?.v || 1;
  return (
    <Card className={className}>
      <CardHeader title="Where shoppers give up" subtitle={`The six funnel steps where the most visitors leave · same numbers as the shopping funnel · ${device === "all" ? "all devices" : device}`} />
      <CardContent className="grid grid-cols-1 gap-x-10 gap-y-3.5 md:grid-cols-2">
        {items.map((it, i) => (
          <div key={it.to.key}>
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="flex items-center gap-1.5 font-semibold">
                <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full text-[11.5px] text-white", i < 2 ? "bg-danger" : "bg-amber")}>{i + 1}</span>
                {it.from.label} → {it.to.label}
              </span>
              <span className={cn("shrink-0 font-semibold num", i < 2 ? "text-danger" : "text-ink")}>{Math.round(it.v * 100)} in 100 leave</span>
            </div>
            <div className="mt-0.5 pl-6 text-[12px] text-ink-muted num">{fmtCompact(it.lost)} visitors do not continue</div>
            <ProgressBar value={it.v} max={max} tone={i < 2 ? "red" : "amber"} className="mt-1" />
            <div className="mt-1 text-[12px]"><b className="text-teal-700">How to fix:</b> {it.to.fix}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 6. Best offer for each customer group
// ---------------------------------------------------------------------------
const PRICE_PLAIN: Record<string, { label: string; cls: string }> = {
  High: { label: "Price matters a lot", cls: "bg-danger-50 text-danger-700" },
  Med: { label: "Price matters somewhat", cls: "bg-amber-50 text-amber-700" },
  Low: { label: "Price matters little", cls: "bg-teal-50 text-teal-700" },
};

function NextBestOffer({ segVisits, className }: { segVisits: Record<string, number>; className?: string }) {
  const total = sum(Object.values(segVisits)) || 1;
  const segs = SEGMENTS.filter((s) => segVisits[s.id]).sort((a, b) => b.expected_lift_pp - a.expected_lift_pp);
  return (
    <Card className={className}>
      <CardHeader title="Best offer for each customer group" subtitle="Suggested by AI · needs your approval before use · sorted by expected gain" />
      <CardContent className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {segs.map((s) => {
          const ps = PRICE_PLAIN[s.price_sensitivity] ?? PRICE_PLAIN.Med;
          return (
            <div key={s.id} className="flex flex-col rounded-lg border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-semibold">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: SEGMENT_COLORS[s.id] }} />
                  <span className="truncate">{s.name}</span>
                </span>
                <span className="shrink-0 text-[11.5px] text-ink-muted num">{fmtPct(segVisits[s.id] / total, 0)} of visitors</span>
              </div>
              <div className="mt-2 rounded-md bg-teal-50 px-2.5 py-2 text-[12.5px] leading-snug text-teal-700">
                <div className="label-caps !text-teal-700">Show them</div>
                <div className="font-semibold">{s.best_offer}</div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11.5px] font-semibold">
                <span className={cn("rounded px-1.5 py-0.5", ps.cls)}>{ps.label}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{Math.round(s.bundle_propensity * 10)} in 10 likely to add Mobile</span>
              </div>
              <div className="mt-auto pt-2 text-[12.5px]">
                Expected gain: <b className="text-teal-700 num">+{s.expected_lift_pp.toFixed(1)} orders</b> for every 100 visitors
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
