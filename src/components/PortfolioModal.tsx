import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Flag } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useApp } from "@/state/AppContext";
import { activeFilterCount } from "@/lib/filters";
import { fmtPct, fmtUSD } from "@/lib/format";
import { mean } from "@/lib/utils";
import type { CampaignMetrics, PortfolioSummary } from "@/lib/kpis";
import { cn } from "@/lib/utils";
import { mechanicPerformance } from "@/state/selectors";

type Tone = "teal" | "blue" | "amber" | "red";
const TONE: Record<Tone, { box: string; title: string; bar: string }> = {
  teal: { box: "border-teal/40 bg-teal-50", title: "text-teal-700", bar: "bg-teal" },
  blue: { box: "border-info/30 bg-info-50", title: "text-info-700", bar: "bg-info" },
  amber: { box: "border-amber/50 bg-amber-50", title: "text-amber-700", bar: "bg-amber" },
  red: { box: "border-danger/30 bg-danger-50", title: "text-danger-700", bar: "bg-danger" },
};

export function PortfolioModal({
  open,
  onOpenChange,
  summary,
  campaignsCount,
  fy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  summary: PortfolioSummary;
  campaignsCount: number;
  fy: number;
}) {
  const { filters } = useApp();
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const ms = summary.metrics;
  const n = ms.length || 1;
  const tiers: { key: string; label: string; range: string; tone: Tone; items: CampaignMetrics[] }[] = [
    { key: "high", label: "High performers", range: "ROI over 30%", tone: "teal", items: ms.filter((m) => m.roi > 0.3) },
    { key: "solid", label: "Solid performance", range: "ROI 15–30%", tone: "blue", items: ms.filter((m) => m.roi >= 0.15 && m.roi <= 0.3) },
    { key: "under", label: "Underperformed", range: "ROI 0–15%", tone: "amber", items: ms.filter((m) => m.roi >= 0 && m.roi < 0.15) },
    { key: "neg", label: "Negative ROI", range: "ROI under 0%", tone: "red", items: ms.filter((m) => m.roi < 0) },
  ];
  const successful = ms.filter((m) => m.roi >= m.campaign.predicted.roi);
  const failed = ms.filter((m) => m.roi < 0);
  const mixed = ms.filter((m) => m.roi >= 0 && m.roi < m.campaign.predicted.roi);
  const incHigh = ms.filter((m) => m.incrementality > 0.6);
  const incMed = ms.filter((m) => m.incrementality >= 0.4 && m.incrementality <= 0.6);
  const incLow = ms.filter((m) => m.incrementality < 0.4);
  const mech = mechanicPerformance(summary);
  const best = mech[0];

  const keyFinding =
    failed.length === 0
      ? `No campaign lost money in the current scope. ${tiers[0].items.length} of ${ms.length} returned more than 30% ROI, and ${best?.mechanic.name ?? "—"} led on ROI at ${best ? fmtPct(best.roi) : "—"}.`
      : `${failed.length} campaign${failed.length > 1 ? "s" : ""} returned negative ROI, costing ${fmtUSD(failed.reduce((a, m) => a + m.investment, 0))} of investment.`;
  const roiHigh = mean(incHigh.map((m) => m.roi));
  const roiLow = mean(incLow.map((m) => m.roi));
  const learning =
    incHigh.length && incLow.length
      ? `Campaigns with high incrementality (over 60%) averaged ${fmtPct(roiHigh)} ROI vs ${fmtPct(roiLow)} for low-incrementality campaigns (under 40%). Aim offers at Persuadables, not at households who would connect anyway.`
      : incHigh.length
        ? `High-incrementality campaigns averaged ${fmtPct(roiHigh)} ROI. Keep targeting Persuadables and holding out a control group so incrementality stays measurable.`
        : "There isn't enough spread in incrementality within the current filters to draw a learning. Widen the filters for a stronger signal.";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="border-b border-line px-6 pt-5 pb-3.5">
          <DialogTitle>Campaign Portfolio Analysis</DialogTitle>
          <DialogDescription className="mt-0.5">
            {campaignsCount} campaigns · FY{fy} (Jan – Jun) · {activeFilterCount(filters) ? "filtered scope" : "all markets"}
          </DialogDescription>
        </div>
        <div className="space-y-5 px-6 py-5">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-[13.5px] font-semibold">ROI performance distribution</h4>
              <span className="text-[12px] text-ink-muted">Click a tier to see its campaigns</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {tiers.map((t) => {
                const st = TONE[t.tone];
                const isOpen = expanded === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setExpanded(isOpen ? null : t.key)}
                    className={cn("rounded-lg border p-3 text-left transition-shadow hover:shadow-sm", st.box)}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn("text-[13.5px] font-semibold", st.title)}>{t.label}</span>
                      <span className={cn("flex items-center gap-1 text-[16px] font-semibold num", st.title)}>
                        {t.items.length}
                        <ChevronDown className={cn("size-3.5 transition-transform", isOpen && "rotate-180")} />
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                      <div className={cn("h-full rounded-full", st.bar)} style={{ width: `${(t.items.length / n) * 100}%` }} />
                    </div>
                    <div className={cn("mt-1.5 text-[12px]", st.title)}>
                      {t.range} · {fmtPct(t.items.length / n)} of campaigns
                    </div>
                    {isOpen && (
                      <ul className="mt-2 space-y-1 border-t border-black/5 pt-2">
                        {t.items.length === 0 && <li className="text-[12.5px] text-ink-muted">No campaigns in this tier</li>}
                        {t.items.map((m) => (
                          <li key={m.campaign.id} className="flex justify-between gap-2 text-[12.5px]">
                            <span className="truncate text-ink">{m.campaign.name}</span>
                            <span className="shrink-0 font-semibold num">{fmtPct(m.roi)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-[13.5px] font-semibold">Campaign classification</h4>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "Successful", icon: CheckCircle2, n: successful.length, hint: "Met or beat predicted ROI", tone: "teal" as Tone },
                { label: "Mixed results", icon: AlertTriangle, n: mixed.length, hint: "Profitable but below plan", tone: "amber" as Tone },
                { label: "Failed", icon: Flag, n: failed.length, hint: "Negative ROI", tone: "red" as Tone },
              ].map((c) => (
                <div key={c.label} className={cn("rounded-lg border p-3", TONE[c.tone].box)}>
                  <div className={cn("flex items-center gap-1.5 text-[13px] font-semibold", TONE[c.tone].title)}>
                    <c.icon className="size-3.5" /> {c.label}
                  </div>
                  <div className={cn("mt-1.5 text-[21px] font-semibold num", TONE[c.tone].title)}>{c.n}</div>
                  <div className={cn("text-[12px]", TONE[c.tone].title)}>{c.hint}</div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-[13.5px] font-semibold">Incrementality achieved</h4>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "High (over 60%)", items: incHigh, bar: "bg-teal" },
                { label: "Medium (40–60%)", items: incMed, bar: "bg-info" },
                { label: "Low (under 40%)", items: incLow, bar: "bg-amber" },
              ].map((c) => (
                <div key={c.label} className="rounded-lg border border-line bg-page/40 p-3">
                  <div className="label-caps">{c.label}</div>
                  <div className="mt-1 text-[19px] font-semibold num">{c.items.length}</div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className={cn("h-full rounded-full", c.bar)} style={{ width: `${(c.items.length / n) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="rounded-lg border border-info/30 bg-info-50 px-4 py-3 text-[13px] text-info-700">
            <span className="font-semibold">Key finding: </span>
            {keyFinding}
          </div>
          <div className="rounded-lg border border-teal/40 bg-teal-50 px-4 py-3 text-[13px] text-teal-700">
            <span className="font-semibold">Learning: </span>
            {learning}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
