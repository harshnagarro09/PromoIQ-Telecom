import * as React from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Bot, Lightbulb, RefreshCw, ShieldAlert, SlidersHorizontal, X } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/select";
import { EmptyState, KpiCard, KpiRow } from "@/components/shared";
import { MARKETS, marketById } from "@/data";
import type { Alert, Severity } from "@/data/types";
import { alertMatches, marketMatches } from "@/lib/filters";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

const SEV: Record<Severity, { label: string; badge: "red" | "amber" | "blue"; border: string; icon: typeof ShieldAlert; iconColor: string }> = {
  critical: { label: "Critical", badge: "red", border: "border-l-danger", icon: ShieldAlert, iconColor: "text-danger" },
  warning: { label: "Warning", badge: "amber", border: "border-l-amber", icon: AlertTriangle, iconColor: "text-amber-600" },
  insight: { label: "Insight", badge: "blue", border: "border-l-info", icon: Lightbulb, iconColor: "text-info" },
};

type Tab = "all" | Severity | "movers";
/** Alerts about households that are about to choose a provider: recent movers and new homes. */
const isMoverAlert = (a: Alert) => a.type === "New movers" || a.type === "New homes" || /mover/i.test(a.title);

export default function SmartAlerts() {
  const { alerts, filters, dismissAlert, resolvedToday, lastScan, scanning, rescan, createCounterOffer, toast } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = React.useState<Tab>("all");
  // Most urgent first (critical, warning, insight), newest first within each level.
  const RANK: Record<Severity, number> = { critical: 0, warning: 1, insight: 2 };
  const active = alerts
    .filter((a) => a.status === "active" && alertMatches(a, filters))
    .sort((x, y) => RANK[x.severity] - RANK[y.severity] || y.created_at.localeCompare(x.created_at));
  const count = (s: Severity) => active.filter((a) => a.severity === s).length;
  const shown = tab === "all" ? active : tab === "movers" ? active.filter(isMoverAlert) : active.filter((a) => a.severity === tab);
  const nextScan = new Date(lastScan.getTime() + 24 * 3600 * 1000);
  const scopeMarkets = MARKETS.filter((m) => marketMatches(m.id, filters));
  const scopeRegions = new Set(scopeMarkets.map((m) => m.region));

  const counterOffer = (a: Alert) => {
    const id = createCounterOffer(a);
    toast(`Counter-offer drafted for ${marketById(a.market_id).name}. Review it in Simulation.`, "teal");
    navigate(`/simulation?campaign=${id}`);
  };

  return (
    <PageShell title="Smart Alerts" subtitle="Real-time market monitoring across your markets" filterScope={["markets"]}>
      <div className="flex items-center justify-between gap-4 rounded-card bg-sidebar px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-white/10">
            <Bot className="size-5 text-teal" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-[14px] font-semibold">
              PromoIQ Monitoring Agent
              <span className="flex items-center gap-1 text-[12px] font-medium text-teal">
                <span className={cn("size-1.5 rounded-full bg-teal", scanning && "animate-pulse")} /> {scanning ? "Scanning…" : "Active"}
              </span>
            </div>
            <div className="text-[12.5px] text-slate-300">
              Last scan {fmtDateTime(lastScan)} · next scan {fmtDateTime(nextScan)} · {scopeMarkets.length} markets · {scopeRegions.size} regions in scope
            </div>
          </div>
        </div>
        <Button variant="teal" onClick={rescan} disabled={scanning}>
          <RefreshCw className={cn(scanning && "animate-spin")} /> {scanning ? "Scanning" : "Re-scan"}
        </Button>
      </div>

      <KpiRow>
        <KpiCard label="Active alerts" value={active.length} sub="need a decision" />
        <KpiCard label="Critical" value={count("critical")} tone="red" sub="act this week" />
        <KpiCard label="Warning + insight" value={count("warning") + count("insight")} tone="amber" sub={`${count("warning")} warning · ${count("insight")} insight`} />
        <KpiCard label="Resolved today" value={resolvedToday} tone="teal" sub="dismissed or actioned" />
      </KpiRow>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[14px] font-semibold">Alerts</h2>
          <p className="text-[12.5px] text-ink-muted">AI-detected commercial situations. Nothing changes until you act.</p>
        </div>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: `All (${active.length})` },
            { value: "critical", label: `Critical (${count("critical")})` },
            { value: "warning", label: `Warning (${count("warning")})` },
            { value: "insight", label: `Insight (${count("insight")})` },
            { value: "movers", label: `Movers & new homes (${active.filter(isMoverAlert).length})` },
          ]}
        />
      </div>

      <div className="space-y-2.5">
        {shown.length === 0 && <EmptyState text="No active alerts in this view. Nice work." />}
        {shown.map((a) => {
          const st = SEV[a.severity];
          const m = marketById(a.market_id);
          const Icon = st.icon;
          return (
            <Card key={a.id} className={cn("grid grid-cols-[1fr_auto] items-center gap-6 border-l-4 px-5 py-4", st.border)}>
              <div className="flex min-w-0 items-start gap-3">
                <Icon className={cn("mt-0.5 size-4 shrink-0", st.iconColor)} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={st.badge} className="uppercase">{st.label}</Badge>
                    <Badge variant="neutral">{a.type}</Badge>
                    <span className="text-[12px] text-ink-muted">#{a.id} · {m.name} · {fmtDateTime(a.created_at)}</span>
                  </div>
                  <div className="mt-1.5 text-[14px] font-semibold leading-snug">{a.title}</div>
                  <div className="mt-0.5 text-[13px] leading-snug text-ink-muted">{a.detail}</div>
                </div>
              </div>
              <div className="flex w-[280px] shrink-0 flex-col items-stretch gap-2">
                <Badge variant={st.badge} className="justify-center whitespace-normal py-1 text-center text-[12px]">{a.impact_label}</Badge>
                <div className="flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => counterOffer(a)}>
                    <SlidersHorizontal /> {isMoverAlert(a) ? "Mover offer" : "Counter-offer"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      dismissAlert(a.id);
                      toast(`Alert #${a.id} dismissed and counted as resolved today.`);
                    }}
                  >
                    <X /> Dismiss
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </PageShell>
  );
}
