import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, CheckCircle2, ShieldAlert, Sparkles, Undo2, XCircle } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect, Segmented } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { StatusChip } from "@/components/CampaignBits";
import { MobileBundle } from "@/components/SimulationExtras";
import { HERO_CAMPAIGN_ID, MARKETS, MECHANICS, OBJECTIVES, PLANS, SEGMENTS, marketById, mechanicById, planById } from "@/data";
import type { Campaign, ObjectiveId } from "@/data/types";
import { fmtNum, fmtPct, fmtUSD, fmtUSDFull } from "@/lib/format";
import { DEFAULT_GUARDRAILS, checkGuardrails, findAlternative, simulate, type Guardrails, type SimInput, type SimOutput } from "@/lib/simulation";
import { cn } from "@/lib/utils";
import { PLAN_FILTERS, campaignMatches } from "@/lib/filters";
import { useApp } from "@/state/AppContext";

interface Params {
  market_id: string;
  mechanic_id: string;
  plan_id: string;
  segment_id: string;
  objective: ObjectiveId;
  discount_depth: number;
  promo_months: number;
  weeks: number;
  budget: number;
  new_to_spectrum_only: boolean;
}

const fromCampaign = (c: Campaign): Params => ({
  market_id: c.market_id,
  mechanic_id: c.mechanic_id,
  plan_id: c.plan_id,
  segment_id: c.segment_id,
  objective: c.objective,
  discount_depth: c.discount_depth,
  promo_months: Math.min(24, c.promo_months),
  weeks: c.weeks,
  budget: c.budget,
  new_to_spectrum_only: c.new_to_spectrum_only,
});
const toInput = (p: Params): SimInput => ({ ...p, market: marketById(p.market_id) });

