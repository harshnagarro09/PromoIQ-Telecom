import { PhoneCall } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { marketById } from "@/data";
import type { Campaign } from "@/data/types";
import { fmtNum, fmtPct } from "@/lib/format";
import { leadPriority } from "@/lib/optimization";
import { cn, sum } from "@/lib/utils";

const TONE: Record<string, { bar: string; chip: string }> = {
  high: { bar: "bg-teal", chip: "bg-teal-50 text-teal-700" },
  medium: { bar: "bg-info", chip: "bg-info-50 text-info-700" },
  low: { bar: "bg-slate-400", chip: "bg-slate-100 text-slate-600" },
};

/** Live campaign leads split by likelihood to buy, with who to contact first. */
export function LeadPriority({ campaigns, scopeLabel, className }: { campaigns: Campaign[]; scopeLabel: string; className?: string }) {
  const { leads, orders, tiers } = leadPriority(campaigns.map((c) => ({ campaign: c, conversion: marketById(c.market_id).conversion })));
  const extra = sum(tiers.slice(0, 2).map((t) => t.extraOrders));
  const planned = sum(campaigns.map((c) => c.inflight!.planned_orders_to_date));
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title={<span className="flex items-center gap-1.5"><PhoneCall className="size-4 text-navy" />Lead priority: who to contact first</span>}
        subtitle={`${scopeLabel} · ${fmtNum(leads)} leads so far, ${fmtNum(orders)} ordered (${fmtPct(leads ? orders / leads : 0, 0)})`}
      />
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.id} className="rounded-lg border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold">{t.label}</span>
                <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-semibold num", TONE[t.id].chip)}>{fmtPct(t.share, 0)} of leads</span>
              </div>
              <div className="text-[10.5px] text-ink-muted">{t.range}</div>
              <div className="mt-2 flex items-baseline justify-between text-[11.5px]">
                <span className="text-ink-muted">Still open</span>
                <span className="text-[17px] font-semibold num">{fmtNum(t.open)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", TONE[t.id].bar)} style={{ width: `${t.leads ? (t.ordered / t.leads) * 100 : 0}%` }} /></div>
              <div className="mt-0.5 text-[10.5px] text-ink-muted num">{fmtNum(t.ordered)} of {fmtNum(t.leads)} already ordered</div>
              <div className="mt-2 border-t border-line pt-2 text-[11.5px] leading-snug"><b>Do:</b> {t.action}</div>
            </div>
          ))}
        </div>
        <div className="rounded-md bg-teal-50 px-3 py-2 text-[12px] text-teal-700">
          Working the <b>Ready to buy</b> and <b>Considering</b> leads first could add about <b>{fmtNum(extra)}</b> orders
          {planned ? <> ({fmtPct(extra / planned, 1)} of the orders planned to date)</> : null}, without spending more on media or discounts.
        </div>
      </CardContent>
    </Card>
  );
}
