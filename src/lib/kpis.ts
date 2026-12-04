/**
 * PromoIQ – Telecom KPI library.
 *
 * EVERY KPI formula used anywhere in the app lives here, so numbers agree on every screen.
 * Screens never compute a KPI inline; they call these functions on (filtered) mock data.
 */
import type { Campaign, ChannelResult, FunnelSnapshot, Market, ZipCluster } from "@/data/types";
import { clamp, mean, sum } from "./utils";

// ---------------------------------------------------------------------------
// Model constants
// ---------------------------------------------------------------------------
/** Contribution margin applied to subscriber revenue. */
export const MARGIN_PCT = 0.63;
/** Share of orders that become completed installs. */
export const ORDER_TO_INSTALL = 0.93;
/** Monthly attrition after the 90-day window (used in the 24-month value curve). */
export const POST_90D_ATTRITION = 0.016;
export const VALUE_HORIZON_MONTHS = 24;
export const CONVERSION_TARGET = 0.3;

export type Direction = "up" | "down" | "n/a" | "keep under 90%";
export interface KpiDef {
  group: string;
  name: string;
  definition: string;
  formula: string;
  unit: string;
  better: Direction;
  /** Where the inputs come from once real Charter data is connected. */
  source: string;
}

export const KPI_DICTIONARY: KpiDef[] = [
  { group: "Acquisition", name: "Gross connects", definition: "New Internet installs completed in the period", formula: "count(installs)", unit: "#", better: "up", source: "Billing / order management: completed installs by account and date" },
  { group: "Acquisition", name: "Campaign connects", definition: "Connects attributed to a campaign's offer code or exposure", formula: "count(installs with campaign_id)", unit: "#", better: "up", source: "Order management: installs carrying the campaign offer code or exposure ID" },
  { group: "Acquisition", name: "Baseline connects", definition: "Connects the control (holdout) group predicts without the offer", formula: "control_rate x exposed_households", unit: "#", better: "n/a", source: "Test design: holdout (control) cell order rate × exposed households" },
  { group: "Acquisition", name: "Incremental connects", definition: "Campaign connects above baseline", formula: "campaign_connects - baseline_connects", unit: "#", better: "up", source: "Derived from campaign connects and holdout baseline" },
  { group: "Acquisition", name: "Net incremental connects", definition: "Incremental connects still active at day 90", formula: "incremental_connects x (1 - early_disconnect_rate)", unit: "#", better: "up", source: "Billing: day-90 account status of incremental connects" },
  { group: "Acquisition", name: "Incrementality", definition: "Share of campaign connects the offer actually caused", formula: "incremental_connects / campaign_connects", unit: "%", better: "up", source: "Derived from campaign connects and holdout baseline" },
  { group: "Acquisition", name: "Subsidy leakage", definition: "Share of discounted connects that would have come at full price", formula: "baseline_connects / campaign_connects", unit: "%", better: "down", source: "Derived from campaign connects and holdout baseline" },
  { group: "Conversion", name: "Lead-to-order conversion", definition: "Orders as a share of qualified leads (21% today, 30% target)", formula: "orders / qualified_leads", unit: "%", better: "up", source: "CRM: qualified leads · order management: orders" },
  { group: "Conversion", name: "Serviceability rate", definition: "Address checks that are serviceable", formula: "serviceable_checks / address_checks", unit: "%", better: "up", source: "Web analytics address-check events + serviceability (address) database" },
  { group: "Conversion", name: "Checkout abandonment", definition: "Carts that do not become orders", formula: "1 - orders / carts", unit: "%", better: "down", source: "Web analytics: cart and order events" },
  { group: "Conversion", name: "Abandonment recovery rate", definition: "Abandoned carts that order within 14 days after a reminder or incentive", formula: "recovered_orders / abandoned_carts_contacted", unit: "%", better: "up", source: "Marketing automation: abandoned carts contacted + orders within 14 days" },
  { group: "Conversion", name: "Order-to-install rate", definition: "Orders that become completed installs", formula: "installs / orders", unit: "%", better: "up", source: "Order management orders + billing install dates" },
  { group: "Conversion", name: "Intent score", definition: "Predicted probability a visitor or lead orders", formula: "model output x 100", unit: "0-100", better: "n/a", source: "Propensity model on clickstream and CRM features" },
  { group: "Conversion", name: "Uplift score", definition: "Increase in order probability caused by the offer", formula: "P(order | offer) - P(order | no offer)", unit: "pp", better: "up", source: "Uplift model trained on randomised offer vs holdout tests" },
  { group: "Value", name: "ARPU at connect", definition: "Average monthly Internet revenue per new connect after the discount", formula: "list_price - monthly_discount", unit: "$/mo", better: "up", source: "Billing: first full invoice Internet charges after discounts" },
  { group: "Value", name: "24-month subscriber value", definition: "Expected revenue per connect over 24 months, allowing for disconnects", formula: "sum over months 1-24 of monthly_revenue x survival(month)", unit: "$", better: "up", source: "Billing revenue + cohort disconnect (survival) curves" },
  { group: "Value", name: "Internet + Mobile attach", definition: "New Internet connects that also take a Spectrum Mobile line", formula: "connects_with_mobile / connects", unit: "%", better: "up", source: "Billing: new Internet accounts with a Spectrum Mobile line within 30 days" },
  { group: "Value", name: "Speed tier mix", definition: "Connects on 500 Mbps or faster", formula: "connects_500plus / connects", unit: "%", better: "up", source: "Order management: speed tier at connect" },
  { group: "Cost", name: "Promo investment", definition: "Full cost of a campaign", formula: "discount_cost + gift_cards + waived_fees + equipment + media", unit: "$", better: "n/a", source: "Finance promo ledger (discounts, cards, waived fees, equipment) + media spend" },
  { group: "Cost", name: "Promo ROI", definition: "Return on promo investment from net incremental connects", formula: "(net_incremental x value_24m x margin - promo_investment) / promo_investment", unit: "%", better: "up", source: "Derived from net incremental connects, 24-month value, margin and promo investment" },
  { group: "Cost", name: "Cost per incremental connect", definition: "What each truly extra customer cost", formula: "promo_investment / net_incremental_connects", unit: "$", better: "down", source: "Derived from promo investment and net incremental connects" },
  { group: "Cost", name: "Customer acquisition cost", definition: "All-in cost per gross connect", formula: "(marketing + sales + promo) / gross_connects", unit: "$", better: "down", source: "Finance: marketing, sales commission and promo cost · billing: gross connects" },
  { group: "Cost", name: "Payback months", definition: "Months for margin to repay the acquisition cost", formula: "cost_per_incremental_connect / (arpu_at_connect x margin)", unit: "months", better: "down", source: "Derived from cost per incremental connect, ARPU at connect and margin" },
  { group: "Cost", name: "Discount depth", definition: "Offer discount versus standard rate", formula: "monthly_discount / list_price", unit: "%", better: "n/a", source: "Offer catalog: standard rate vs offer price" },
  { group: "Market", name: "Serviceable passings", definition: "Homes and businesses Spectrum can serve in the market", formula: "count(passings)", unit: "#", better: "n/a", source: "Footprint / serviceability database" },
  { group: "Market", name: "Penetration", definition: "Internet customers as a share of passings", formula: "internet_customers / passings", unit: "%", better: "up", source: "Billing Internet customers ÷ footprint passings" },
  { group: "Market", name: "Fiber overlap", definition: "Passings where a fiber competitor also serves", formula: "passings_with_fiber / passings", unit: "%", better: "n/a", source: "Competitive footprint data (e.g. public broadband maps) matched to passings" },
  { group: "Market", name: "Opportunity score", definition: "Ranks where an extra promo dollar adds the most connects", formula: "0.35 x headroom + 0.25 x demand + 0.20 x new_movers - 0.20 x competitive_pressure (each scaled 0-100)", unit: "0-100", better: "up", source: "Derived from penetration, demand (search, address checks), mover data and competitive pressure" },
  { group: "Market", name: "New-mover capture rate", definition: "New-mover households in footprint that connect within 60 days", formula: "new_mover_connects / new_mover_households", unit: "%", better: "up", source: "Mover data (change-of-address feeds) matched to new connects" },
  { group: "Operations", name: "Install capacity utilisation", definition: "Technician slots booked in a window", formula: "booked_slots / available_slots", unit: "%", better: "keep under 90%", source: "Workforce management: booked vs available technician slots" },
  { group: "Operations", name: "Install backlog", definition: "Days until the next free install slot", formula: "next_open_slot_date - today", unit: "days", better: "down", source: "Workforce management: next open install slot" },
  { group: "Campaign health", name: "Orders vs plan", definition: "Orders to date against plan to date", formula: "orders_to_date / planned_orders_to_date", unit: "%", better: "up", source: "Order management actuals vs campaign plan" },
  { group: "Campaign health", name: "Health score", definition: "Composite live score", formula: "40% orders_vs_plan + 25% connects_vs_predicted + 15% cost_vs_plan + 10% capacity + 10% competitor (each 0-100)", unit: "0-100", better: "up", source: "Derived from orders, connects, cost, capacity and competitor signals" },
  { group: "Campaign health", name: "Confidence score", definition: "Model confidence in a recommendation's prediction", formula: "model output", unit: "%", better: "up", source: "Model output (width of the prediction interval)" },
  { group: "Channel", name: "Lead quality score", definition: "Average intent score of a channel's leads", formula: "mean(intent_score)", unit: "0-100", better: "up", source: "CRM leads scored by the intent model" },
  { group: "Channel", name: "Cost per order", definition: "Channel spend per order", formula: "channel_spend / orders", unit: "$", better: "down", source: "Media spend by channel ÷ attributed orders" },
  { group: "Post-event", name: "New customers won", definition: "New broadband customers who signed up because of the promotion and were still active after 90 days. Customers who would have joined anyway are not counted.", formula: "Promo connects − baseline (would have joined anyway) − customers who left within 90 days", unit: "#", better: "up", source: "Order management + holdout (control) group + billing day-90 status" },
  { group: "Post-event", name: "Return on promo spend", definition: "Profit earned on every $1 of promo money, after the $1 is paid back. 50% means each $1 spent came back as $1.50.", formula: "(Incremental net adds × 24-month value × margin − promo spend) ÷ promo spend", unit: "%", better: "up", source: "Derived from net adds, 24-month customer value, margin and promo spend" },
  { group: "Post-event", name: "Cost per new customer", definition: "Promo money it took to win one truly extra customer. Lower is better.", formula: "Promo spend ÷ incremental net adds", unit: "$", better: "down", source: "Finance promo ledger and incremental net adds" },
  { group: "Post-event", name: "Value per customer (2 years)", definition: "Revenue one incremental customer is expected to bring in over their first 24 months, allowing for customers who leave.", formula: "Monthly bill × chance the customer is still active, added up over 24 months", unit: "$", better: "up", source: "Billing revenue + cohort disconnect (survival) curves" },
  { group: "Post-event", name: "Leads that ordered", definition: "Of all qualified leads, the share that placed an order. The target is 30%.", formula: "Orders placed ÷ qualified leads", unit: "%", better: "up", source: "CRM: qualified leads, order management: orders" },
  { group: "Post-event", name: "Also took Mobile", definition: "Share of new broadband customers who also added a Spectrum Mobile line within 30 days.", formula: "New customers with a mobile line ÷ all new customers", unit: "%", better: "up", source: "Billing: new Internet accounts with a Spectrum Mobile line within 30 days" },
  { group: "Post-event", name: "Wasted discount spend", definition: "Promo money spent on discounts for customers who would have signed up anyway. Lower is better.", formula: "Promo spend × share of promo connects that would have happened anyway", unit: "$", better: "down", source: "Derived from promo spend and holdout baseline" },
  { group: "Post-event", name: "Cancelled within 90 days", definition: "Promo-won customers who cancelled within 90 days, so their value was never earned. Lower is better.", formula: "Promo customers who cancelled within 90 days", unit: "#", better: "down", source: "Billing: day-90 account status of incremental connects" },
];

