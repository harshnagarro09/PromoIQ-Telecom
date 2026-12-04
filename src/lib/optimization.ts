/**
 * Promotion-optimization helpers used on Post-Event Analysis, Simulation and In-Flight:
 *  - Lead priority by likelihood to buy (In-Flight)
 *  - Internet + Mobile bundle impact (Simulation)
 * All assumptions are named constants so they can be replaced with real Charter data later.
 */
import type { Campaign, Segment } from "@/data/types";
import { intentDistribution } from "@/data/funnel";
import { SEGMENTS } from "@/data/reference";
import type { SimOutput } from "./simulation";

// ---------------------------------------------------------------------------
// 2. Lead priority
// ---------------------------------------------------------------------------
export const LEAD_TIERS = [
  { id: "high", label: "Ready to buy", range: "likelihood score 70–100", from: 7, to: 10, rel: 2.1, followUp: 0.25, action: "Call or text within 24 hours with the best-fit plan" },
  { id: "medium", label: "Considering", range: "likelihood score 40–69", from: 4, to: 7, rel: 0.95, followUp: 0.1, action: "Personalised email or SMS reminder with the offer" },
  { id: "low", label: "Just browsing", range: "likelihood score 0–39", from: 0, to: 4, rel: 0.3, followUp: 0.02, action: "Low-cost digital nurture, no extra discount" },
] as const;

/**
 * Splits a live campaign's leads into tiers. Leads to date are estimated from orders and the market's
 * lead-to-order rate; the tier shares come from the segment's purchase-intent profile.
 */
export function leadPriority(campaigns: { campaign: Campaign; conversion: number }[]) {
  const leadsBySeg: Record<string, number> = {};
  let leads = 0, orders = 0;
  for (const { campaign: c, conversion } of campaigns) {
    const f = c.inflight!;
    const l = conversion ? f.orders_to_date / conversion : 0;
    leadsBySeg[c.segment_id] = (leadsBySeg[c.segment_id] ?? 0) + l;
    leads += l;
    orders += f.orders_to_date;
  }
  const dist = intentDistribution(leadsBySeg);
  const raw = LEAD_TIERS.map((t) => dist.slice(t.from, t.to).reduce((a, d) => a + SEGMENTS.reduce((x, s) => x + Number(d[s.id]), 0), 0));
  const totalRaw = raw.reduce((a, b) => a + b, 0) || 1;
  const share = raw.map((v) => v / totalRaw);
  const conv = leads ? orders / leads : 0;
  const norm = LEAD_TIERS.reduce((a, t, i) => a + share[i] * t.rel, 0) || 1;
  const tiers = LEAD_TIERS.map((t, i) => {
    const tierLeads = leads * share[i];
    const tierConv = Math.min(0.95, (conv * t.rel) / norm);
    const ordered = tierLeads * tierConv;
    const open = tierLeads - ordered;
    return { ...t, share: share[i], leads: tierLeads, ordered, open, extraOrders: open * t.followUp };
  });
  return { leads, orders, tiers };
}

// ---------------------------------------------------------------------------
// 3. Internet + Mobile bundle
// ---------------------------------------------------------------------------
/** Profit from one extra Mobile line over 24 months ($30/mo × 24 × 45% margin). */
export const MOBILE_LINE_PROFIT_24M = 30 * 24 * 0.45;
/** Bundle incentive: $5/mo off the Mobile line for 12 months. */
export const BUNDLE_CREDIT = 5 * 12;
/** Share of not-yet-Mobile customers who take a line when the bundle is offered. */
export const BUNDLE_TAKE_UP = 0.35;

export function bundleImpact(out: SimOutput, budget: number, segment: Segment) {
  const organic = segment.bundle_propensity * 0.7; // would add Mobile anyway
  const withBundle = organic + (1 - organic) * BUNDLE_TAKE_UP;
  const extraLines = out.net * (withBundle - organic);
  const creditCost = out.net * withBundle * BUNDLE_CREDIT;
  const baseProfit = (out.roi + 1) * budget; // ROI = (profit − spend) / spend
  const spendWith = budget + creditCost;
  const roiWith = (baseProfit + extraLines * MOBILE_LINE_PROFIT_24M - spendWith) / spendWith;
  return { organic, withBundle, extraLines, creditCost, extraProfit: extraLines * MOBILE_LINE_PROFIT_24M, roiWithout: out.roi, roiWith, spendWith };
}
