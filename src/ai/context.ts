/**
 * Builds a compact, deterministic snapshot of the mock data for the AI Advisor.
 * Canned answers read from it, and the Anthropic provider sends it as cached system context.
 */
import { COMPLETED, INFLIGHT, SEED_ALERTS, marketById, mechanicById, segmentById } from "@/data";
import type { Alert, Campaign } from "@/data/types";
import { inflightHealth, summarizeCampaigns } from "@/lib/kpis";
import { MARKET_SCORES, mechanicPerformance } from "@/state/selectors";

export function buildDataContext(upcoming: Campaign[], alerts: Alert[] = SEED_ALERTS) {
  const fy26 = summarizeCampaigns(COMPLETED.filter((c) => c.fy === 2026));
  const r = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
  return {
    note: "All figures are fictional demo data for PromoIQ – Telecom (Spectrum Residential Internet). Today is Sep 15, 2026.",
    portfolio_fy2026_jan_jun: {
      campaigns: fy26.count,
      promo_investment_usd: Math.round(fy26.investment),
      avg_promo_roi: r(fy26.avgRoi),
      lead_to_order_conversion: r(fy26.conversion),
      conversion_target: 0.3,
      net_incremental_connects: fy26.net,
      cost_per_incremental_connect_usd: Math.round(fy26.cpic),
      value_24m_usd: Math.round(fy26.value24m),
      internet_mobile_attach: r(fy26.attach),
    },
    completed_campaigns: fy26.metrics.map((m) => ({
      name: m.campaign.name,
      market: marketById(m.campaign.market_id).name,
      mechanic: mechanicById(m.campaign.mechanic_id).name,
      segment: segmentById(m.campaign.segment_id).name,
      investment_usd: m.investment,
      roi: r(m.roi),
      net_incremental_connects: m.net,
      incrementality: r(m.incrementality),
      stay_90d: r(m.stay90d),
    })),
    mechanics: mechanicPerformance(fy26).map((x) => ({ mechanic: x.mechanic.name, roi: r(x.roi), stay_90d: r(x.stay), spend_share: r(x.share) })),
    markets: MARKET_SCORES.map((s) => ({
      market: s.market.name,
      region: s.market.region,
      footprint: s.market.footprint,
      type: s.market.market_type,
      passings: s.market.passings,
      penetration: r(s.penetration),
      fiber_overlap: r(s.market.fiber_overlap_pct),
      opportunity_score: Math.round(s.score),
      approach: s.approach,
    })),
    in_flight: INFLIGHT.map((c) => {
      const h = inflightHealth(c);
      return { name: c.name, day: `${c.inflight!.day}/${c.inflight!.total_days}`, orders_vs_plan: r(h.ovp), health: h.score, status: h.status, flags: c.inflight!.flags, budget_usd: c.budget };
    }),
    upcoming: upcoming.map((c) => ({
      name: c.name,
      status: c.status,
      start: c.start,
      weeks: c.weeks,
      budget_usd: c.budget,
      predicted_roi: r(c.predicted.roi),
      predicted_net_connects: c.predicted.connects,
      zip_clusters: c.zip_cluster_ids,
      segment: segmentById(c.segment_id).name,
      attention_reason: c.attention_reason ?? null,
    })),
    active_alerts: alerts.filter((a) => a.status === "active").map((a) => ({ id: a.id, severity: a.severity, type: a.type, title: a.title, impact: a.impact_label, market: marketById(a.market_id).name })),
    guardrails: { min_roi: 0.15, max_install_capacity: 0.9, min_arpu_usd: 40, max_payback_months: 18 },
  };
}
