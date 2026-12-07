import * as React from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Info, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { kpiDef, type HealthStatus } from "@/lib/kpis";

/** Green/red delta chip. `good` decides colour (so "lower is better" metrics can be green on a decrease). */
export function DeltaChip({ text, positive, good }: { text: string; positive: boolean; good: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold num",
        good ? "bg-teal-50 text-teal-700" : "bg-danger-50 text-danger-700",
      )}
    >
      {positive ? <ArrowUp className="size-3" strokeWidth={2.5} /> : <ArrowDown className="size-3" strokeWidth={2.5} />}
      {text}
    </span>
  );
}

/** Hover tooltip explaining a KPI: definition, formula and the data source it needs. */
export function KpiInfo({ name, align = "left" }: { name: string; align?: "left" | "right" }) {
  const k = kpiDef(name);
  if (!k) return null;
  return (
    <span className="group/info relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <Info className="size-3 text-ink-faint transition-colors group-hover/info:text-ink-muted" aria-label={`About ${name}`} />
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute top-5 z-40 hidden w-72 rounded-md border border-line bg-white p-3 text-left text-[11.5px] font-normal normal-case tracking-normal text-ink shadow-lg group-hover/info:block",
          align === "left" ? "left-1/2 -translate-x-1/2" : "right-0",
        )}
      >
        <span className="block font-semibold">{k.name}</span>
        <span className="mt-1 block text-ink-muted">{k.definition}</span>
        <span className="mt-2 block text-[10.5px] text-ink"><b>How it's worked out:</b> {k.formula}</span>
        <span className="mt-2 block text-[10.5px] text-ink-muted"><b className="text-ink">Data source:</b> {k.source}</span>
      </span>
    </span>
  );
}

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  /** KPI dictionary name, shows an info tooltip with formula and data source. */
  kpi?: string;
  /** Which side the info tooltip opens toward; use "right" for cards at the right edge. */
  infoAlign?: "left" | "right";
  delta?: { text: string; positive: boolean; good: boolean };
  sub?: React.ReactNode;
  tone?: "default" | "amber" | "red" | "teal";
  size?: "md" | "sm";
  onClick?: () => void;
  /** Small marker at the top-right of the card (e.g. a chevron showing it opens a detail view). */
  corner?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function KpiCard({ label, value, kpi, delta, sub, tone = "default", size = "md", infoAlign, onClick, corner, children, className }: KpiCardProps) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      className={cn(
        "card flex min-w-0 flex-col items-start text-left",
        size === "md" ? "px-4 py-3" : "px-3 py-2.5",
        onClick && "cursor-pointer transition-shadow hover:border-slate-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/40",
        className,
      )}
    >
      <div className="flex w-full items-center gap-1">
        <span className="label-caps truncate">{label}</span>
        {kpi && <KpiInfo name={kpi} align={infoAlign} />}
        {corner && <span className="ml-auto shrink-0 text-ink-muted">{corner}</span>}
      </div>
      <div
        className={cn(
          "mt-1 font-semibold leading-none tracking-tight num",
          size === "md" ? "text-[22px]" : "text-[17px]",
          tone === "amber" && "text-amber-600",
          tone === "red" && "text-danger",
          tone === "teal" && "text-teal-700",
        )}
      >
        {value}
      </div>
      {(delta || sub) && (
        <div className={cn("flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted", size === "md" ? "mt-2" : "mt-1.5")}>
          {delta && <DeltaChip {...delta} />}
          {sub}
        </div>
      )}
      {children && <div className="mt-2 w-full">{children}</div>}
    </div>
  );
}

export function KpiRow({ children }: { children: React.ReactNode }) {
  return <div className={cn("grid grid-cols-2 gap-3", React.Children.count(children) === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4")}>{children}</div>;
}

export function AiChip({ label = "AI generated" }: { label?: string }) {
  return (
    <Badge variant="teal" className="ring-1 ring-inset ring-teal/30">
      <Sparkles /> {label}
    </Badge>
  );
}

export function HealthChip({ score, status }: { score: number; status: HealthStatus }) {
  const v = status === "Healthy" ? "teal" : status === "Watch" ? "amber" : "red";
  return (
    <Badge variant={v} className="num">
      {score} · {status}
    </Badge>
  );
}

export function ConfidencePill({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-1.5" title="Model confidence in this prediction">
      <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-200">
        <div className={cn("h-full rounded-full", pct >= 80 ? "bg-teal" : pct >= 70 ? "bg-amber" : "bg-danger")} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[12px] font-semibold num">{pct}%</span>
    </div>
  );
}

export function ProgressBar({ value, max = 1, tone = "navy", className }: { value: number; max?: number; tone?: "navy" | "teal" | "amber" | "red" | "blue"; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const bg = { navy: "bg-navy", teal: "bg-teal", amber: "bg-amber", red: "bg-danger", blue: "bg-info" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-slate-200", className)}>
      <div className={cn("h-full rounded-full", bg)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="rounded-md border border-dashed border-line px-4 py-8 text-center text-[12.5px] text-ink-muted">{text}</div>;
}

export function Toaster() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex max-w-sm items-start gap-2 rounded-lg px-3.5 py-2.5 text-[12.5px] text-white shadow-lg",
            t.tone === "teal" ? "bg-teal-700" : t.tone === "red" ? "bg-danger-700" : "bg-navy",
          )}
        >
          {t.tone === "red" ? <X className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

/** Recharts tooltip wrapper styled like our cards. */
export function ChartTooltip({ title, rows }: { title?: React.ReactNode; rows: { label: string; value: React.ReactNode; color?: string }[] }) {
  return (
    <div className="rounded-md border border-line bg-white px-3 py-2 text-[12px] shadow-md">
      {title && <div className="mb-1 font-semibold text-ink">{title}</div>}
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-muted">
            {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
            {r.label}
          </span>
          <span className="font-semibold text-ink num">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; outline?: boolean; hint?: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-ink-muted">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: i.outline ? "#fff" : i.color, border: i.outline ? `1.5px solid ${i.color}` : undefined }}
          />
          <span className="text-ink">{i.label}</span>
          {i.hint && <span>{i.hint}</span>}
        </span>
      ))}
    </div>
  );
}

export const COLORS = {
  navy: "#0E2459",
  teal: "#1FA98A",
  amber: "#F59E0B",
  red: "#D64545",
  blue: "#2563EB",
  grid: "#EEF0F3",
  axis: "#6B6B6B",
  greyGreen: "#B9D3C7",
  slate: "#94A3B8",
};

/** Delta builder: `better` = "up" means an increase is good. */
export function delta(cur: number, prev: number, opts: { mode: "rel" | "pp" | "abs"; better?: "up" | "down"; digits?: number; fmt?: (x: number) => string }) {
  const diff = cur - prev;
  const better = opts.better ?? "up";
  const good = better === "up" ? diff >= 0 : diff <= 0;
  const d = opts.digits ?? 1;
  let text: string;
  if (opts.mode === "rel") text = prev === 0 ? "new" : `${Math.abs((diff / Math.abs(prev)) * 100).toFixed(d)}%`;
  else if (opts.mode === "pp") text = `${Math.abs(diff * 100).toFixed(d)} pp`;
  else text = opts.fmt ? opts.fmt(Math.abs(diff)) : Math.abs(diff).toFixed(d);
  return { text: `${diff >= 0 ? "+" : "-"}${text}`, positive: diff >= 0, good };
}
