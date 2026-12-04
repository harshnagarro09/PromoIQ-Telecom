import * as React from "react";
import { PhoneCall } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { HealthChip } from "@/components/shared";
import { inflightHealth } from "@/lib/kpis";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { marketById, mechanicById } from "@/data";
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
  const [openTier, setOpenTier] = React.useState<string | null>(null);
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
            <button key={t.id} type="button" onClick={() => setOpenTier(t.id)} className="rounded-lg border border-line p-3 text-left transition-colors hover:border-navy/40 hover:bg-page/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold">{t.label}</span>
                <span className={cn("rounded px-1.5 py-0.5 text-[11.5px] font-semibold num", TONE[t.id].chip)}>{fmtPct(t.share, 0)} of leads</span>
              </div>
              <div className="text-[11.5px] text-ink-muted">{t.range}</div>
              <div className="mt-2 flex items-baseline justify-between text-[12.5px]">
                <span className="text-ink-muted">Still open</span>
                <span className="text-[18px] font-semibold num">{fmtNum(t.open)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", TONE[t.id].bar)} style={{ width: `${t.leads ? (t.ordered / t.leads) * 100 : 0}%` }} /></div>
              <div className="mt-0.5 text-[11.5px] text-ink-muted num">{fmtNum(t.ordered)} of {fmtNum(t.leads)} already ordered</div>
              <div className="mt-2 border-t border-line pt-2 text-[12.5px] leading-snug"><b>Do:</b> {t.action}</div>
              <div className="mt-1.5 text-[11.5px] font-semibold text-info-700">View campaign details →</div>
            </button>
          ))}
        </div>
        <div className="rounded-md bg-teal-50 px-3 py-2 text-[13px] text-teal-700">
          Working the <b>Ready to buy</b> and <b>Considering</b> leads first could add about <b>{fmtNum(extra)}</b> orders
          {planned ? <> ({fmtPct(extra / planned, 1)} of the orders planned to date)</> : null}, without spending more on media or discounts.
        </div>
      </CardContent>
      <TierModal tierId={openTier} campaigns={campaigns} onClose={() => setOpenTier(null)} />
    </Card>
  );
}

function TierModal({ tierId, campaigns, onClose }: { tierId: string | null; campaigns: Campaign[]; onClose: () => void }) {
  const rows = React.useMemo(
    () =>
      campaigns.map((c) => {
        const t = leadPriority([{ campaign: c, conversion: marketById(c.market_id).conversion }]).tiers.find((x) => x.id === tierId);
        return { c, t, h: inflightHealth(c) };
      }).filter((r) => r.t).sort((a, b) => b.t!.open - a.t!.open),
    [campaigns, tierId],
  );
  const tier = rows[0]?.t;
  const open = sum(rows.map((r) => r.t!.open));
  const leads = sum(rows.map((r) => r.t!.leads));
  const ordered = sum(rows.map((r) => r.t!.ordered));
  const extra = sum(rows.map((r) => r.t!.extraOrders));
  const stats = [
    { label: "Leads in this group", value: fmtNum(leads) },
    { label: "Already ordered", value: fmtNum(ordered) },
    { label: "Still open", value: fmtNum(open) },
    { label: "Orders we could add", value: `+${fmtNum(extra)}` },
  ];
  return (
    <Dialog open={!!tierId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="top-1/2 max-w-[760px] -translate-y-1/2">
        <div className="border-b border-line px-6 pb-3.5 pt-5 pr-12">
          <DialogTitle>{tier?.label} leads · by live campaign</DialogTitle>
          <DialogDescription className="mt-0.5">{tier?.range} · {tier?.action}</DialogDescription>
        </div>
        <div className="space-y-4 px-6 py-5">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {stats.map((k) => (
              <div key={k.label} className="rounded-lg border border-line bg-page/40 p-3">
                <div className="label-caps">{k.label}</div>
                <div className="mt-1 text-[17px] font-semibold num">{k.value}</div>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead className="border-b border-line bg-page/60">
                <tr><th className="th">Campaign</th><th className="th text-right">Leads</th><th className="th text-right">Still open</th><th className="th">Day</th><th className="th">Health</th><th className="th text-right">Orders to add</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ c, t, h }) => (
                  <tr key={c.id}>
                    <td className="td !py-2">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-[11.5px] text-ink-muted">{marketById(c.market_id).name} · {mechanicById(c.mechanic_id).name}</div>
                    </td>
                    <td className="td !py-2 text-right num">{fmtNum(t!.leads)}</td>
                    <td className="td !py-2 text-right font-semibold num">{fmtNum(t!.open)}</td>
                    <td className="td !py-2 whitespace-nowrap num">D{c.inflight!.day} of {c.inflight!.total_days}</td>
                    <td className="td !py-2"><HealthChip score={h.score} status={h.status} /></td>
                    <td className="td !py-2 text-right font-semibold text-teal-700 num">+{fmtNum(t!.extraOrders)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-md bg-teal-50 px-3 py-2 text-[13px] text-teal-700">
            <b>Suggested action:</b> {tier?.action}. Start with <b>{rows[0]?.c.name}</b>, which has the most open leads ({fmtNum(rows[0]?.t!.open ?? 0)}).
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
