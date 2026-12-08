import * as React from "react";
import { CHANNELS, COMPLETED, INFLIGHT, MARKETS, MECHANICS, PAYMENT_CHANNELS, SEGMENTS, lowestCompetitorPrice, PLANS } from "@/data";
import type { Campaign } from "@/data/types";
import { attributeChannels } from "@/lib/attribution";
import { projectCompleted, projectInflight } from "@/lib/payment";
import { campaignMatches, marketMatches, postEventMatches, type FilterKey, type Filters } from "@/lib/filters";
import { parseISO } from "@/lib/format";
import { inflightHealth, promoRoi, scoreMarkets, summarizeCampaigns, type PortfolioSummary } from "@/lib/kpis";
import { groupBy, sum } from "@/lib/utils";
import { useApp } from "./AppContext";

/** Opportunity scores for the full footprint (stable regardless of filters). */
export const MARKET_SCORES = scoreMarkets(MARKETS, (m) => lowestCompetitorPrice(m.competitor_ids));

export function analyticsFor(fy: number, filters: Filters) {
  const keep = (c: Campaign) => campaignMatches(c, filters) && postEventMatches(c, filters);
  const campaigns = COMPLETED.filter((c) => c.fy === fy && keep(c)).map((c) => projectCompleted(c, filters.payments));
  const prevCampaigns = COMPLETED.filter((c) => c.fy === fy - 1 && keep(c)).map((c) => projectCompleted(c, filters.payments));
  return { campaigns, prevCampaigns, summary: summarizeCampaigns(campaigns), prev: summarizeCampaigns(prevCampaigns) };
}

/**
 * Same as analyticsFor but ignoring ONE filter dimension. The Performance Breakdown uses this so a
 * level (e.g. Market) still lists every peer while the selected items are pinned and highlighted.
 * Every other filter still applies, so the numbers stay consistent with the KPI cards.
 */
export function analyticsOmitting(fy: number, filters: Filters, omit: FilterKey | null) {
  return analyticsFor(fy, omit ? { ...filters, [omit]: [] } : filters);
}

export function useAnalytics() {
  const { fy, filters } = useApp();
  return React.useMemo(() => analyticsFor(fy, filters), [fy, filters]);
}

// ---------------------------------------------------------------------------
// Breakdown at any level (market / offer mechanic / segment / channel)
// ---------------------------------------------------------------------------
export type Level = "campaign" | "market" | "plan" | "mechanic" | "segment" | "channel" | "payment";
export const LEVEL_LABEL: Record<Level, string> = { campaign: "Campaign", market: "Market", plan: "Broadband plan", mechanic: "Offer type", segment: "Customer segment", channel: "Sales channel", payment: "Payment method" };

interface Fact { key: string; invest: number; net: number; rev: number; connects: number; incremental: number; orders: number; leads: number; leadQ: number; campaignIds: string[] }

/**
 * Bill-payment rows: each campaign is projected channel by channel, then rescaled so the channels add back
 * to the campaign (all channels) or to the KPI projection (when channels are selected). That keeps ROI
 * attribution identical to the KPI cards.
 */
function paymentFacts(c: Campaign, payments: string[], selected: string[]): Fact[] {
  const metricsFor = (ids: string[]) => summarizeCampaigns([projectCompleted(c, ids)]).metrics[0];
  const rows = PAYMENT_CHANNELS.map((p) => ({ p, m: metricsFor([p.id]) }));
  const whole = metricsFor([]);
  const kNet = whole.net / (sum(rows.map((r) => r.m.net)) || 1);
  const kRev = whole.revenue24m / (sum(rows.map((r) => r.m.revenue24m)) || 1);
  let out = rows.map(({ p, m }) => ({ key: p.id, invest: m.investment, net: m.net * kNet, rev: m.revenue24m * kRev, connects: m.campaignConnects, incremental: m.incremental, orders: m.campaign.actual!.orders, leads: m.campaign.actual!.leads, leadQ: 0, campaignIds: [c.id] }));
  if (selected.length) {
    const t = metricsFor(selected);
    const sel = out.filter((r) => selected.includes(r.key));
    const fNet = t.net / (sum(sel.map((r) => r.net)) || 1);
    const fRev = t.revenue24m / (sum(sel.map((r) => r.rev)) || 1);
    out = out.map((r) => (selected.includes(r.key) ? { ...r, net: r.net * fNet, rev: r.rev * fRev } : r));
  }
  return out.filter((r) => !payments.length || payments.includes(r.key));
}

