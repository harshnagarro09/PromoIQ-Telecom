/**
 * Planning levers: (1) path to the 30% lead-to-order target, (2) sales channel budget shift.
 * Both read the same filters as the rest of Planning. Channel economics come from this year's
 * completed campaigns; the shift is applied to the budget of the campaigns being planned.
 */
import * as React from "react";
import { Target, Shuffle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CHANNELS, COMPLETED, FUNNEL, INFLIGHT, SEGMENTS, marketById } from "@/data";
import type { Campaign, ChannelId } from "@/data/types";
import { attributeChannels } from "@/lib/attribution";
import { campaignMatches, funnelRowMatches } from "@/lib/filters";
import { fmtNum, fmtPct, fmtUSD, fmtUSDFull } from "@/lib/format";
import { CONVERSION_TARGET, summarizeCampaigns, summarizeFunnel } from "@/lib/kpis";
import { leadPriority } from "@/lib/optimization";
import { cn, groupBy, mean, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

/** Extra dollars in the best channel reach less responsive prospects: they work 30% less hard. */
const DIMINISHING = 0.7;
/** Share of the modelled lead follow-up gain we expect to realise in practice. */
const FOLLOW_UP_REALISED = 0.5;
/** Share of each segment's next-best-offer lift we expect to realise. */
const OFFER_MATCH_REALISED = 0.3;

interface ChannelEcon { id: ChannelId; name: string; spend: number; net: number; leads: number; orders: number; eff: number; cpa: number; conv: number; mix: number }

/** Channel economics from completed campaigns + the channel mix of the campaigns being planned. */
export function useChannelPlan(planned: Campaign[]) {
  const { filters, fy } = useApp();
  // The planned list is rebuilt on every render; only recompute when the campaigns really change.
  const signature = planned.map((c) => `${c.id}:${c.budget}:${c.status}`).join("|");
  return React.useMemo(() => {
    const history = COMPLETED.filter((c) => c.fy === fy && campaignMatches(c, filters));
    const g = groupBy(attributeChannels(history), (r) => r.channel);
    const budget = sum(planned.map((c) => c.budget));
    const mixSpend: Record<string, number> = {};
    for (const c of planned) {
      const w = Object.values(c.channel_mix).reduce((a, b) => a + (b ?? 0), 0) || 1;
      for (const [ch, v] of Object.entries(c.channel_mix)) mixSpend[ch] = (mixSpend[ch] ?? 0) + (c.budget * (v ?? 0)) / w;
    }
    const rows: ChannelEcon[] = CHANNELS.filter((ch) => g[ch.id] || mixSpend[ch.id]).map((ch) => {
      const rs = g[ch.id] ?? [];
      const spend = sum(rs.map((r) => r.spend)), net = sum(rs.map((r) => r.net)), leads = sum(rs.map((r) => r.leads)), orders = sum(rs.map((r) => r.orders));
      return { id: ch.id, name: ch.name, spend, net, leads, orders, eff: spend ? net / spend : 0, cpa: net ? spend / net : 0, conv: leads ? orders / leads : 0, mix: budget ? (mixSpend[ch.id] ?? 0) / budget : 0 };
    }).filter((r) => r.eff > 0);
    const raw = sum(rows.map((r) => budget * r.mix * r.eff));
    const plannedCustomers = sum(planned.map((c) => c.predicted.connects));
    const k = raw ? plannedCustomers / raw : 0; // calibrate channel maths to the plan's own forecast
    const inPlan = rows.filter((r) => r.mix > 0);
    // Weakest channel that holds a meaningful share of the plan (moving 20% of a 3% channel changes little).
    const sizeable = inPlan.filter((r) => r.mix >= 0.08);
    const worst = [...(sizeable.length ? sizeable : inPlan)].sort((a, b) => a.eff - b.eff)[0];
    const best = [...rows].sort((a, b) => b.eff - a.eff)[0];
    return { rows: [...rows].sort((a, b) => b.eff - a.eff), budget, plannedCustomers, k, worst, best, history };
  }, [signature, filters, fy]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------------------------------------------------------------------------
// Sales channel budget shift
// ---------------------------------------------------------------------------
export function ChannelShift({ plan, pct, setPct, className }: { plan: ReturnType<typeof useChannelPlan>; pct: number; setPct: (v: number) => void; className?: string }) {
  const { toast } = useApp();
  const { rows, budget, plannedCustomers, k, worst, best } = plan;
  if (!worst || !best || worst.id === best.id || !budget) {
    return (
      <Card className={className}>
        <CardHeader title={<span className="flex items-center gap-1.5"><Shuffle className="size-4 text-navy" />Sales channel budget</span>} subtitle="Not enough planned campaigns in the current filters to compare channels." />
      </Card>
    );
  }
  const moved = budget * worst.mix * (pct / 100);
  const delta = moved * (best.eff * DIMINISHING - worst.eff) * k;
  const maxCpa = Math.max(...rows.map((r) => r.cpa));
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title={<span className="flex items-center gap-1.5"><Shuffle className="size-4 text-navy" />Sales channel budget</span>}
        subtitle={`Cost per new customer by channel (this year's results) and the share of the ${fmtUSD(budget)} planned budget`}
      />
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="space-y-1.5">
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-[148px_1fr_104px] items-center gap-2 text-[12.5px]">
              <span className={cn("truncate font-medium", r.id === best.id && "text-teal-700", r.id === worst.id && "text-danger")} title={r.name}>{r.name}</span>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", r.id === best.id ? "bg-teal" : r.id === worst.id ? "bg-danger" : "bg-navy/60")} style={{ width: `${(r.cpa / maxCpa) * 100}%` }} /></div>
              <span className="text-right num"><b>{fmtUSDFull(r.cpa)}</b> <span className="text-ink-muted">· {fmtPct(r.mix, 0)}</span></span>
            </div>
          ))}
          <div className="text-right text-[11px] text-ink-muted">cost per new customer · share of planned budget</div>
        </div>
        <div className="rounded-lg border border-line p-3">
          <div className="flex items-baseline justify-between gap-2 text-[13px]">
            <span>Move <b>{pct}%</b> of <b className="text-danger">{worst.name}</b> budget to <b className="text-teal-700">{best.name}</b></span>
            <span className="text-ink-muted num">{fmtUSD(moved)}</span>
          </div>
          <input type="range" min={0} max={50} step={5} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="Share of budget to move" className="mt-2 w-full accent-[#1FA98A]" />
          <div className="mt-1 flex justify-between text-[11.5px] text-ink-muted"><span>0%</span><span>50%</span></div>
        </div>
        <div className={cn("mt-auto rounded-md px-3 py-2 text-[13px]", delta >= 0 ? "bg-teal-50 text-teal-700" : "bg-danger-50 text-danger-700")}>
          Planned campaigns forecast <b>{fmtNum(plannedCustomers)}</b> new customers. This shift adds about <b>{delta >= 0 ? "+" : "−"}{fmtNum(Math.abs(delta))}</b> from the same budget.
          <div className="mt-1.5">
            <Button size="sm" variant="outline" disabled={pct === 0} onClick={() => toast(`Channel shift noted: move ${fmtUSD(moved)} from ${worst.name} to ${best.name}. Apply it when you accept each campaign.`, "teal")}>Save as planning note</Button>
          </div>
        </div>
        <p className="text-[11.5px] leading-snug text-ink-muted">Estimate assumes extra dollars in the best channel work 30% less hard than today's.</p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Path to the 30% lead-to-order target
// ---------------------------------------------------------------------------
export function PathTo30({ plan, pct, className }: { plan: ReturnType<typeof useChannelPlan>; pct: number; className?: string }) {
  const { filters } = useApp();
  const today = summarizeCampaigns(plan.history).conversion;
  const levers = React.useMemo(() => {
    // 1. Contact the most likely buyers first (live campaigns)
    const live = INFLIGHT.filter((c) => campaignMatches(c, filters));
    const lp = leadPriority(live.map((c) => ({ campaign: c, conversion: marketById(c.market_id).conversion })));
    const followUp = lp.leads ? (sum(lp.tiers.slice(0, 2).map((t) => t.extraOrders)) / lp.leads) * FOLLOW_UP_REALISED : 0;
    // 2. Win back 5 more points of abandoned checkouts
    const f = summarizeFunnel(FUNNEL.filter((r) => funnelRowMatches(r, filters)));
    const recovery = f.orders ? today * ((0.05 * f.abandoned_contacted) / f.orders) : 0;
    // 3. Shift budget toward the best-converting channel (uses the slider on the channel card)
    const { worst, best } = plan;
    const channel = worst && best ? Math.max(0, (best.conv - worst.conv) * worst.mix * (pct / 100)) : 0;
    // 4. Match each segment to its next-best offer
    const offer = (mean(SEGMENTS.map((s) => s.expected_lift_pp)) / 100) * OFFER_MATCH_REALISED;
    return [
      { id: "follow", label: "Contact the most likely buyers first", where: "In-Flight · Lead priority", pp: followUp, color: "#1FA98A" },
      { id: "recover", label: "Win back 5 more points of abandoned checkouts", where: "Insights · Abandonment recovery", pp: recovery, color: "#2563EB" },
      { id: "channel", label: `Shift ${pct}% of the weakest channel's budget`, where: "Planning · Sales channel budget", pp: channel, color: "#7C3AED" },
      { id: "offer", label: "Give each segment its best-fit offer", where: "Insights · Next-best offer", pp: offer, color: "#F59E0B" },
    ];
  }, [filters, today, plan, pct]);

  const [on, setOn] = React.useState<Record<string, boolean>>({ follow: true, recover: true, channel: true, offer: true });
  if (!plan.history.length) {
    return (
      <Card className={className}>
        <CardHeader title={<span className="flex items-center gap-1.5"><Target className="size-4 text-navy" />Path to 30% of leads ordering</span>} subtitle="No completed campaigns match the current filters, so there is no starting rate to improve. Clear a filter to see the path." />
      </Card>
    );
  }

  const chosen = levers.filter((l) => on[l.id]);
  const reach = today + sum(chosen.map((l) => l.pp));
  const gap = CONVERSION_TARGET - reach;
  const scaleMax = Math.max(CONVERSION_TARGET, reach) * 1.05;
  const x = (v: number) => `${(v / scaleMax) * 100}%`;

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title={<span className="flex items-center gap-1.5"><Target className="size-4 text-navy" />Path to 30% of leads ordering</span>}
        subtitle={`Today ${fmtPct(today)} of leads order. Tick the actions you plan to take to see how close they get you.`}
      />
      <CardContent className="flex flex-1 flex-col gap-3">
        <div>
          <div className="relative h-7 overflow-hidden rounded-md bg-slate-100">
            <div className="absolute inset-y-0 left-0 bg-navy" style={{ width: x(today) }} />
            {chosen.reduce<{ start: number; el: React.ReactNode[] }>((acc, l) => {
              acc.el.push(<div key={l.id} className="absolute inset-y-0" style={{ left: x(acc.start), width: x(l.pp), background: l.color }} title={`${l.label}: +${(l.pp * 100).toFixed(1)} pts`} />);
              acc.start += l.pp;
              return acc;
            }, { start: today, el: [] }).el}
            <div className="absolute inset-y-0 w-0.5 bg-danger" style={{ left: x(CONVERSION_TARGET) }} />
          </div>
          <div className="relative mt-1 h-4 text-[11.5px] text-ink-muted">
            <span className="absolute left-0">0%</span>
            <span className="absolute -translate-x-1/2 font-semibold text-navy" style={{ left: x(today) }}>today {fmtPct(today, 0)}</span>
            <span className="absolute -translate-x-1/2 font-semibold text-danger" style={{ left: x(CONVERSION_TARGET) }}>target 30%</span>
          </div>
        </div>
        <div className="space-y-1.5">
          {levers.map((l) => (
            <label key={l.id} className="flex cursor-pointer items-center gap-2.5 rounded-md border border-line px-2.5 py-1.5 hover:bg-page/60">
              <Checkbox checked={on[l.id]} onCheckedChange={(v) => setOn((o) => ({ ...o, [l.id]: v === true }))} />
              <span className="size-2.5 shrink-0 rounded-sm" style={{ background: l.color }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium">{l.label}</span>
                <span className="block text-[11.5px] text-ink-muted">{l.where}</span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold text-teal-700 num">+{(l.pp * 100).toFixed(1)} pts</span>
            </label>
          ))}
        </div>
        <div className={cn("mt-auto rounded-md px-3 py-2 text-[13px]", gap <= 0 ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700")}>
          With these actions about <b>{fmtPct(reach)}</b> of leads would order.{" "}
          {gap <= 0 ? <b>That reaches the 30% target.</b> : <>That still leaves <b>{(gap * 100).toFixed(1)} points</b> to find, for example through faster installs or a sharper Cox launch offer.</>}
        </div>
      </CardContent>
    </Card>
  );
}
