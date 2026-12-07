import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, CheckCircle2, ShieldAlert, Sparkles, Undo2, XCircle } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect, Segmented } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { StatusChip } from "@/components/CampaignBits";
import { HERO_CAMPAIGN_ID, MARKETS, MECHANICS, OBJECTIVES, PLANS, marketById, mechanicById, planById } from "@/data";
import type { Campaign, ObjectiveId } from "@/data/types";
import { fmtNum, fmtPct, fmtUSD } from "@/lib/format";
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
  const DEMO_IDS = new Set(["up-dfw-lock", "up-columbus-movers", "up-lv-launch", "up-sd-bundle", "up-dfw-gift", "up-la-intro"]);
  const shown = list.filter((c) => c.id === campaign.id || c.id === draft?.id || (DEMO_IDS.has(c.id) && campaignMatches(c, filters)));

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
    if (!a) toast("No setting within the slider ranges passes all thresholds. Try another offer type or market.", "red");
  };

  return (
    <PageShell title="Simulation" subtitle="Test a promotion before launch: pick the plan, offer and spend, and see the new broadband connections it should win" filterScope={PLAN_FILTERS}>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* Campaign list */}
        <Card className="flex max-h-[360px] flex-col lg:sticky lg:top-[150px] lg:max-h-[calc(100vh-170px)]">
          <div className="label-caps px-3 pb-2 pt-3">Campaigns ({shown.length})</div>
          <div className="flex-1 space-y-1.5 overflow-y-auto px-2 pb-2">
            {shown.map((c) => {
              const active = c.id === campaign.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setParams({ campaign: c.id })}
                  className={cn("w-full rounded-lg border px-2.5 py-2 text-left transition-colors", active ? "border-navy bg-navy text-white" : "border-line bg-white hover:border-slate-300", c.status === "rejected" && !active && "opacity-50")}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-semibold leading-snug">{c.name}</span>
                    <span className={cn("shrink-0", active && "[&>span]:ring-1 [&>span]:ring-white/40")}><StatusChip c={c} /></span>
                  </div>
                  <div className={cn("mt-1 text-[10.5px] num", active ? "text-slate-300" : "text-ink-muted")}>{marketById(c.market_id).name} · {fmtPct(c.predicted.roi)} ROI</div>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card className="px-4 py-3 text-[13px]">
            <span className="font-semibold">{campaign.name}</span>
            <span className="text-ink-muted"> · {campaign.offer_line} · {campaign.weeks}w · {fmtUSD(campaign.budget)} · ROI </span>
            <span className="font-semibold text-teal-700 num">{fmtPct(aiOut.roi)}</span>
          </Card>

          <Card>
            <CardHeader
              title="Scenario inputs"
              right={changed && (
                <Button variant="ghost" size="sm" onClick={() => { setP(aiParams); setAlt(undefined); }}>
                  <Undo2 /> Reset to AI recommended
                </Button>
              )}
            />
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                <Field label="Objective">
                  <NativeSelect value={p.objective} onChange={(v) => set("objective", v as ObjectiveId)} options={OBJECTIVES.map((o) => ({ value: o.id, label: o.name }))} />
                </Field>
                <Field label="Target ZIP market">
                  <NativeSelect value={p.market_id} onChange={(v) => set("market_id", v)} options={MARKETS.map((m) => ({ value: m.id, label: m.name }))} />
                </Field>
                <Field label="Promotional offer">
                  <NativeSelect value={p.mechanic_id} onChange={(v) => set("mechanic_id", v)} options={MECHANICS.map((m) => ({ value: m.id, label: m.name }))} />
                </Field>
                <Field label="Broadband plan">
                  <Segmented size="md" className="w-full [&>button]:flex-1 [&>button]:whitespace-nowrap [&>button]:px-1" value={p.plan_id} onChange={(v) => set("plan_id", v)} options={PLANS.map((pl) => ({ value: pl.id, label: pl.speed_mbps >= 1000 ? `${pl.speed_mbps / 1000} Gig` : `${pl.speed_mbps} Mbps` }))} />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-3">
                <SliderField label="Promo period" value={p.promo_months} display={`${p.promo_months} months`} min={3} max={24} step={1} minLabel="3 mo" maxLabel="24 mo" onChange={(v) => set("promo_months", v)} />
                <SliderField label="Campaign length" value={p.weeks} display={`${p.weeks}w`} min={1} max={12} step={1} minLabel="1w" maxLabel="12w" onChange={(v) => set("weeks", v)} />
                <SliderField label="Budget" value={p.budget} display={fmtUSD(p.budget)} min={50000} max={2000000} step={10000} minLabel="$50K" maxLabel="$2M" onChange={(v) => set("budget", v)} />
              </div>
              <details className="rounded-lg border border-line bg-page/40 px-3 py-2" open={breaches.length > 0}>
                <summary className="cursor-pointer text-[12px] font-semibold">Guardrails <span className="font-normal text-ink-muted">· limits a scenario must stay within</span></summary>
                <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2 lg:grid-cols-4">
                  <SliderField compact tone={breaches.some((b) => b.key === "minRoi") ? "red" : "teal"} label="Min return on promo spend" value={Math.round(g.minRoi * 100)} display={`${Math.round(g.minRoi * 100)}%`} min={0} max={60} step={1} minLabel="0%" maxLabel="60%" onChange={(v) => setG({ ...g, minRoi: v / 100 })} />
                  <SliderField compact tone={breaches.some((b) => b.key === "maxPayback") ? "red" : "teal"} label="Max payback period" value={g.maxPayback} display={`${g.maxPayback} months`} min={6} max={36} step={1} minLabel="6 mo" maxLabel="36 mo" onChange={(v) => setG({ ...g, maxPayback: v })} />
                  <SliderField compact tone={breaches.some((b) => b.key === "maxUtil") ? "red" : "teal"} label="Max technician install load" value={Math.round(g.maxUtil * 100)} display={`${Math.round(g.maxUtil * 100)}%`} min={70} max={100} step={1} minLabel="70%" maxLabel="100%" onChange={(v) => setG({ ...g, maxUtil: v / 100 })} />
                  <SliderField compact tone={breaches.some((b) => b.key === "minArpu") ? "red" : "teal"} label="Min monthly bill (ARPU)" value={g.minArpu} display={`$${g.minArpu}`} min={30} max={70} step={1} minLabel="$30" maxLabel="$70" onChange={(v) => setG({ ...g, minArpu: v })} />
                </div>
              </details>
            </CardContent>
          </Card>

          <PricePanel p={p} ai={aiParams} out={simOut} aiOut={aiOut} onChange={(d) => set("discount_depth", d)} />

          {breaches.length > 0 ? (
            <div className="rounded-card border border-danger/40 bg-danger-50 px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <XCircle className="mt-0.5 size-5 shrink-0 text-danger" />
                  <div>
                    <div className="text-[13px] font-semibold text-danger-700">Guardrail breached: this scenario cannot be applied</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] text-danger-700">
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
                  <div className="text-[12px]">
                    <div className="flex items-center gap-2 font-semibold text-teal-700">
                      <Sparkles className="size-3.5" /> Nearest passing scenario
                    </div>
                    <div className="mt-1 text-ink">
                      Monthly price discount <b>{Math.round(p.discount_depth * 100)}% → {Math.round(alt.discount_depth * 100)}%</b> · Budget <b>{fmtUSD(p.budget)} → {fmtUSD(alt.budget)}</b>
                      <span className="text-ink-muted"> · ROI {fmtPct(alt.output.roi)} · technician install load {fmtPct(alt.output.utilAfter, 0)} · {fmtNum(alt.output.net)} incremental connections</span>
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-ink-muted">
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
            <div className="flex items-center gap-3 rounded-card border border-teal/40 bg-teal-50 px-5 py-3 text-[12.5px] text-teal-700">
              <CheckCircle2 className="size-5" />
              <span className="font-semibold">All guardrails pass.</span>
              <span>
                ROI {fmtPct(simOut.roi)} ≥ {fmtPct(g.minRoi, 0)} · technician install load {fmtPct(simOut.utilAfter, 0)} ≤ {fmtPct(g.maxUtil, 0)} · ARPU ${simOut.arpu.toFixed(0)} ≥ ${g.minArpu} · payback {simOut.payback.toFixed(1)} ≤ {g.maxPayback} months
              </span>
            </div>
          )}

          <Card>
            <CardHeader title="Scenario comparison" subtitle="AI recommended promotion vs your what-if" />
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
        </div>
      </div>
    </PageShell>
  );
}