const safeDiv = (a: number, b: number) => (b === 0 ? 0 : a / b);

// ---------------------------------------------------------------------------
// ACQUISITION
// ---------------------------------------------------------------------------
export const baselineConnects = (controlRate: number, exposedHouseholds: number) => controlRate * exposedHouseholds;
export const incrementalConnects = (campaignConnects: number, baseline: number) => campaignConnects - baseline;
export const netIncrementalConnects = (incremental: number, earlyDisconnectRate: number) =>
  incremental * (1 - earlyDisconnectRate);
export const incrementality = (incremental: number, campaignConnects: number) => safeDiv(incremental, campaignConnects);
export const subsidyLeakage = (baseline: number, campaignConnects: number) => safeDiv(baseline, campaignConnects);

// ---------------------------------------------------------------------------
// CONVERSION
// ---------------------------------------------------------------------------
export const leadToOrderConversion = (orders: number, qualifiedLeads: number) => safeDiv(orders, qualifiedLeads);
export const serviceabilityRate = (serviceable: number, addressChecks: number) => safeDiv(serviceable, addressChecks);
export const checkoutAbandonment = (orders: number, carts: number) => (carts === 0 ? 0 : 1 - orders / carts);
export const abandonmentRecoveryRate = (recovered: number, contacted: number) => safeDiv(recovered, contacted);
export const orderToInstallRate = (installs: number, orders: number) => safeDiv(installs, orders);
export const intentScore = (probability: number) => probability * 100;
export const upliftScore = (pWithOffer: number, pWithout: number) => pWithOffer - pWithout;