function facts(campaigns: Campaign[], s: PortfolioSummary, level: Level, payments: string[] = [], selected: string[] = []): Fact[] {
  if (level === "payment") return campaigns.flatMap((c) => paymentFacts(c, payments, selected));
  if (level === "channel")
    return attributeChannels(campaigns).map((a) => ({
      key: a.channel, invest: a.spend, net: a.net, rev: a.revenue24m, connects: a.connects, incremental: a.incremental,
      orders: a.orders, leads: a.leads, leadQ: a.lead_quality * a.leads, campaignIds: [a.campaign_id],
    }));
  const keyOf = (c: Campaign) => (level === "campaign" ? c.id : level === "market" ? c.market_id : level === "plan" ? c.plan_id : level === "mechanic" ? c.mechanic_id : c.segment_id);
  return s.metrics.map((m) => ({
    key: keyOf(m.campaign), invest: m.investment, net: m.net, rev: m.revenue24m, connects: m.campaignConnects, incremental: m.incremental,
    orders: m.campaign.actual!.orders, leads: m.campaign.actual!.leads, leadQ: 0, campaignIds: [m.campaign.id],
  }));
}

export interface BreakdownRow {
  key: string;
  label: string;
  sub?: string;
  investment: number;
  net: number;
  revenue: number;
  roi: number;
  cpic: number;
  incrementality: number;
  conversion: number;
  share: number;
  leadQuality: number | null;
  yoy: number | null;
  campaignIds: string[];
}

function labelOf(level: Level, key: string, campaigns: Campaign[]): { label: string; sub?: string } {
  if (level === "market") {
    const m = MARKETS.find((x) => x.id === key)!;
    return { label: m.name, sub: `${m.region}` };
  }
  if (level === "plan") {
    const p = PLANS.find((x) => x.id === key)!;
    return { label: p.name, sub: `$${p.year1_price}/mo Year-1 · ${p.speed_mbps >= 1000 ? `${p.speed_mbps / 1000} Gig` : `${p.speed_mbps} Mbps`}` };
  }
  if (level === "mechanic") return { label: MECHANICS.find((x) => x.id === key)!.name };
  if (level === "segment") return { label: SEGMENTS.find((x) => x.id === key)!.name };
  if (level === "channel") return { label: CHANNELS.find((x) => x.id === key)!.name };
  if (level === "payment") return { label: PAYMENT_CHANNELS.find((x) => x.id === key)!.name };
  const c = campaigns.find((x) => x.id === key)!;
  return { label: c.name };
}

function aggregate(fs: Fact[]) {
  const g = groupBy(fs, (f) => f.key);
  return Object.fromEntries(
    Object.entries(g).map(([k, xs]) => {
      const invest = sum(xs.map((x) => x.invest));
      const net = sum(xs.map((x) => x.net));
      const rev = sum(xs.map((x) => x.rev));
      const leads = sum(xs.map((x) => x.leads));
      return [k, { invest, net, rev, connects: sum(xs.map((x) => x.connects)), incremental: sum(xs.map((x) => x.incremental)), orders: sum(xs.map((x) => x.orders)), leads, leadQ: sum(xs.map((x) => x.leadQ)), ids: [...new Set(xs.flatMap((x) => x.campaignIds))], roi: promoRoi(net, net ? rev / net : 0, invest) }];
    }),
  );
}