/** Current plan price and what happens to connections and return as the promo price is lowered or raised. */
function PricePanel({ p, ai, out, aiOut, onChange }: { p: Params; ai: Params; out: SimOutput; aiOut: SimOutput; onChange: (depth: number) => void }) {
  const plan = planById(p.plan_id);
  const list = plan.list_price;
  const priceOf = (d: number) => Math.round(list * (1 - d));
  const minP = priceOf(0.6), maxP = priceOf(0.05);
  const price = priceOf(p.discount_depth);
  const aiPrice = priceOf(ai.discount_depth);
  const off = list - price;
  const diff = price - aiPrice;
  const steps = [-10, -5, 0, 5, 10].map((o) => Math.min(maxP, Math.max(minP, price + o)));
  const points = Array.from(new Set(steps)).map((pr) => {
    const d = Math.min(0.6, Math.max(0.05, 1 - pr / list));
    return { pr, o: simulate(toInput({ ...p, discount_depth: d })), d };
  });
  const dConn = out.gross - aiOut.gross;
  return (
    <Card>
      <CardHeader title="Plan price" subtitle={`${plan.name} (${plan.speed_mbps >= 1000 ? `${plan.speed_mbps / 1000} Gig` : `${plan.speed_mbps} Mbps`}): move the promo price and see the impact`} />
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Standard price", `${fmtUSD(list)}/mo`, "after the promo period"],
            ["Promo price", `${fmtUSD(price)}/mo`, `${p.promo_months} months for new customers`],
            ["Price reduction", `${fmtUSD(off)}/mo off`, `${Math.round(p.discount_depth * 100)}% below standard`],
            ["vs AI recommended", diff === 0 ? "Same price" : `${diff < 0 ? "-" : "+"}${fmtUSD(Math.abs(diff))}/mo`, `AI price ${fmtUSD(aiPrice)}/mo`],
          ].map(([l, v, n]) => (
            <div key={l} className="rounded-lg border border-line bg-page/40 px-3 py-2">
              <div className="label-caps">{l}</div>
              <div className="mt-0.5 text-[16px] font-semibold num">{v}</div>
              <div className="text-[10.5px] text-ink-muted">{n}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 items-center gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-3"><SliderField label="Promo price per month" value={price} display={`${fmtUSD(price)}/mo`} min={minP} max={maxP} step={1} minLabel={fmtUSD(minP)} maxLabel={fmtUSD(maxP)} onChange={(v) => onChange(Math.min(0.6, Math.max(0.05, 1 - v / list)))} />
          <p className="rounded-md bg-page/60 px-3 py-2 text-[11.5px] text-ink-muted">
            {dConn === 0 ? "At the AI recommended price." : `${fmtNum(Math.abs(dConn))} ${dConn > 0 ? "more" : "fewer"} connections than the AI recommended price.`}
            {" "}A lower price wins more connections but cuts return on spend.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="border-y border-line bg-page/60">
              <tr><th className="th">Promo price</th><th className="th text-right">New connections</th><th className="th text-right">Return on spend</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map(({ pr, o }) => (
                <tr key={pr} className={cn(pr === price && "bg-teal-50/60 font-semibold")}>
                  <td className="td num">{fmtUSD(pr)}/mo{pr === price && <span className="ml-1.5 text-[10.5px] font-medium text-teal-700">selected</span>}{pr === aiPrice && <span className="ml-1.5 text-[10.5px] font-medium text-info">AI</span>}</td>
                  <td className="td text-right num">{fmtNum(o.gross)}</td>
                  <td className={cn("td text-right num", o.roi < 0.25 && "text-amber-600")}>{fmtPct(o.roi)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      </CardContent>
    </Card>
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
      <div className="mb-2 flex items-baseline justify-between">
        <span className="label-caps">{label}</span>
        <span className={cn("ml-2 shrink-0 font-semibold num", compact ? "text-[12px]" : "text-[13px]", tone === "red" && "text-danger")}>{display}</span>
      </div>
      <Slider tone={tone} value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} aria-label={label} />
      <div className="mt-1 flex justify-between text-[10.5px] text-ink-muted">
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
    { label: "Connections", value: fmtNum(out.gross), key: "gross", better: "up" },
    { label: "Incremental", value: fmtNum(out.net), key: "net", better: "up" },
    { label: "24-mo revenue", value: fmtUSD(out.revenue24m), key: "revenue24m", better: "up" },
    { label: "Return on spend", value: fmtPct(out.roi), key: "roi", better: "up" },
    { label: "Payback", value: `${out.payback.toFixed(1)} months`, key: "payback", better: "down" },
    { label: "Install load", value: fmtPct(out.utilAfter, 0), key: "utilAfter", better: "down", danger: out.utilAfter > 0.9 },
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
      <div className="mt-2 text-[11.5px] text-ink-muted">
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
              <div className="label-caps !text-[10px]" title={m.label}>{m.label}</div>
              <div className={cn("mt-0.5 flex items-center gap-1 text-[14px] font-semibold num", m.danger && "text-danger", m.key === "roi" && !m.danger && "text-teal-700")}>
                {m.value}
                {showDiff && (diff > 0 ? <ArrowUp className={cn("size-3.5", good ? "text-teal" : "text-danger")} /> : <ArrowDown className={cn("size-3.5", good ? "text-teal" : "text-danger")} />)}
              </div>
            </div>
          );
        })}
      </div>
      {kind === "ai" && rationale && (
        <div className="mt-3 border-t border-teal/20 pt-2 text-[11.5px] text-ink-muted">
          <span className="font-semibold text-ink">Why: </span>
          {rationale}
          {confidence !== undefined && <span className="ml-1 font-semibold text-teal-700">Confidence {Math.round(confidence * 100)}%.</span>}
        </div>
      )}
      <div className="mt-4">{action}</div>
    </div>
  );
}