// ---------------------------------------------------------------------------
// VALUE
// ---------------------------------------------------------------------------
export const arpuAtConnect = (listPrice: number, monthlyDiscount: number) => listPrice - monthlyDiscount;
export const monthlyDiscount = (listPrice: number, discountDepth: number) => listPrice * discountDepth;

/** Probability a new connect is still active in month t (1-based). */
export function survival(month: number, earlyDisconnectRate: number): number {
  if (month <= 3) return 1 - earlyDisconnectRate * (month / 3);
  return (1 - earlyDisconnectRate) * Math.pow(1 - POST_90D_ATTRITION, month - 3);
}

/** 24-month subscriber value: sum over months 1-24 of monthly_revenue x survival(month). */
export function subscriberValue24m(
  listPrice: number,
  discount: number,
  promoMonths: number,
  earlyDisconnectRate: number,
): number {
  let total = 0;
  for (let t = 1; t <= VALUE_HORIZON_MONTHS; t++) {
    const revenue = t <= promoMonths ? listPrice - discount : listPrice;
    total += revenue * survival(t, earlyDisconnectRate);
  }
  return total;
}
export const attachRate = (connectsWithMobile: number, connects: number) => safeDiv(connectsWithMobile, connects);
export const speedTierMix = (connects500plus: number, connects: number) => safeDiv(connects500plus, connects);