export default function Simulation() {
  const { upcoming, draft, applyScenario, acceptCampaign, toast, filters } = useApp();
  const [params, setParams] = useSearchParams();
  const list = React.useMemo(() => [...(draft ? [draft] : []), ...upcoming], [draft, upcoming]);
  const selectedId = params.get("campaign") ?? HERO_CAMPAIGN_ID;
  const campaign = list.find((c) => c.id === selectedId) ?? list.find((c) => c.id === HERO_CAMPAIGN_ID)!;
  const shown = list.filter((c) => c.id === campaign.id || c.id === draft?.id || campaignMatches(c, filters));

  const aiParams = React.useMemo(() => fromCampaign(campaign), [campaign]);
  const [p, setP] = React.useState<Params>(aiParams);
  const [g, setG] = React.useState<Guardrails>(DEFAULT_GUARDRAILS);
  const [alt, setAlt] = React.useState<ReturnType<typeof findAlternative> | undefined>(undefined);
  React.useEffect(() => {
    setP(aiParams);
    setAlt(undefined);
  }, [campaign.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Params>(k: K, v: Params[K]) => {
    setP((x) => ({ ...x, [k]: v }));
    setAlt(undefined);
  };

  const aiOut = React.useMemo(() => simulate(toInput(aiParams)), [aiParams]);
  const simOut = React.useMemo(() => simulate(toInput(p)), [p]);
  const breaches = checkGuardrails(simOut, g);
  const aiBreaches = checkGuardrails(aiOut, g);
  const changed = JSON.stringify(p) !== JSON.stringify(aiParams);

  const getAlternative = () => {
    const a = findAlternative(toInput(p), g);
    setAlt(a);
    if (!a) toast("No setting within the slider ranges passes all guardrails. Try another mechanic or market.", "red");
  };

  return (
    <PageShell title="Simulation" subtitle="Model campaign scenarios on flagged and recommended campaigns" filterScope={PLAN_FILTERS}>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[272px_minmax(0,1fr)]">
        {/* Campaign list */}
        <Card className="flex max-h-[360px] flex-col lg:sticky lg:top-[150px] lg:max-h-[calc(100vh-170px)]">
          <div className="label-caps px-3.5 pb-2.5 pt-3.5">Campaigns ({shown.length})</div>
          <div className="flex-1 space-y-1.5 overflow-y-auto px-2 pb-2">
            {shown.map((c) => {
              const active = c.id === campaign.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setParams({ campaign: c.id })}
                  className={cn("w-full rounded-lg border px-3 py-2.5 text-left transition-colors", active ? "border-navy bg-navy text-white" : "border-line bg-white hover:border-slate-300", c.status === "rejected" && !active && "opacity-50")}
                >
                  <div className="text-[13px] font-semibold leading-snug">{c.name}</div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className={cn("truncate text-[11.5px] num", active ? "text-slate-300" : "text-ink-muted")}>{fmtPct(c.predicted.roi)} predicted ROI</span>
                    <span className={cn("shrink-0", active && "[&>span]:ring-1 [&>span]:ring-white/40")}><StatusChip c={c} /></span>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          <div className="text-[12.5px] text-ink-muted"><Link to="/planning" className="hover:text-ink hover:underline">Planning</Link> / <b className="text-ink">Simulation: {campaign.name}</b></div>
          <Card className="px-4 py-3 text-[14px]">
            <span className="font-semibold">{campaign.name}</span>
            <span className="text-ink-muted"> · {campaign.offer_line} · {campaign.weeks}w · {fmtUSD(campaign.budget)} · ROI </span>
            <span className="font-semibold text-teal-700 num">{fmtPct(aiOut.roi)}</span>
          </Card>

          <Card>
            <CardHeader
              title="Simulation controls"
              right={changed && (
                <Button variant="ghost" size="sm" onClick={() => { setP(aiParams); setAlt(undefined); }}>
                  <Undo2 /> Reset to AI recommended
                </Button>
              )}
            />
            <CardContent className="space-y-4">
              <div>
                <div className="label-caps mb-2">Business objective</div>
                <div className="flex flex-wrap gap-1.5">
                  {OBJECTIVES.map((o) => (
                    <button key={o.id} onClick={() => set("objective", o.id)} className={cn("rounded-full border px-3 py-1 text-[13px] font-medium transition-colors", p.objective === o.id ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-slate-300")}>
                      {o.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <Field label="Market">
                  <NativeSelect value={p.market_id} onChange={(v) => set("market_id", v)} options={MARKETS.map((m) => ({ value: m.id, label: m.footprint === "Cox" ? `${m.name} · Cox` : m.name }))} />
                </Field>
                <Field label="Offer type">
                  <NativeSelect value={p.mechanic_id} onChange={(v) => set("mechanic_id", v)} options={MECHANICS.map((m) => ({ value: m.id, label: m.name }))} />
                </Field>
                <Field label="Speed tier">
                  <Segmented size="md" className="w-full [&>button]:flex-1 [&>button]:whitespace-nowrap [&>button]:px-1" value={p.plan_id} onChange={(v) => set("plan_id", v)} options={PLANS.map((pl) => ({ value: pl.id, label: pl.speed_mbps >= 1000 ? `${pl.speed_mbps / 1000} Gig` : String(pl.speed_mbps) }))} />
                </Field>
                <Field label="Customer segment">
                  <NativeSelect value={p.segment_id} onChange={(v) => set("segment_id", v)} options={SEGMENTS.map((s) => ({ value: s.id, label: s.name }))} />
                </Field>
              </div>
              <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px]">
                <Checkbox checked={p.new_to_spectrum_only} onCheckedChange={(v) => set("new_to_spectrum_only", v === true)} />
                <span title="Excludes existing and recently disconnected households, which lowers subsidy leakage">New-to-Spectrum households only</span>
              </label>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-lg border border-line p-4">
                  <div className="mb-3 text-[13px] font-semibold">Offer settings</div>
                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                    <SliderField label="Discount depth" value={Math.round(p.discount_depth * 100)} display={`${Math.round(p.discount_depth * 100)}%`} min={5} max={60} step={1} minLabel="5%" maxLabel="60%" onChange={(v) => set("discount_depth", v / 100)} />
                    <SliderField label="Duration" value={p.weeks} display={`${p.weeks}w`} min={1} max={12} step={1} minLabel="1w" maxLabel="12w" onChange={(v) => set("weeks", v)} />
                    <SliderField label="Budget" value={p.budget} display={fmtUSD(p.budget)} min={50000} max={2000000} step={10000} minLabel="$50K" maxLabel="$2M" onChange={(v) => set("budget", v)} />
                    <SliderField label="Promo price period" value={p.promo_months} display={`${p.promo_months} mo`} min={3} max={24} step={1} minLabel="3 mo" maxLabel="24 mo" onChange={(v) => set("promo_months", v)} />
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-page/40 p-4">
                  <div className="mb-3 text-[13px] font-semibold">Guardrails</div>
                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                    <SliderField compact tone={breaches.some((b) => b.key === "minRoi") ? "red" : "teal"} label="Min ROI guardrail" value={Math.round(g.minRoi * 100)} display={`${Math.round(g.minRoi * 100)}%`} min={0} max={60} step={1} minLabel="0%" maxLabel="60%" onChange={(v) => setG({ ...g, minRoi: v / 100 })} />
                    <SliderField compact tone={breaches.some((b) => b.key === "maxUtil") ? "red" : "teal"} label="Max install capacity" value={Math.round(g.maxUtil * 100)} display={`${Math.round(g.maxUtil * 100)}%`} min={70} max={100} step={1} minLabel="70%" maxLabel="100%" onChange={(v) => setG({ ...g, maxUtil: v / 100 })} />
                    <SliderField compact tone={breaches.some((b) => b.key === "minArpu") ? "red" : "teal"} label="Min ARPU at connect" value={g.minArpu} display={`$${g.minArpu}`} min={30} max={70} step={1} minLabel="$30" maxLabel="$70" onChange={(v) => setG({ ...g, minArpu: v })} />
                    <SliderField compact tone={breaches.some((b) => b.key === "maxPayback") ? "red" : "teal"} label="Max payback" value={g.maxPayback} display={`${g.maxPayback} mo`} min={6} max={36} step={1} minLabel="6 mo" maxLabel="36 mo" onChange={(v) => setG({ ...g, maxPayback: v })} />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {breaches.length > 0 ? (
            <div className="rounded-card border border-danger/40 bg-danger-50 px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <XCircle className="mt-0.5 size-5 shrink-0 text-danger" />
                  <div>
                    <div className="text-[14px] font-semibold text-danger-700">Guardrail violated – scenario cannot be applied</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] text-danger-700">
                      {breaches.map((b) => (
                        <li key={b.key}>{b.message}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <Button variant="amber" onClick={getAlternative}>
                  <Sparkles /> Get AI alternative
                </Button>
              </div>
              {alt && (
                <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-teal/40 bg-white px-4 py-3">
                  <div className="text-[13px]">
                    <div className="flex items-center gap-2 font-semibold text-teal-700">
                      <Sparkles className="size-3.5" /> Nearest passing scenario
                      <Badge variant="teal">Confidence {Math.round(campaign.predicted.confidence * 100 - 4)}%</Badge>
                    </div>
                    <div className="mt-1 text-ink">
                      Discount depth <b>{Math.round(p.discount_depth * 100)}% → {Math.round(alt.discount_depth * 100)}%</b> · Budget <b>{fmtUSD(p.budget)} → {fmtUSD(alt.budget)}</b>
                      <span className="text-ink-muted"> · ROI {fmtPct(alt.output.roi)} · install capacity {fmtPct(alt.output.utilAfter, 0)} · {fmtNum(alt.output.net)} net connects</span>
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-ink-muted">
                      Rationale: the smallest combined change to discount and budget that keeps every guardrail green.
                    </div>
                  </div>
                  <Button
                    variant="teal"
                    onClick={() => {
                      setP((x) => ({ ...x, discount_depth: alt.discount_depth, budget: alt.budget }));
                      setAlt(undefined);
                      toast("AI alternative applied to the simulation. Review it, then click Apply simulated.", "teal");
                    }}
                  >
                    Use these settings
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-card border border-teal/40 bg-teal-50 px-5 py-3 text-[13.5px] text-teal-700">
              <CheckCircle2 className="size-5" />
              <span className="font-semibold">All guardrails pass.</span>
              <span>
                ROI {fmtPct(simOut.roi)} ≥ {fmtPct(g.minRoi, 0)} · install capacity {fmtPct(simOut.utilAfter, 0)} ≤ {fmtPct(g.maxUtil, 0)} · ARPU ${simOut.arpu.toFixed(0)} ≥ ${g.minArpu} · payback {simOut.payback.toFixed(1)} ≤ {g.maxPayback} months
              </span>
            </div>
          )}

          <Card>
            <CardHeader title="Scenario comparison" subtitle="AI recommended baseline vs your adjusted simulation" />
            <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ScenarioCard
                kind="ai"
                params={aiParams}
                out={aiOut}
                breached={aiBreaches.length > 0}
                confidence={campaign.predicted.confidence}
                action={
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={aiBreaches.length > 0}
                    onClick={() => {
                      setP(aiParams);
                      setAlt(undefined);
                      acceptCampaign(campaign.id);
                      toast(`AI recommendation applied: ${campaign.name} is now Accepted.`, "teal");
                    }}
                  >
                    Apply AI recommended
                  </Button>
                }
              />
              <ScenarioCard
                kind="sim"
                params={p}
                out={simOut}
                compare={aiOut}
                breached={breaches.length > 0}
                action={
                  <Button
                    variant="teal"
                    className="w-full"
                    disabled={breaches.length > 0}
                    title={breaches.length ? "Fix the guardrail breaches first" : undefined}
                    onClick={() => {
                      applyScenario(campaign.id, { ...p, promo_months: p.promo_months });
                      toast(`Simulated scenario applied to ${campaign.name} and marked Accepted.`, "teal");
                    }}
                  >
                    Apply simulated
                  </Button>
                }
              />
            </CardContent>
          </Card>

          <MobileBundle key={campaign.id} out={simOut} budget={p.budget} segmentId={p.segment_id} mechanicId={p.mechanic_id} />
        </div>
      </div>
    </PageShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label-caps mb-1.5">{label}</div>
      {children}
    </div>
  );
}

function SliderField({
  label, value, display, min, max, step, minLabel, maxLabel, onChange, compact, tone = "teal",
}: {
  label: string; value: number; display: string; min: number; max: number; step: number;
  minLabel: string; maxLabel: string; onChange: (v: number) => void; compact?: boolean; tone?: "teal" | "navy" | "red";
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="label-caps truncate" title={label}>{label}</span>
        <span className={cn("font-semibold num", "shrink-0 whitespace-nowrap", compact ? "text-[13px]" : "text-[14px]", tone === "red" && "text-danger")}>{display}</span>
      </div>
      <Slider tone={tone} value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} aria-label={label} />
      <div className="mt-1 flex justify-between text-[11.5px] text-ink-muted">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}

function ScenarioCard({
  kind, params, out, compare, breached, action, rationale, confidence,
}: {
  kind: "ai" | "sim"; params: Params; out: SimOutput; compare?: SimOutput; breached: boolean;
  action: React.ReactNode; rationale?: string; confidence?: number;
}) {
  const mech = mechanicById(params.mechanic_id);
  const metrics: { label: string; value: string; key: keyof SimOutput; better: "up" | "down" | null; danger?: boolean }[] = [
    { label: "Gross connects", value: fmtNum(out.gross), key: "gross", better: "up" },
    { label: "Net incremental", value: fmtNum(out.net), key: "net", better: "up" },
    { label: "24-mo revenue", value: fmtUSD(out.revenue24m), key: "revenue24m", better: "up" },
    { label: "Promo ROI", value: fmtPct(out.roi), key: "roi", better: "up" },
    { label: "ARPU at connect", value: fmtUSDFull(out.arpu, 2), key: "arpu", better: "up" },
    { label: "Payback", value: `${out.payback.toFixed(1)} months`, key: "payback", better: "down" },
    { label: "Subsidy leakage", value: fmtPct(out.leakage), key: "leakage", better: "down" },
    { label: "Install capacity", value: fmtPct(out.utilAfter, 0), key: "utilAfter", better: "down", danger: out.utilAfter > 0.9 },
    { label: "Capacity risk", value: out.capacityRisk, key: "capacityRisk", better: null, danger: out.capacityRisk === "High" },
  ];
  return (
    <div className={cn("flex flex-col rounded-lg border p-4", kind === "ai" ? "border-teal/40 bg-teal-50/50" : breached ? "border-danger/40" : "border-line")}>
      <div className="flex items-center justify-between">
        {kind === "ai" ? (
          <Badge variant="teal" className="ring-1 ring-inset ring-teal/30">
            <Sparkles /> AI recommended
          </Badge>
        ) : (
          <Badge variant="navy">Simulated</Badge>
        )}
        {breached && (
          <Badge variant="red">
            <ShieldAlert /> Guardrail breach
          </Badge>
        )}
      </div>
      <div className="mt-2 text-[12.5px] text-ink-muted">
        {mech.name} · {planById(params.plan_id).name} · {Math.round(params.discount_depth * 100)}% · {params.promo_months} mo · {params.weeks}w · {fmtUSD(params.budget)}
      </div>
      <div className="mt-3 grid flex-1 grid-cols-3 content-start gap-x-4 gap-y-3">
        {metrics.map((m) => {
          const cur = out[m.key] as number;
          const base = compare ? (compare[m.key] as number) : undefined;
          const diff = typeof cur === "number" && base !== undefined ? cur - base : 0;
          const showDiff = m.better && base !== undefined && Math.abs(diff) > 1e-6;
          const good = m.better === "up" ? diff > 0 : diff < 0;
          return (
            <div key={m.label}>
              <div className="label-caps !text-[11px]" title={m.label}>{m.label}</div>
              <div className={cn("mt-0.5 flex items-center gap-1 text-[15px] font-semibold num", m.danger && "text-danger", m.key === "roi" && !m.danger && "text-teal-700")}>
                {m.value}
                {showDiff && (diff > 0 ? <ArrowUp className={cn("size-3.5", good ? "text-teal" : "text-danger")} /> : <ArrowDown className={cn("size-3.5", good ? "text-teal" : "text-danger")} />)}
              </div>
            </div>
          );
        })}
      </div>
      {kind === "ai" && rationale && (
        <div className="mt-3 border-t border-teal/20 pt-2 text-[12.5px] text-ink-muted">
          <span className="font-semibold text-ink">Why: </span>
          {rationale}
          {confidence !== undefined && <span className="ml-1 font-semibold text-teal-700">Confidence {Math.round(confidence * 100)}%.</span>}
        </div>
      )}
      <div className="mt-4">{action}</div>
    </div>
  );
}
