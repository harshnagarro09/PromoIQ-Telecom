import { useNavigate } from "react-router-dom";
import { AlertTriangle, Check, Download, CircleSlash, Flag, Pencil, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AiChip, EmptyState, KpiCard, KpiRow } from "@/components/shared";
import { SEED_ALERTS, UPCOMING, marketById, objectiveById } from "@/data";
import type { Campaign } from "@/data/types";
import { PLAN_FILTERS, campaignMatches } from "@/lib/filters";
import { exportCsv } from "@/lib/exportCsv";
import { addDays, fmtDate, fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { cn, sum } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

const ORIGINAL_STATUS = Object.fromEntries(UPCOMING.map((c) => [c.id, c.status]));

export default function Planning() {
  const { upcoming, filters, acceptCampaign, rejectCampaign, undoReject, createCounterOffer, toast } = useApp();
  const navigate = useNavigate();
  const visible = upcoming.filter((c) => campaignMatches(c, filters));
  const recommended = visible.filter((c) => ORIGINAL_STATUS[c.id] === "recommended");
  const flagged = visible.filter((c) => ORIGINAL_STATUS[c.id] === "needs-attention");

  // Demo view: a short, focused list. Full set stays in the model; these are the clearest acquisition and broadband-growth plays.
  const REC_IDS = ["up-dfw-lock", "up-columbus-movers", "up-lv-launch", "up-sd-bundle"];
  const FLAG_IDS = ["up-dfw-gift", "up-la-intro"];
  const shownRec = REC_IDS.map((id) => recommended.find((c) => c.id === id)).filter((c): c is Campaign => !!c);
  const shownFlag = FLAG_IDS.map((id) => flagged.find((c) => c.id === id)).filter((c): c is Campaign => !!c);
  const shownIds = new Set([...shownRec, ...shownFlag].map((c) => c.id));
  const live = visible.filter((c) => shownIds.has(c.id) && c.status !== "rejected");
  const needing = visible.filter((c) => shownIds.has(c.id) && c.status === "needs-attention");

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
      title: "Phoenix",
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
      text: "AT&T Fiber launched 1 Gig at $60/mo in 6 ZIP clusters and no counter-offer is planned.",
      alertId: "A-2041",
    },
  ].filter((g) => !filters.markets.length || filters.markets.includes(g.market));

  return (
    <PageShell title="Planning" subtitle="Objectives: increase connections and new customer acquisition · AI-recommended campaign calendar · next 8 weeks" filterScope={PLAN_FILTERS}>
      <KpiRow>
        <KpiCard label="Total upcoming" value={`${live.length} campaigns`} sub={`${visible.filter((c) => c.status === "accepted").length} accepted`} />
        <KpiCard label="Budget committed" value={fmtUSD(sum(live.map((c) => c.budget)))} sub={live.length ? `${fmtDate(live.map((c) => c.start).sort()[0])} – ${fmtDate(live.map((c) => addDays(c.start, c.weeks * 7 - 1)).sort().slice(-1)[0])}` : "–"} />
        <KpiCard label="Needing action" value={`${needing.length} campaigns`} tone="amber" sub="flagged by AI before committing" />
      </KpiRow>

      <Card>
        <CardHeader
          title="AI recommended campaigns"
          subtitle={`${shownRec.length} campaigns to win new broadband connections · nothing is committed until you accept`}
          right={
            <div className="flex items-center gap-2">
              <AiChip />
              <Button size="sm" variant="outline" onClick={() => exportCsv("recommended-promotions.csv", shownRec.map((c) => ({ Campaign: c.name, Market: marketById(c.market_id).name, Start: c.start, Weeks: c.weeks, Budget: c.budget, "Predicted new connections": c.predicted.connects, "Predicted ROI": Math.round(c.predicted.roi * 100) + "%" })))}>
                <Download /> Export CSV
              </Button>
            </div>
          }
        />
        {shownRec.length ? <CampaignTable rows={shownRec} actions={actions} /> : <div className="px-5 pb-5"><EmptyState text="No recommended campaigns match the current filters." /></div>}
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
        {shownFlag.length ? <CampaignTable rows={shownFlag} actions={actions} amber /> : <div className="px-5 pb-5"><EmptyState text="Nothing flagged in the current filters." /></div>}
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
                  <div className="text-[12.5px] font-semibold">
                    {g.title} <span className="font-normal text-ink-muted">· {m.region}</span>
                  </div>
                  <div className="text-[12px] text-ink-muted">{g.text}</div>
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
      <table className="w-full text-[12px]">
        <thead className={cn("border-y", amber ? "border-amber/30" : "border-line bg-page/60")}>
          <tr>
            <th className="th w-[32%]">Campaign & offer</th>
            <th className="th">Objective</th>
            <th className="th">Week / duration</th>
            <th className="th text-right">Budget</th>
            <th className="th">Forecast</th>
                        <th className="th">Actions</th>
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
  const rejected = c.status === "rejected";
  const accepted = c.status === "accepted";
  return (
    <tr className={cn("align-top transition-opacity", rejected && "opacity-45")}>
      <td className="td">
        <div className={cn("text-[12px] font-semibold", rejected && "line-through")}>{c.name}</div>
        <div className="mt-0.5 font-medium text-teal-700">{c.offer_line}</div>
        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-ink-muted" title={c.rationale}>{c.rationale}</p>
        {c.attention_reason && (
          <div className="mt-1.5 flex items-start gap-1.5 rounded bg-amber-100/70 px-2 py-1 text-[11.5px] text-amber-700">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
            <span>{c.attention_reason}</span>
          </div>
        )}
      </td>
      <td className="td"><span className={cn("inline-block whitespace-nowrap rounded px-2 py-0.5 text-[11.5px] font-medium", c.objective === "new-customers" ? "bg-teal-50 text-teal-700" : "bg-navy/5 text-navy")}>{objectiveById(c.objective).name}</span></td>
      <td className="td whitespace-nowrap">
        <div className="font-medium">{fmtDate(c.start)}</div>
        <div className="text-[11.5px] text-ink-muted">{c.weeks}w duration</div>
      </td>
      <td className="td text-right font-semibold num">{fmtUSD(c.budget)}</td>
      <td className="td whitespace-nowrap">
        <div className="font-semibold num">+{fmtNum(c.predicted.connects)} new connections</div>
        <div className={cn("font-semibold num", c.predicted.roi >= 0.25 ? "text-teal-700" : "text-amber-600")}>{fmtPct(c.predicted.roi)} ROI</div>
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
          <div className="flex flex-nowrap gap-1">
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