// ---------------------------------------------------------------------------
// COST
// ---------------------------------------------------------------------------
export const promoInvestment = (c: { discount: number; giftCards: number; waivedFees: number; equipment: number; media: number }) =>
  c.discount + c.giftCards + c.waivedFees + c.equipment + c.media;
export const promoRoi = (netIncremental: number, value24m: number, investment: number, margin = MARGIN_PCT) =>
  safeDiv(netIncremental * value24m * margin - investment, investment);
export const costPerIncrementalConnect = (investment: number, netIncremental: number) => safeDiv(investment, netIncremental);
export const customerAcquisitionCost = (marketing: number, sales: number, promo: number, grossConnects: number) =>
  safeDiv(marketing + sales + promo, grossConnects);
export const paybackMonths = (costPerIncremental: number, arpu: number, margin = MARGIN_PCT) =>
  safeDiv(costPerIncremental, arpu * margin);
export const discountDepth = (discount: number, listPrice: number) => safeDiv(discount, listPrice);

// ---------------------------------------------------------------------------
// MARKET
// ---------------------------------------------------------------------------
export const penetration = (internetCustomers: number, passings: number) => safeDiv(internetCustomers, passings);
export const fiberOverlap = (passingsWithFiber: number, passings: number) => safeDiv(passingsWithFiber, passings);
export const newMoverCaptureRate = (newMoverConnects: number, newMoverHouseholds: number) =>
  safeDiv(newMoverConnects, newMoverHouseholds);

/** Raw opportunity formula on 0-100 scaled inputs. */
export const opportunityScoreRaw = (headroom: number, demand: number, newMovers: number, pressure: number) =>
  0.35 * headroom + 0.25 * demand + 0.2 * newMovers - 0.2 * pressure;
