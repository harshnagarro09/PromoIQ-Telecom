/**
 * Campaign simulation model. Recomputed live on every slider change.
 *
 *   lift_connects = market.base_lift * sqrt(budget / 100000) * (discount_depth_pct / 20)^0.6
 *                   * mechanic.multiplier * objective.multiplier * min(duration_weeks / 8, 1.3)
 *                   * segment.response_multiplier
 *   gross_connects = market.baseline_connects_per_week * duration_weeks + lift_connects
 *   net_incremental_connects = lift_connects * (1 - mechanic.early_disconnect_rate)
 *   subsidy_leakage_pct = baseline_connects / gross_connects
 *   arpu_at_connect = plan.list_price - monthly_discount
 *   promo_ROI = (net_incremental_connects * value_24m * margin_pct - promo_investment) / promo_investment
 *   install_util_after = market.install_util + gross_connects / market.install_slots_in_window
 *   payback_months = (promo_investment / net_incremental_connects) / (arpu_at_connect * margin_pct)
 *
 * The segment response multiplier and the "new-to-Spectrum only" baseline reduction are the
 * only additions to the brief's formula; both are 1.0-neutral for the average segment.
 */
import type { Market, ObjectiveId } from "@/data/types";
import { mechanicById, objectiveById, planById, segmentById } from "@/data/reference";
import {
  arpuAtConnect,
  capacityRisk,
  costPerIncrementalConnect,
  monthlyDiscount,
  netIncrementalConnects,
  paybackMonths,
  promoRoi,
  subscriberValue24m,
  subsidyLeakage,
  MARGIN_PCT,
} from "./kpis";

export interface SimInput {
  market: Market;
  mechanic_id: string;
  plan_id: string;
  segment_id: string;
  objective: ObjectiveId;
  discount_depth: number; // fraction
  promo_months: number;
  weeks: number;
  budget: number;
  new_to_spectrum_only: boolean;
}

export interface SimOutput {
  lift: number;
  baseline: number;
  gross: number;
  net: number;
  leakage: number;
  arpu: number;
  value24m: number;
  revenue24m: number;
  roi: number;
  utilAfter: number;
  payback: number;
  cpic: number;
  capacityRisk: "Low" | "Medium" | "High";
  stay90d: number;
}

export interface Guardrails {
  minRoi: number;
  maxUtil: number;
  minArpu: number;
  maxPayback: number;
}
export const DEFAULT_GUARDRAILS: Guardrails = { minRoi: 0.15, maxUtil: 0.9, minArpu: 40, maxPayback: 24 };

/** Only five Cox markets benefit from the Cox-launch objective. */
function objectiveMultiplier(objective: ObjectiveId, market: Market) {
  const base = objectiveById(objective).multiplier;
  if (objective === "cox-launch" && market.footprint !== "Cox") return 0.85;
  return base;
}

export function liftConnects(i: SimInput): number {
  const mech = mechanicById(i.mechanic_id);
  const seg = segmentById(i.segment_id);
  return (
    i.market.base_lift *
    Math.sqrt(i.budget / 100000) *
    Math.pow((i.discount_depth * 100) / 20, 0.6) *
    mech.multiplier *
    objectiveMultiplier(i.objective, i.market) *
    Math.min(i.weeks / 8, 1.3) *
    seg.response_multiplier
  );
}

export function simulate(i: SimInput): SimOutput {
  const mech = mechanicById(i.mechanic_id);
  const plan = planById(i.plan_id);
  const lift = liftConnects(i);
  const baseline = i.market.baseline_connects_per_week * i.weeks * (i.new_to_spectrum_only ? 0.72 : 1);
  const gross = baseline + lift;
  const net = netIncrementalConnects(lift, mech.early_disconnect_rate);
  const discount = monthlyDiscount(plan.list_price, i.discount_depth);
  const arpu = arpuAtConnect(plan.list_price, discount);
  const value24m = subscriberValue24m(plan.list_price, discount, i.promo_months, mech.early_disconnect_rate);
  const roi = promoRoi(net, value24m, i.budget);
  const utilAfter = i.market.install_util + gross / (i.market.install_slots_per_week * i.weeks);
  const cpic = costPerIncrementalConnect(i.budget, net);
  return {
    lift,
    baseline,
    gross,
    net,
    leakage: subsidyLeakage(baseline, gross),
    arpu,
    value24m,
    revenue24m: net * value24m,
    roi,
    utilAfter,
    payback: paybackMonths(cpic, arpu),
    cpic,
    capacityRisk: capacityRisk(utilAfter),
    stay90d: 1 - mech.early_disconnect_rate,
  };
}

export interface Breach {
  key: keyof Guardrails;
  message: string;
}

export function checkGuardrails(o: SimOutput, g: Guardrails): Breach[] {
  const out: Breach[] = [];
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  if (o.roi < g.minRoi)
    out.push({ key: "minRoi", message: `Predicted promo ROI ${(o.roi * 100).toFixed(1)}% is below the minimum of ${pct(g.minRoi)}.` });
  if (o.utilAfter > g.maxUtil)
    out.push({ key: "maxUtil", message: `Predicted install capacity ${pct(o.utilAfter)} exceeds the maximum of ${pct(g.maxUtil)}.` });
  if (o.arpu < g.minArpu)
    out.push({ key: "minArpu", message: `ARPU at connect $${o.arpu.toFixed(2)} is below the minimum of $${g.minArpu}.` });
  if (o.payback > g.maxPayback)
    out.push({ key: "maxPayback", message: `Payback of ${o.payback.toFixed(1)} months exceeds the maximum of ${g.maxPayback} months.` });
  return out;
}

/**
 * "Get AI alternative": searches discount depth (1-pt steps) and budget ($10K steps) for the
 * nearest settings that pass every guardrail. Distance is normalised by each slider's range.
 */
export function findAlternative(i: SimInput, g: Guardrails) {
  let best: { discount_depth: number; budget: number; output: SimOutput; distance: number } | null = null;
  for (let d = 5; d <= 50; d++) {
    for (let b = 50000; b <= 2000000; b += 10000) {
      const cand = { ...i, discount_depth: d / 100, budget: b };
      const out = simulate(cand);
      if (checkGuardrails(out, g).length) continue;
      const distance = Math.abs(d / 100 - i.discount_depth) / 0.45 + Math.abs(b - i.budget) / 1950000;
      if (!best || distance < best.distance - 1e-9 || (Math.abs(distance - best.distance) < 1e-9 && out.net > best.output.net))
        best = { discount_depth: d / 100, budget: b, output: out, distance };
    }
  }
  return best;
}

/** Solves the market base lift so a reference scenario predicts exactly `targetRoi` (ROI is linear in base lift). */
export function calibrateBaseLift(i: SimInput, targetRoi: number): number {
  const unit = simulate({ ...i, market: { ...i.market, base_lift: 1 } });
  const neededNet = ((1 + targetRoi) * i.budget) / (unit.value24m * MARGIN_PCT);
  return neededNet / unit.net;
}
