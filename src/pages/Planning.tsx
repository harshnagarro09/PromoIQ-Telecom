import { useNavigate } from "react-router-dom";
import { AlertTriangle, Check, CircleSlash, Flag, Pencil, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AiChip, ConfidencePill, EmptyState, KpiCard, KpiRow } from "@/components/shared";
import { ObjectiveChip, TagChip } from "@/components/CampaignBits";
import { SEED_ALERTS, UPCOMING, marketById } from "@/data";
import type { Campaign } from "@/data/types";
import { PLAN_FILTERS, campaignMatches } from "@/lib/filters";
import { fmtDate, fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { cn, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

const ORIGINAL_STATUS = Object.fromEntries(UPCOMING.map((c) => [c.id, c.status]));

export default function Planning() {
  const { upcoming, filters, acceptCampaign, rejectCampaign, undoReject, createCounterOffer, toast } = useApp();
  const navigate = useNavigate();
  const matched = upcoming.filter((c) => campaignMatches(c, filters));
  // Demo: only the top 5 AI-recommended plans are shown (plus anything flagged for attention).
  const top5 = new Set(matched.filter((c) => ORIGINAL_STATUS[c.id] === "recommended").slice(0, 5).map((c) => c.id));
  const visible = matched.filter((c) => ORIGINAL_STATUS[c.id] !== "recommended" || top5.has(c.id));
  const live = visible.filter((c) => c.status !== "rejected");
  const needing = visible.filter((c) => c.status === "needs-attention");
  const recommended = visible.filter((c) => ORIGINAL_STATUS[c.id] === "recommended");
  const flagged = visible.filter((c) => ORIGINAL_STATUS[c.id] === "needs-attention");

  const shownRec = recommended;
  const shownFlag = flagged;

  const actions = {
    accept: (c: Campaign) => {
      acceptCampaign(c.id);
      toast(`${c.name} accepted and added to Simulation as "Accepted".`, "teal");
    },
    reject: (c: Campaign) => rejectCampaign(c.id),
    undo: (c: Campaign) => undoReject(c.id),
    modify: (c: Campaign) => navigate(`/simulation?campaign=${c.id}`),
  };

  const gaps = [
    {
      market: "phoenix",
      title: "Phoenix · Cox market",
      text: "No campaign planned in the next 8 weeks while a fiber entrant is expanding. Consider a defensive offer.",
      alertId: "A-2031",
    },
    {
      market: "austin",
      title: "Austin",
      text: "College move-in Aug 15 – Sep 5 with no new-mover offer scheduled.",
      alertId: "A-2029",
    },
    {
      market: "tampa",
      title: "Tampa",
      text: "FiberCo launched 1 Gig at $45/mo in 6 ZIP clusters and no counter-offer is planned.",
      alertId: "A-2041",
    },
  ].filter((g) => !filters.markets.length || filters.markets.includes(g.market));

  return (
    <PageShell title="Planning" subtitle="AI-recommended campaign calendar · next 8 weeks" filterScope={PLAN_FILTERS}>
      <KpiRow>
        <KpiCard label="Total upcoming" value={`${live.length} campaigns`} sub={`${visible.filter((c) => c.status === "accepted").length} accepted`} />
        <KpiCard label="Budget committed" value={fmtUSD(sum(live.map((c) => c.budget)))} sub="Sep 21 – Nov 15, 2026" />
        <KpiCard label="Needing action" value={`${needing.length} campaigns`} tone="amber" sub="flagged by AI before committing" />
        <KpiCard label="Budget at risk" value={fmtUSD(sum(needing.map((c) => c.budget)))} tone="red" sub="on campaigns needing action" />
      </KpiRow>

      <Card>
        <CardHeader
          title="AI recommended campaigns"
          subtitle={`Top ${recommended.length} campaigns recommended for the next 3 months · nothing is committed until you accept`}
          right={<AiChip />}
        />
        {recommended.length ? <CampaignTable rows={shownRec} actions={actions} /> : <div className="px-5 pb-5"><EmptyState text="No recommended campaigns match the current filters." /></div>}
      </Card>

      <Card className="border-amber/50 bg-amber-50">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600" /> Needs attention
            </span>
          }
          subtitle="AI has flagged these campaigns for review before committing"
          right={<Badge variant="amber">{needing.length} campaigns</Badge>}
        />
        {flagged.length ? <CampaignTable rows={shownFlag} actions={actions} amber /> : <div className="px-5 pb-5"><EmptyState text="Nothing flagged in the current filters." /></div>}
      </Card>

      <Card>
        <CardHeader title="Calendar gaps detected" subtitle="Unscheduled opportunities identified by AI" />
        <div className="space-y-2 px-5 pb-5">
          {gaps.length === 0 && <EmptyState text="No calendar gaps in the current filters." />}
          {gaps.map((g) => {
            const m = marketById(g.market);
            return (
              <div key={g.market} className="flex items-center gap-3 rounded-lg border border-line bg-page/50 px-4 py-3">
                <Badge variant="amber">
                  <Flag /> Gap
                </Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold">
                    {g.title} <span className="font-normal text-ink-muted">· {m.region} · {m.footprint}</span>
                  </div>
                  <div className="text-[13px] text-ink-muted">{g.text}</div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const id = createCounterOffer(SEED_ALERTS.find((a) => a.id === g.alertId)!);
                    navigate(`/simulation?campaign=${id}`);
                  }}
                >
                  <SlidersHorizontal /> Plan in Simulation
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
    </PageShell>
  );
}

function CampaignTable({
  rows,
  actions,
  amber,
}: {
  rows: Campaign[];
  actions: Record<"accept" | "reject" | "undo" | "modify", (c: Campaign) => void>;
  amber?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-fixed text-[13px]">
        <thead className={cn("border-y", amber ? "border-amber/30" : "border-line bg-page/60")}>
          <tr>
            <th className="th w-[25%]">Campaign & offer</th>
            <th className="th w-[11%]">Objective</th>
            <th className="th w-[11%]">Week / duration</th>
            <th className="th w-[9%]">Budget</th>
            <th className="th w-[13%]">Predicted</th>
            <th className="th w-[10%]">Confidence</th>
            <th className="th w-[20%]">Actions</th>
          </tr>
        </thead>
        <tbody className={cn("divide-y", amber ? "divide-amber/25" : "divide-line")}>
          {rows.map((c) => (
            <Row key={c.id} c={c} actions={actions} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ c, actions }: { c: Campaign; actions: Record<"accept" | "reject" | "undo" | "modify", (c: Campaign) => void> }) {
  const m = marketById(c.market_id);
  const rejected = c.status === "rejected";
  const accepted = c.status === "accepted";
  return (
    <tr className={cn("align-top transition-opacity", rejected && "opacity-45")}>
      <td className="td">
        <div className={cn("text-[13px] font-semibold", rejected && "line-through")}>{c.name} <span className="font-normal text-ink-muted">· {m.footprint}</span></div>
        <div className="mt-0.5 font-medium text-teal-700">{c.offer_line}</div>
        {c.tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {c.tags.map((t) => (
              <TagChip key={t} tag={t} />
            ))}
          </div>
        )}
        {c.status === "needs-attention" && <p className="mt-1 line-clamp-1 text-[12px] leading-snug text-ink-muted" title={c.rationale}>{c.rationale}</p>}
        {c.attention_reason && (
          <div className="mt-1.5 flex items-start gap-1.5 rounded bg-amber-100/70 px-2 py-1 text-[12.5px] text-amber-700">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>{c.attention_reason}</span>
          </div>
        )}
      </td>
      <td className="td">
        <ObjectiveChip id={c.objective} />
      </td>
      <td className="td whitespace-nowrap">
        <div className="font-medium">{fmtDate(c.start)}</div>
        <div className="text-[12.5px] text-ink-muted">{c.weeks}w duration</div>
      </td>
      <td className="td font-semibold num">{fmtUSD(c.budget)}</td>
      <td className="td whitespace-nowrap">
        <div className="font-semibold num">{fmtNum(c.predicted.connects)} net connects</div>
        <div className={cn("font-semibold num", c.predicted.roi >= 0.25 ? "text-teal-700" : "text-amber-600")}>{fmtPct(c.predicted.roi)} ROI</div>
        <div className="text-[12.5px] text-ink-muted num">{fmtPct(c.predicted.stay_90d, 0)} 90-day stay</div>
      </td>
      <td className="td">
        <ConfidencePill value={c.predicted.confidence} />
      </td>
      <td className="td">
        {rejected ? (
          <div className="flex items-center gap-2">
            <Badge variant="neutral">
              <CircleSlash /> Rejected
            </Badge>
            <Button variant="link" size="sm" onClick={() => actions.undo(c)}>
              <RotateCcw /> Undo
            </Button>
          </div>
        ) : accepted ? (
          <div className="flex items-center gap-2">
            <Badge variant="navy">
              <Check /> Accepted
            </Badge>
            <Button variant="outline" size="sm" onClick={() => actions.modify(c)}>
              <Pencil /> Open
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1">
            <Button variant="accept" size="sm" onClick={() => actions.accept(c)}>
              <Check /> Accept
            </Button>
            <Button variant="reject" size="sm" onClick={() => actions.reject(c)}>
              <X /> Reject
            </Button>
            <Button variant="outline" size="sm" className="w-7 px-0" title="Modify in Simulation" aria-label="Modify in Simulation" onClick={() => actions.modify(c)}>
              <Pencil />
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}