/** The raw formula spans -20..80; map linearly onto 0-100 for display. */
export const opportunityScore = (headroom: number, demand: number, newMovers: number, pressure: number) =>
  clamp(((opportunityScoreRaw(headroom, demand, newMovers, pressure) + 20) / 100) * 100, 0, 100);

export type Approach = "Acquisition push" | "Targeted competitive offer" | "Standard offer" | "Little or no spend";

export interface MarketOpportunity {
  market: Market;
  penetration: number;
  headroom: number;
  demand: number;
  movers: number;
  pressure: number;
  score: number;
  approach: Approach;
  lowestCompetitorPrice: number | null;
}

const minMax = (x: number, lo: number, hi: number) => (hi === lo ? 50 : ((x - lo) / (hi - lo)) * 100);

/** Scores every market. Scaling uses the full footprint so scores stay stable under filters. */
export function scoreMarkets(
  markets: Market[],
  competitorPrice: (m: Market) => number | null,
): MarketOpportunity[] {
  const pens = markets.map((m) => penetration(m.internet_customers, m.passings));
  const moverRates = markets.map((m) => m.new_movers_90d / m.passings);
  const rawPressure = markets.map((m) => {
    const price = competitorPrice(m);
    const priceAggression = price == null ? 0 : clamp((70 - price) / 30, 0, 1);
    return m.fiber_overlap_pct * 0.6 + (m.has_5g_home ? 0.2 : 0) + priceAggression * 0.2;
  });
  const [pLo, pHi] = [Math.min(...pens), Math.max(...pens)];
  const [mLo, mHi] = [Math.min(...moverRates), Math.max(...moverRates)];
  const [cLo, cHi] = [Math.min(...rawPressure), Math.max(...rawPressure)];
  return markets.map((m, i) => {
    const headroom = 100 - minMax(pens[i], pLo, pHi);
    const movers = minMax(moverRates[i], mLo, mHi);
    const pressure = minMax(rawPressure[i], cLo, cHi);
    const demand = m.demand_index;
    const score = opportunityScore(headroom, demand, movers, pressure);
    let approach: Approach;
    if (m.market_type === "low-potential") approach = "Little or no spend";
    else if (score >= 62) approach = "Acquisition push";
    else if (m.fiber_overlap_pct >= 0.5) approach = "Targeted competitive offer";
    else if (score < 30) approach = "Little or no spend";
    else approach = "Standard offer";
    return { market: m, penetration: pens[i], headroom, demand, movers, pressure, score, approach, lowestCompetitorPrice: competitorPrice(m) };
  });
}

export function marketTotals(markets: Market[]) {
  const passings = sum(markets.map((m) => m.passings));
  return {
    passings,
    penetration: penetration(sum(markets.map((m) => m.internet_customers)), passings),
    fiberOverlap: fiberOverlap(sum(markets.map((m) => m.passings * m.fiber_overlap_pct)), passings),
    newMovers: sum(markets.map((m) => m.new_movers_90d)),
  };
}

export function clusterPenetration(z: ZipCluster) {
  return z.penetration;
}

// ---------------------------------------------------------------------------
// OPERATIONS
// ---------------------------------------------------------------------------
export const installUtilisation = (booked: number, available: number) => safeDiv(booked, available);
export const installBacklogDays = (nextOpenSlot: Date, today: Date) =>
  Math.max(0, Math.round((nextOpenSlot.getTime() - today.getTime()) / 86400000));
export type CapacityBand = "Low" | "Moderate" | "High" | "Near capacity";
export const capacityBand = (util: number): CapacityBand =>
  util < 0.6 ? "Low" : util < 0.8 ? "Moderate" : util <= 0.9 ? "High" : "Near capacity";
export const capacityRisk = (util: number): "Low" | "Medium" | "High" =>
  util < 0.8 ? "Low" : util <= 0.9 ? "Medium" : "High";

