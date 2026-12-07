import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, LogOut, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Bar, BarChart, CartesianGrid, Legend as RLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Segmented } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChartTooltip, COLORS, KpiCard, KpiRow, ProgressBar } from "@/components/shared";
import { DROPOFF_PAGES, DROPOFF_STEPS, FUNNEL, APP_TODAY, PLANS, SEGMENTS, dropoffMatrix, marketById } from "@/data";
import type { Device, FunnelSnapshot } from "@/data/types";
import { funnelRowMatches } from "@/lib/filters";
import { addDays, fmtCompact, fmtDate, fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { summarizeFunnel } from "@/lib/kpis";
import { cn, groupBy, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

type StageKey = "visits" | "address_checks" | "serviceable" | "plan_browse" | "carts" | "checkouts" | "orders" | "installs";
const STAGES: { key: StageKey; label: string; phase: string; fix: string }[] = [
  { key: "visits", label: "Visit", phase: "Discover", fix: "Match the landing page to the traffic source and the promoted plan" },
  { key: "address_checks", label: "Address check", phase: "Discover", fix: "Put the address check above the fold on the homepage and plan pages" },
  { key: "serviceable", label: "Serviceable", phase: "Qualify", fix: "Suggest unit numbers and nearby serviceable addresses; offer a waitlist when not serviceable" },
  { key: "plan_browse", label: "Plan browse", phase: "Qualify", fix: "Pre-select the next-best tier and show the Year-1 price beside the speed" },
  { key: "carts", label: "Cart", phase: "Buy", fix: "Show what is included and the Year-1 price next to the total" },
  { key: "checkouts", label: "Checkout", phase: "Buy", fix: "Pre-fill details from the address check and save progress by email or SMS" },
  { key: "orders", label: "Order", phase: "Buy", fix: "Show AutoPay credit and payment options before the final step" },
  { key: "installs", label: "Installed", phase: "Activate", fix: "Lead with capacity-aware install dates and offer self-install" },
];

type Period = "7" | "14" | "30";

const sumRows = (rows: FunnelSnapshot[], k: keyof FunnelSnapshot) => sum(rows.map((r) => r[k] as number));

/** Rendered inside the "Market & Customer Insights" page (tab: Online customer journey). */
export function CustomerJourneyView() {
  const { filters } = useApp();
  const [period, setPeriod] = React.useState<Period>("30");
  const days = Number(period);
  const from = addDays(APP_TODAY, -(days - 1));

  // Market filter (top bar) + time period
  const base = React.useMemo(() => FUNNEL.filter((r) => funnelRowMatches(r, filters) && r.date >= from), [filters, from]);
  const kpi = summarizeFunnel(base);
  const range: [number, number] = [0, 7];
  const navigate = useNavigate();

  // Findings a promo planner can act on
  const abandoned = kpi.carts - kpi.orders;
  const recoverable = Math.round(kpi.abandoned_contacted * 0.05);
  const byMarket = Object.entries(groupBy(base, (r) => r.market_id))
    .map(([k, rs]) => ({ id: k, f: summarizeFunnel(rs) }))
    .sort((a, b) => a.f.serviceable / Math.max(1, a.f.address_checks) - b.f.serviceable / Math.max(1, b.f.address_checks));
  const lowSvc = byMarket[0];
  const lowRate = lowSvc ? lowSvc.f.serviceable / Math.max(1, lowSvc.f.address_checks) : 0;
  const dev = (d: Device) => summarizeFunnel(base.filter((r) => r.device === d));
  const mob = dev("mobile"), desk = dev("desktop");
  const insights = lowSvc ? [
    {
      title: "Where a promotion reaches fewer homes",
      text: `Only ${fmtPct(lowRate, 0)} of address checks in ${marketById(lowSvc.id).name} are serviceable, against ${fmtPct(kpi.serviceability, 0)} across all markets.`,
      action: "Aim offers there at the serviceable ZIP clusters, or hold spend until coverage grows.",
      cta: "Plan in Simulation", to: "/simulation",
    },
    {
      title: "Phones lose more orders",
      text: `Mobile visitors order at ${fmtPct(mob.orders / Math.max(1, mob.visits), 1)} against ${fmtPct(desk.orders / Math.max(1, desk.visits), 1)} on desktop. Only ${fmtPct(mob.orders / Math.max(1, mob.carts), 0)} of mobile carts become orders, against ${fmtPct(desk.orders / Math.max(1, desk.carts), 0)}.`,
      action: "Check the Year-1 price, plan selector and checkout on a phone before you fund a campaign that drives mobile traffic.",
      cta: "Review campaigns", to: "/planning",
    },
    {
      title: "Orders you can win without a discount",
      text: `${fmtCompact(abandoned)} carts were left at checkout in the last ${days} days.`,
      action: `Reminders by email or SMS could add about ${fmtNum(recoverable)} orders without spending promo budget.`,
      cta: "See live campaigns", to: "/in-flight",
    },
  ] : [];

  return (
    <>
      <KpiRow>
        <KpiCard label={`Online orders (${days} days)`} value={fmtCompact(kpi.orders)} sub={`${fmtDate(from)} – ${fmtDate(APP_TODAY)}`} />
        <KpiCard label="Visit to order" value={fmtPct(kpi.orders / Math.max(1, kpi.visits), 1)} sub={`${fmtCompact(kpi.visits)} site visits`} />
        <KpiCard label="Checkout abandonment" kpi="Checkout abandonment" value={fmtPct(kpi.abandonment, 0)} tone="red" sub={`${fmtCompact(abandoned)} carts did not order · lower is better`} />
        <KpiCard label="Abandonment recovery rate" kpi="Abandonment recovery rate" infoAlign="right" value={fmtPct(kpi.recovery, 0)} sub={`${fmtNum(kpi.recovered_orders)} orders recovered within 14 days`} />
      </KpiRow>

      <Card>
        <CardHeader
          title="What this means for your promotions"
          subtitle="The website is where promoted plans turn into connections. These are the gaps to close before you launch or fund an offer"
          right={<Segmented value={period} onChange={setPeriod} options={[{ value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} />}
        />
        <CardContent className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {insights.map((x) => (
            <div key={x.title} className="flex flex-col rounded-lg border border-line bg-page/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-teal-700"><Sparkles className="size-3.5" />{x.title}</div>
              <p className="mt-1.5 text-[12.5px] leading-snug text-ink">{x.text}</p>
              <p className="mt-1 flex-1 text-[12px] leading-snug text-ink-muted">{x.action}</p>
              <Button size="sm" variant="outline" className="mt-3 self-start" onClick={() => navigate(x.to)}>{x.cta} <ArrowRight /></Button>
            </div>
          ))}
          {insights.length === 0 && <p className="text-[12px] text-ink-muted">Not enough markets in the current filters to compare.</p>}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-12">
        <Funnel className="xl:col-span-7" rows={base} all={base} range={range} />
        <PlanDemand className="xl:col-span-5" />
      </div>
      <Section
        title="Fix before launch"
        tabs={[{ value: "exits", label: "Where shoppers leave" }, { value: "recover", label: "Win back abandoned carts" }]}
        render={(t) => (t === "exits" ? <ExitPoints device="all" /> : <Recovery rows={base} />)}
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
    { when: "Within 1 hour of leaving checkout", what: "Reminder by email or SMS with the saved cart and Year-1 price", who: "Everyone who gave contact details" },
    { when: "Next day", what: "Offer help: install-date options, self-install, plan comparison", who: "High-intent visitors (score 70+)" },
    { when: "Day 3", what: "A targeted incentive, such as a waived install or bill credit", who: "Only where the incentive changes the decision; never for shoppers about to order anyway" },
  ];
  return (
    <Card>
      <CardHeader title="Abandonment recovery" subtitle="Win back shoppers who leave at checkout, with the right nudge and an incentive only where it changes the decision" />
      <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="grid grid-cols-2 gap-2">
          {[
            ["Carts not ordered", fmtCompact(abandoned), `${fmtPct(f.abandonment, 0)} of carts`],
            ["Contacted with a reminder", fmtCompact(f.abandoned_contacted), `${fmtPct(f.abandoned_contacted / Math.max(1, abandoned), 0)} of abandoned carts`],
            ["Recovered within 14 days", fmtNum(f.recovered_orders), `${fmtPct(f.recovery, 0)} recovery rate`],
            ["If recovery rose 5 points", `+${fmtNum(lift)}`, "extra orders in this period"],
          ].map(([k, v, sub]) => (
            <div key={k} className="rounded-lg border border-line px-3 py-2.5">
              <div className="label-caps">{k}</div>
              <div className="mt-0.5 text-[18px] font-semibold num">{v}</div>
              <div className="text-[10.5px] text-ink-muted">{sub}</div>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <div className="label-caps">Suggested recovery sequence</div>
          {playbook.map((p, i) => (
            <div key={p.when} className="flex gap-2.5 rounded-lg border border-line px-3 py-2">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-navy text-[10.5px] font-semibold text-white">{i + 1}</span>
              <div className="text-[11.5px] leading-snug"><div className="font-semibold">{p.when}</div><div>{p.what}</div><div className="text-ink-muted">For: {p.who}</div></div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function Section({ title, tabs, render }: { title: string; tabs: { value: string; label: string }[]; render: (tab: string) => React.ReactNode }) {
  const [tab, setTab] = React.useState(tabs[0].value);
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-3">
        <h2 className="label-caps">{title}</h2>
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

  // Detail for the clicked stage: how each device moves into it.
  const detail = active && (() => {
    const i = steps.indexOf(active);
    const prevKey = shown[i - 1].key;
    const rate = (rs: FunnelSnapshot[]) => sumRows(rs, active.key) / Math.max(1, sumRows(rs, prevKey));
    const devs = (["mobile", "desktop"] as Device[]).map((d) => ({ label: d === "mobile" ? "Mobile" : "Desktop", r: rate(all.filter((x) => x.device === d)) }));
    return { devs };
  })();

  return (
    <Card className={className}>
      <CardHeader
        title="Shopping funnel"
        subtitle={`${shown[0].label} to ${shown[shown.length - 1].label} · visitors at each step and the share that continue · click a stage for detail`}
      />
      <CardContent className="space-y-1">
        <div className="grid grid-cols-[104px_1fr_150px] gap-3 pb-1 label-caps sm:grid-cols-[104px_1fr_176px]">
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
              {newPhase && <div className="pt-1 text-[10px] font-semibold uppercase tracking-wide text-ink-faint">{s.phase}</div>}
              <button
                onClick={() => setFocus(focus === s.key ? null : s.key)}
                aria-pressed={focus === s.key}
                className={cn("grid w-full grid-cols-[104px_1fr_150px] items-center gap-3 rounded-md text-left hover:bg-page/60 sm:grid-cols-[104px_1fr_176px]", focus === s.key && "bg-navy-50 ring-1 ring-navy/20")}
              >
                <div>
                  <div className="text-[12px] font-semibold">{s.label}</div>
                  <div className="text-[10.5px] text-ink-muted num">{fmtPct(s.v / top)} of {shown[0].label.toLowerCase()}</div>
                </div>
                <div className="flex justify-center">
                  <div
                    className={cn("flex h-7 items-center justify-center rounded text-[11.5px] font-semibold text-white num", s.key === "installs" ? "bg-teal" : "bg-navy")}
                    style={{ width: `${w}%`, opacity: 1 - i * 0.07 }}
                    title={`${s.label}: ${fmtNum(s.v)}`}
                  >
                    {fmtCompact(s.v)}
                  </div>
                </div>
                <div className="text-right">
                  {i > 0 && (
                    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold num", leak ? "bg-danger-50 text-danger-700" : s.step >= 0.8 ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600")}>
                      {fmtPct(s.step, 0)} continue{leak && " · biggest leak"}
                    </span>
                  )}
                </div>
              </button>
            </React.Fragment>
          );
        })}
        {active && detail && (
          <div className="mt-2 rounded-lg border border-info/30 bg-info-50 px-3.5 py-2.5 text-[11.5px] leading-snug text-info-700">
            <div className="font-semibold">{shown[steps.indexOf(active) - 1].label} → {active.label}: {fmtCompact(active.prevV - active.v)} visitors do not continue ({fmtPct(1 - active.step, 0)})</div>
            <div className="mt-0.5">
              {detail.devs.map((d) => `${d.label} ${fmtPct(d.r, 0)}`).join(" · ")}.
            </div>
            <div className="mt-0.5"><b>Try:</b> {active.fix}.</div>
          </div>
        )}
        <div className="mt-2 flex items-center justify-between rounded-md bg-page/70 px-3 py-2 text-[11.5px]">
          <span className="text-ink-muted">{shown[0].label} → {shown[shown.length - 1].label}</span>
          <span className="font-semibold num">{fmtPct((f[shown[shown.length - 1].key] as number) / top, 2)} · {fmtNum(f[shown[shown.length - 1].key] as number)} {shown[shown.length - 1].label.toLowerCase()}</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 2. Which plan shoppers look at vs where the planned promotions are pointed
// ---------------------------------------------------------------------------
function PlanDemand({ className }: { className?: string }) {
  const { upcoming } = useApp();
  const live = upcoming.filter((c) => c.status !== "rejected");
  const totalBudget = Math.max(1, sum(live.map((c) => c.budget)));
  const totalTraffic = Math.max(0.0001, sum(SEGMENTS.map((x) => x.share_of_traffic)));
  const data = PLANS.map((pl) => ({
    name: pl.name,
    sub: `${fmtUSD(pl.year1_price)}/mo Year-1`,
    interest: Math.round((sum(SEGMENTS.filter((x) => x.top_tier_viewed === pl.id).map((x) => x.share_of_traffic)) / totalTraffic) * 100),
    promo: Math.round((sum(live.filter((c) => c.plan_id === pl.id).map((c) => c.budget)) / totalBudget) * 100),
  }));
  const gap = [...data].sort((a, b) => b.interest - b.promo - (a.interest - a.promo))[0];
  const Tick = ({ x, y, payload }: { x?: number; y?: number; payload?: { index: number } }) => {
    const d = data[payload?.index ?? 0];
    return (
      <g transform={`translate(${x},${y})`}>
        <text textAnchor="middle" dy={14} fontSize={11.5} fontWeight={600} fill="#1A1A1A">{d?.name}</text>
        <text textAnchor="middle" dy={28} fontSize={10.5} fill="#5B6678">{d?.sub}</text>
      </g>
    );
  };
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader title="Plan interest vs planned promotions" subtitle="Which broadband plan shoppers look at first, against where the planned promotion budget is pointed" />
      <CardContent className="flex flex-1 flex-col">
        <div className="min-h-[250px] flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, bottom: 14, left: 0 }} barGap={3} barCategoryGap="24%">
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="name" tick={<Tick />} tickLine={false} axisLine={{ stroke: "#D8DDE3" }} interval={0} height={44} />
              <YAxis tickLine={false} axisLine={false} width={36} tickFormatter={(v: number) => `${v}%`} />
              <Tooltip
                cursor={{ fill: "rgba(14,36,89,0.04)" }}
                content={({ active, payload }) => active && payload?.length ? (
                  <ChartTooltip title={payload[0].payload.name} rows={[{ label: "Shoppers looking first", value: `${payload[0].payload.interest}%`, color: COLORS.navy }, { label: "Planned promo budget", value: `${payload[0].payload.promo}%`, color: COLORS.teal }]} />
                ) : null}
              />
              <RLegend verticalAlign="top" height={26} iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} />
              <Bar name="Shoppers looking first" dataKey="interest" fill={COLORS.navy} radius={[3, 3, 0, 0]} animationDuration={900} />
              <Bar name="Planned promo budget" dataKey="promo" fill={COLORS.teal} radius={[3, 3, 0, 0]} animationDuration={1100} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {gap && gap.interest - gap.promo > 5 ? (
          <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-[11.5px] text-amber-700">
            <b>{gap.name}</b> is where {gap.interest}% of shoppers look first, but it gets {gap.promo}% of the planned promotion budget. Check the Planning calendar for an offer on this plan.
          </p>
        ) : (
          <p className="mt-2 rounded-md bg-teal-50 px-3 py-2 text-[11.5px] text-teal-700">Planned promotion budget follows what shoppers look at.</p>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// 3. Top exit points
// ---------------------------------------------------------------------------
const FIXES: Record<string, string> = {
  "Plan selector": "Lead with the plan featured in the local promotion (e.g. Internet 500 at the Year-1 price)",
  "Address check": "Suggest unit numbers and nearby serviceable addresses",
  "Checkout – payment": "Show AutoPay credit and payment options before the last step",
  "Install date picker": "Lead with capacity-aware dates and offer self-install",
  "Checkout – details": "Pre-fill details from the address check",
  "Cart review": "Show the Year-1 price and what's included next to the total",
};

function ExitPoints({ device, className }: { device: Device | "all"; className?: string }) {
  const m = dropoffMatrix(device);
  const items = m.flatMap((row, i) => row.map((v, j) => ({ page: DROPOFF_PAGES[i], step: DROPOFF_STEPS[j], v }))).sort((a, b) => b.v - a.v).slice(0, 6);
  const max = items[0].v;
  return (
    <Card className={className}>
      <CardHeader title="Top exit points" subtitle={`Where sessions leave, by page and step · ${device === "all" ? "all devices" : device}`} />
      <CardContent className="grid grid-cols-1 gap-x-10 gap-y-3.5 md:grid-cols-2">
        {items.map((it, i) => (
          <div key={`${it.page}-${it.step}`}>
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="flex items-center gap-1.5 font-semibold">
                <LogOut className={cn("size-3.5", i < 2 ? "text-danger" : "text-ink-muted")} />
                {it.page} <span className="font-normal text-ink-muted">· {it.step.toLowerCase()}</span>
              </span>
              <span className={cn("font-semibold num", i < 2 ? "text-danger" : "text-ink")}>{fmtPct(it.v, 0)} exit</span>
            </div>
            <ProgressBar value={it.v} max={max} tone={i < 2 ? "red" : "amber"} className="mt-1" />
            {i < 3 && <div className="mt-0.5 text-[11px] text-ink-muted">Fix: {FIXES[it.page]}</div>}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