export function breakdown(level: Level, cur: { campaigns: Campaign[]; summary: PortfolioSummary }, prev: { campaigns: Campaign[]; summary: PortfolioSummary }, payments: string[] = [], selectedPayments: string[] = []): BreakdownRow[] {
  const a = aggregate(facts(cur.campaigns, cur.summary, level, payments, selectedPayments));
  const b = level === "campaign" ? {} : aggregate(facts(prev.campaigns, prev.summary, level, payments, selectedPayments));
  const total = sum(Object.values(a).map((x) => x.invest));
  return Object.entries(a)
    .map(([key, x]) => ({
      key,
      ...labelOf(level, key, cur.campaigns),
      investment: x.invest,
      net: x.net,
      revenue: x.rev,
      roi: x.roi,
      cpic: x.net ? x.invest / x.net : 0,
      incrementality: x.connects ? x.incremental / x.connects : 0,
      conversion: x.leads ? x.orders / x.leads : 0,
      share: total ? x.invest / total : 0,
      leadQuality: level === "channel" && x.leads ? x.leadQ / x.leads : null,
      yoy: (b as Record<string, { roi: number }>)[key] ? x.roi - (b as Record<string, { roi: number }>)[key].roi : null,
      campaignIds: x.ids,
    }))
    .sort((p, q) => q.roi - p.roi);
}

export function mechanicPerformance(summary: PortfolioSummary) {
  const groups = groupBy(summary.metrics, (m) => m.campaign.mechanic_id);
  return Object.entries(groups)
    .map(([id, ms]) => {
      const invest = sum(ms.map((m) => m.investment));
      const net = sum(ms.map((m) => m.net));
      const rev = sum(ms.map((m) => m.revenue24m));
      const incr = sum(ms.map((m) => m.incremental));
      const early = sum(ms.map((m) => m.earlyDisconnects));
      return { mechanic: MECHANICS.find((x) => x.id === id)!, roi: promoRoi(net, net ? rev / net : 0, invest), stay: 1 - early / incr, share: invest / summary.investment, investment: invest, net, count: ms.length };
    })
    .sort((a, b) => b.roi - a.roi);
}

// ---------------------------------------------------------------------------
// Trend: campaign results spread evenly over their in-market days, bucketed by week or month
// ---------------------------------------------------------------------------
export type Grain = "week" | "month";
export interface TrendPoint { label: string; invest: number; net: number; rev: number; roi: number }

export function trendSeries(summary: PortfolioSummary, fy: number, grain: Grain): TrendPoint[] {
  const n = grain === "month" ? 6 : 26;
  const buckets = Array.from({ length: n }, () => ({ invest: 0, net: 0, rev: 0 }));
  const jan1 = new Date(fy, 0, 1).getTime();
  for (const m of summary.metrics) {
    const days = m.campaign.weeks * 7;
    const start = parseISO(m.campaign.start);
    for (let d = 0; d < days; d++) {
      const day = new Date(start.getTime() + d * 86400000);
      const idx = grain === "month" ? day.getMonth() : Math.floor((day.getTime() - jan1) / (7 * 86400000));
      if (idx < 0 || idx >= n) continue;
      buckets[idx].invest += m.investment / days;
      buckets[idx].net += m.net / days;
      buckets[idx].rev += m.revenue24m / days;
    }
  }
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  return buckets.map((b, i) => ({
    label: grain === "month" ? MONTHS[i] : `W${i + 1}`,
    ...b,
    roi: b.invest ? promoRoi(b.net, b.net ? b.rev / b.net : 0, b.invest) : 0,
  }));
}

// ---------------------------------------------------------------------------
export function useInflight() {
  const { filters, launched } = useApp();
  return React.useMemo(
    () => [...INFLIGHT, ...launched].filter((c) => campaignMatches(c, filters)).map((c) => projectInflight(c, filters.payments)).map((c) => ({ campaign: c, health: inflightHealth(c) })),
    [filters, launched],
  );
}

export function useFilteredMarkets() {
  const { filters } = useApp();
  return React.useMemo(() => MARKET_SCORES.filter((s) => marketMatches(s.market.id, filters)), [filters]);
}