// ---------------------------------------------------------------------------
// CAMPAIGN HEALTH
// ---------------------------------------------------------------------------
export const ordersVsPlan = (ordersToDate: number, plannedToDate: number) => safeDiv(ordersToDate, plannedToDate);
/** Map a performance ratio (actual / plan) to 0-100. 100% of plan or better = 100; 60% of plan = 0. */
export const ratioScore = (ratio: number) => clamp(100 - (1 - ratio) * 250, 0, 100);
export const capacityScore = (util: number) => clamp(100 - Math.max(0, util - 0.75) * 400, 0, 100);
export const competitorScore = (pressure: number) => clamp(100 - pressure * 100, 0, 100);
export function healthScore(p: { ordersVsPlan: number; connectsVsPredicted: number; costVsPlan: number; capacity: number; competitor: number }) {
  return 0.4 * p.ordersVsPlan + 0.25 * p.connectsVsPredicted + 0.15 * p.costVsPlan + 0.1 * p.capacity + 0.1 * p.competitor;
}
export type HealthStatus = "Healthy" | "Watch" | "Critical";
export const healthStatus = (score: number): HealthStatus => (score >= 70 ? "Healthy" : score >= 50 ? "Watch" : "Critical");

export function inflightHealth(c: Campaign) {
  const f = c.inflight!;
  const ovp = ordersVsPlan(f.orders_to_date, f.planned_orders_to_date);
  const cvp = safeDiv(f.connects_to_date, f.predicted_connects_to_date);
  const plannedCpo = safeDiv(f.planned_spend_to_date, f.planned_orders_to_date);
  const actualCpo = safeDiv(f.spend_to_date, f.orders_to_date);
  const costRatio = safeDiv(plannedCpo, actualCpo);
  const components = {
    ordersVsPlan: ratioScore(ovp),
    connectsVsPredicted: ratioScore(cvp),
    costVsPlan: ratioScore(costRatio),
    capacity: capacityScore(f.install_util),
    competitor: competitorScore(f.competitor_pressure),
  };
  const score = Math.round(healthScore(components));
  const remainingBudget = c.budget * (1 - f.day / f.total_days);
  return { ovp, cvp, costRatio, components, score, status: healthStatus(score), remainingBudget };
}

// ---------------------------------------------------------------------------
// CHANNEL
// ---------------------------------------------------------------------------
export const leadQualityScore = (intentScores: number[]) => mean(intentScores);
export const costPerOrder = (spend: number, orders: number) => safeDiv(spend, orders);

// ---------------------------------------------------------------------------
// Aggregations over mock entities
// ---------------------------------------------------------------------------
export interface CampaignMetrics {
  campaign: Campaign;
  investment: number;
  campaignConnects: number;
  baseline: number;
  incremental: number;
  earlyDisconnects: number;
  net: number;
  incrementality: number;
  leakage: number;
  stay90d: number;
  value24m: number;
  revenue24m: number;
  roi: number;
  cpic: number;
  conversion: number;
  tier: "Scale" | "Optimise" | "Stop";
}

export const roiTier = (roi: number): "Scale" | "Optimise" | "Stop" => (roi >= 0.5 ? "Scale" : roi >= 0.15 ? "Optimise" : "Stop");

export function campaignMetrics(c: Campaign): CampaignMetrics {
  const a = c.actual!;
  const incremental = incrementalConnects(a.connects, a.baseline);
  const net = incremental - a.early_disconnects;
  const roi = promoRoi(net, a.value_24m, c.budget);
  return {
    campaign: c,
    investment: c.budget,
    campaignConnects: a.connects,
    baseline: a.baseline,
    incremental,
    earlyDisconnects: a.early_disconnects,
    net,
    incrementality: incrementality(incremental, a.connects),
    leakage: subsidyLeakage(a.baseline, a.connects),
    stay90d: 1 - safeDiv(a.early_disconnects, incremental),
    value24m: a.value_24m,
    revenue24m: net * a.value_24m,
    roi,
    cpic: costPerIncrementalConnect(c.budget, net),
    conversion: leadToOrderConversion(a.orders, a.leads),
    tier: roiTier(roi),
  };
}

export interface PortfolioSummary {
  count: number;
  investment: number;
  avgRoi: number;
  aggregateRoi: number;
  conversion: number;
  value24m: number;
  net: number;
  cpic: number;
  attach: number;
  speedMix: number;
  campaignConnects: number;
  baseline: number;
  incremental: number;
  earlyDisconnects: number;
  incrementality: number;
  leakage: number;
  revenue24m: number;
  stay90d: number;
  metrics: CampaignMetrics[];
}

export function summarizeCampaigns(campaigns: Campaign[]): PortfolioSummary {
  const metrics = campaigns.filter((c) => c.actual).map(campaignMetrics);
  const investment = sum(metrics.map((m) => m.investment));
  const net = sum(metrics.map((m) => m.net));
  const campaignConnects = sum(metrics.map((m) => m.campaignConnects));
  const baseline = sum(metrics.map((m) => m.baseline));
  const incremental = sum(metrics.map((m) => m.incremental));
  const earlyDisconnects = sum(metrics.map((m) => m.earlyDisconnects));
  const revenue24m = sum(metrics.map((m) => m.revenue24m));
  const value24m = safeDiv(revenue24m, net);
  return {
    count: metrics.length,
    investment,
    avgRoi: mean(metrics.map((m) => m.roi)),
    aggregateRoi: promoRoi(net, value24m, investment),
    conversion: leadToOrderConversion(sum(campaigns.map((c) => c.actual?.orders ?? 0)), sum(campaigns.map((c) => c.actual?.leads ?? 0))),
    value24m,
    net,
    cpic: costPerIncrementalConnect(investment, net),
    attach: attachRate(sum(campaigns.map((c) => c.actual?.mobile_attach_connects ?? 0)), campaignConnects),
    speedMix: speedTierMix(sum(campaigns.map((c) => c.actual?.connects_500plus ?? 0)), campaignConnects),
    campaignConnects,
    baseline,
    incremental,
    earlyDisconnects,
    incrementality: incrementality(incremental, campaignConnects),
    leakage: subsidyLeakage(baseline, campaignConnects),
    revenue24m,
    stay90d: 1 - safeDiv(earlyDisconnects, incremental),
    metrics,
  };
}

export interface ChannelSummary {
  spend: number;
  leads: number;
  orders: number;
  net: number;
  leadQuality: number;
  conversion: number;
  costPerOrder: number;
  roi: number;
}
export function summarizeChannelRows(rows: ChannelResult[], value24m: number): ChannelSummary {
  const spend = sum(rows.map((r) => r.spend));
  const leads = sum(rows.map((r) => r.leads));
  const orders = sum(rows.map((r) => r.orders));
  const net = sum(rows.map((r) => r.net_incremental_connects));
  return {
    spend,
    leads,
    orders,
    net,
    leadQuality: safeDiv(sum(rows.map((r) => r.lead_quality * r.leads)), leads),
    conversion: leadToOrderConversion(orders, leads),
    costPerOrder: costPerOrder(spend, orders),
    roi: promoRoi(net, value24m, spend),
  };
}

export interface FunnelSummary {
  visits: number;
  address_checks: number;
  serviceable: number;
  plan_browse: number;
  carts: number;
  checkouts: number;
  orders: number;
  installs: number;
  abandoned_contacted: number;
  recovered_orders: number;
  serviceability: number;
  abandonment: number;
  recovery: number;
  orderToInstall: number;
}
export function summarizeFunnel(rows: FunnelSnapshot[]): FunnelSummary {
  const t = (k: keyof FunnelSnapshot) => sum(rows.map((r) => r[k] as number));
  const s = {
    visits: t("visits"),
    address_checks: t("address_checks"),
    serviceable: t("serviceable"),
    plan_browse: t("plan_browse"),
    carts: t("carts"),
    checkouts: t("checkouts"),
    orders: t("orders"),
    installs: t("installs"),
    abandoned_contacted: t("abandoned_contacted"),
    recovered_orders: t("recovered_orders"),
  };
  return {
    ...s,
    serviceability: serviceabilityRate(s.serviceable, s.address_checks),
    abandonment: checkoutAbandonment(s.orders, s.carts),
    recovery: abandonmentRecoveryRate(s.recovered_orders, s.abandoned_contacted),
    orderToInstall: orderToInstallRate(s.installs, s.orders),
  };
}

/** Relative change helper for "vs prior period" chips. */
export const relChange = (cur: number, prev: number) => safeDiv(cur - prev, Math.abs(prev));

export const kpiDef = (name: string) => KPI_DICTIONARY.find((k) => k.name === name);
