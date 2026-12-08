import type { Campaign, ChannelId, InflightFlag, ObjectiveId } from "./types";
import { Rng } from "@/lib/random";
import { addDays, parseISO } from "@/lib/format";
import { MARGIN_PCT, subscriberValue24m } from "@/lib/kpis";
import { simulate } from "@/lib/simulation";
import { APP_TODAY, PAYMENT_CHANNELS, SEGMENT_PAYMENT_MIX, mechanicById, planById, segmentById } from "./reference";
import { MARKETS, ZIP_CLUSTERS, marketById } from "./markets";
import { HERO_CAMPAIGN_ID, UPCOMING_SEEDS } from "./upcomingSeeds";

export { HERO_CAMPAIGN_ID };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const SEGMENT_CHANNELS: Record<string, ChannelId[]> = {
  switchers: ["paid-search", "direct-mail", "door-to-door", "inbound-call"],
  speed: ["paid-search", "display", "paid-social", "email"],
  movers: ["paid-search", "direct-mail", "email", "retail"],
  "mobile-first": ["paid-social", "retail", "paid-search", "inbound-call"],
  families: ["email", "inbound-call", "paid-search", "direct-mail"],
  wfh: ["paid-search", "email", "display", "inbound-call"],
};

function channelMix(rng: Rng, segmentId: string, mechanicId: string): Partial<Record<ChannelId, number>> {
  const chans = [...SEGMENT_CHANNELS[segmentId]];
  if (mechanicId === "channel-offer") chans.unshift("referral");
  const picked = chans.slice(0, rng.int(3, 4));
  const w = picked.map((_, i) => rng.range(0.6, 1.2) / (1 + i * 0.35));
  const s = w.reduce((a, b) => a + b, 0);
  return Object.fromEntries(picked.map((c, i) => [c, Math.round((w[i] / s) * 100) / 100]));
}

function pickClusters(rng: Rng, marketId: string, n: number): string[] {
  const zs = ZIP_CLUSTERS.filter((z) => z.market_id === marketId).map((z) => z.id);
  const shuffled = [...zs].sort(() => rng.float() - 0.5);
  return shuffled.slice(0, Math.min(n, zs.length)).sort();
}

export function offerLine(mechanicId: string, planId: string, depth: number, promoMonths: number, segmentId: string): string {
  const plan = planById(planId);
  const price = Math.round(plan.list_price * (1 - depth));
  const seg = segmentById(segmentId).name;
  const pct = `${Math.round(depth * 100)}% off standard rate`;
  let head: string;
  switch (mechanicId) {
    case "promo-rate": head = `${plan.name} at $${price}/mo for ${promoMonths} months`; break;
    case "free-mobile": head = `${plan.name} at $${price}/mo + 1 Unlimited Mobile line free for ${promoMonths} months`; break;
    case "bundle-guarantee": head = `${plan.name} bundle at $${price}/mo, Price Guarantee ${Math.round(promoMonths / 12)} years`; break;
    case "free-internet": head = `Internet 100 at $0 with 4 mobile lines (2+ numbers ported)`; break;
    case "savings-guarantee": head = `${plan.name} + switch 2+ lines: $1,000 first-year savings guarantee`; break;
    case "switcher-credit": head = `Up to $500 per line device payoff + ${plan.name} at $${price}/mo`; break;
    case "free-equipment": head = `Free modem and Advanced WiFi + ${plan.name} at $${price}/mo`; break;
    case "channel-offer": head = `Online-only ${plan.name} at $${price}/mo`; break;
    case "seasonal": head = `Seasonal: ${plan.name} at $${price}/mo + free mobile line`; break;
    default: head = plan.name;
  }
  return `${head} · ${pct} · ${seg}`;
}

const TYPICAL_DEPTH: Record<string, number> = {
  "promo-rate": 0.529, "free-mobile": 0.529, "bundle-guarantee": 0.41, "free-internet": 0.47, "savings-guarantee": 0.47,
  "switcher-credit": 0.529, "free-equipment": 0.47, "channel-offer": 0.4, seasonal: 0.529,
};

/** Seeded payment-channel mix for a campaign (own RNG so other generated values are unchanged). */
function paymentMix(id: string, segmentId: string): Record<string, number> {
  const rng = new Rng(`pay-${id}`);
  const base = SEGMENT_PAYMENT_MIX[segmentId];
  const raw = PAYMENT_CHANNELS.map((p) => base[p.id] * rng.range(0.8, 1.2));
  const t = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(PAYMENT_CHANNELS.map((p, i) => [p.id, raw[i] / t]));
}

// ---------------------------------------------------------------------------
// Completed campaigns, calibrated to period targets
// ---------------------------------------------------------------------------
interface CompletedSeed {
  market: string; mechanic: string; plan: string; segment: string; objective: ObjectiveId;
  start: string; weeks: number; roi: number; fixed?: boolean; label?: string;
}

interface PeriodTargets {
  investment: number;
  net: number;
  value24m: number;
  meanRoi: number;
  conversion: number;
  attach: number;
}

const FY2026_SEEDS: CompletedSeed[] = [
  { market: "dfw", mechanic: "bundle-guarantee", plan: "internet-500", segment: "families", objective: "max-connects", start: "2026-01-12", weeks: 10, roi: 0.95, label: "2-Year Bundle Price Guarantee" },
  { market: "la", mechanic: "free-mobile", plan: "internet-500", segment: "mobile-first", objective: "max-connects", start: "2026-01-19", weeks: 8, roi: 0.88 },
  { market: "nyc", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2026-02-02", weeks: 8, roi: 0.52 },
  { market: "tampa", mechanic: "free-equipment", plan: "internet-gig", segment: "speed", objective: "max-connects", start: "2026-02-09", weeks: 6, roi: 0.48 },
  { market: "charlotte", mechanic: "switcher-credit", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2026-02-16", weeks: 6, roi: 0.34 },
  { market: "columbus", mechanic: "seasonal", plan: "internet-500", segment: "movers", objective: "max-connects", start: "2026-03-02", weeks: 8, roi: 1.02 },
  { market: "austin", mechanic: "seasonal", plan: "internet-500", segment: "movers", objective: "max-connects", start: "2026-03-16", weeks: 8, roi: 0.92 },
  { market: "phoenix", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2026-03-23", weeks: 8, roi: 0.7, label: "Pilot promo rate" },
  { market: "milwaukee", mechanic: "channel-offer", plan: "internet-500", segment: "families", objective: "max-connects", start: "2026-04-06", weeks: 6, roi: 0.58 },
  { market: "stlouis", mechanic: "free-internet", plan: "internet-100", segment: "wfh", objective: "max-connects", start: "2026-04-13", weeks: 6, roi: 0.12, fixed: true },
  { market: "la", mechanic: "free-equipment", plan: "internet-500", segment: "wfh", objective: "max-connects", start: "2026-04-27", weeks: 6, roi: 0.4 },
  { market: "sandiego", mechanic: "bundle-guarantee", plan: "internet-500", segment: "families", objective: "max-connects", start: "2026-05-04", weeks: 8, roi: 0.78, label: "Pilot bundle price guarantee" },
  { market: "nyc", mechanic: "free-mobile", plan: "internet-500", segment: "mobile-first", objective: "max-connects", start: "2026-05-11", weeks: 6, roi: 0.66 },
  { market: "dfw", mechanic: "free-equipment", plan: "internet-2gig", segment: "speed", objective: "max-connects", start: "2026-03-09", weeks: 6, roi: 0.58 },
  { market: "phoenix", mechanic: "promo-rate", plan: "internet-2gig", segment: "speed", objective: "max-connects", start: "2026-05-18", weeks: 6, roi: 0.46 },
];

const FY2025_SEEDS: CompletedSeed[] = [
  { market: "dfw", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2025-01-13", weeks: 8, roi: 0.55 },
  { market: "la", mechanic: "free-equipment", plan: "internet-gig", segment: "speed", objective: "max-connects", start: "2025-01-27", weeks: 8, roi: 0.38 },
  { market: "nyc", mechanic: "bundle-guarantee", plan: "internet-500", segment: "families", objective: "max-connects", start: "2025-02-10", weeks: 8, roi: 0.5 },
  { market: "tampa", mechanic: "switcher-credit", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2025-03-03", weeks: 6, roi: 0.22 },
  { market: "columbus", mechanic: "seasonal", plan: "internet-500", segment: "movers", objective: "max-connects", start: "2025-03-17", weeks: 8, roi: 0.74 },
  { market: "austin", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2025-04-07", weeks: 6, roi: 0.46 },
  { market: "charlotte", mechanic: "free-internet", plan: "internet-100", segment: "wfh", objective: "max-connects", start: "2025-04-21", weeks: 6, roi: 0.28 },
  { market: "milwaukee", mechanic: "channel-offer", plan: "internet-500", segment: "families", objective: "max-connects", start: "2025-05-05", weeks: 6, roi: 0.47 },
  { market: "nyc", mechanic: "free-equipment", plan: "internet-2gig", segment: "speed", objective: "max-connects", start: "2025-04-14", weeks: 6, roi: 0.36 },
];

const FY2024_SEEDS: CompletedSeed[] = [
  { market: "dfw", mechanic: "switcher-credit", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2024-01-15", weeks: 8, roi: 0.26 },
  { market: "la", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2024-02-05", weeks: 8, roi: 0.3 },
  { market: "nyc", mechanic: "free-equipment", plan: "internet-gig", segment: "speed", objective: "max-connects", start: "2024-02-26", weeks: 8, roi: 0.24 },
  { market: "tampa", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects", start: "2024-03-18", weeks: 6, roi: 0.33 },
  { market: "austin", mechanic: "seasonal", plan: "internet-500", segment: "movers", objective: "max-connects", start: "2024-04-08", weeks: 6, roi: 0.48 },
  { market: "stlouis", mechanic: "free-equipment", plan: "internet-500", segment: "wfh", objective: "max-connects", start: "2024-05-06", weeks: 6, roi: 0.25 },
  { market: "la", mechanic: "free-equipment", plan: "internet-2gig", segment: "speed", objective: "max-connects", start: "2024-04-15", weeks: 6, roi: 0.2 },
];

export const PERIOD_TARGETS: Record<number, PeriodTargets> = {
  2026: { investment: 8_425_280, net: 18_640, value24m: 1180, meanRoi: 0.64, conversion: 0.214, attach: 0.38 },
  2025: { investment: 5_180_000, net: 10_615, value24m: 1120, meanRoi: 0.45, conversion: 0.198, attach: 0.33 },
  2024: { investment: 3_900_000, net: 7_358, value24m: 1090, meanRoi: 0.31, conversion: 0.191, attach: 0.29 },
};

function buildCompleted(fy: number, seeds: CompletedSeed[]): Campaign[] {
  const T = PERIOD_TARGETS[fy];
  const rng = new Rng(`completed-${fy}`);
  const n = seeds.length;

  // 1. Budgets: proportional to market size with noise, scaled to the period's investment.
  const rawB = seeds.map((s) => (0.35 + (0.65 * marketById(s.market).passings) / 1.6e6) * rng.range(0.85, 1.15));
  const bScale = T.investment / rawB.reduce((a, b) => a + b, 0);
  const B = rawB.map((b) => Math.round((b * bScale) / 10) * 10);
  B[n - 1] += T.investment - B.reduce((a, b) => a + b, 0);

  // 2. ROI: start from seed ROI + noise, then solve a two-parameter shift so that
  //    (a) the simple mean equals the target and (b) the budget-weighted ROI matches the
  //    target net connects and 24-month value exactly.
  const r = seeds.map((s) => (s.fixed ? s.roi : s.roi + rng.range(-0.04, 0.04)));
  const Bmean = T.investment / n;
  const z = B.map((b) => b / Bmean - 1);
  const free = seeds.map((s) => !s.fixed);
  const targetRB = MARGIN_PCT * T.value24m * T.net - T.investment; // sum(B_i * r_i)
  const S = (f: (i: number) => number) => seeds.reduce((a, _, i) => a + (free[i] ? f(i) : 0), 0);
  const fixedR = seeds.reduce((a, s, i) => a + (s.fixed ? r[i] : 0), 0);
  const fixedRB = seeds.reduce((a, s, i) => a + (s.fixed ? r[i] * B[i] : 0), 0);
  const a11 = S(() => 1), a12 = S((i) => z[i]);
  const a21 = S((i) => B[i]), a22 = S((i) => B[i] * z[i]);
  const c1 = n * T.meanRoi - fixedR - S((i) => r[i]);
  const c2 = targetRB - fixedRB - S((i) => B[i] * r[i]);
  const det = a11 * a22 - a12 * a21;
  const sa = (c1 * a22 - a12 * c2) / det;
  const sb = (a11 * c2 - a21 * c1) / det;
  const roi = r.map((x, i) => (free[i] ? x + sa + sb * z[i] : x));

  // 3. Split revenue (net x value) into net connects and value using the campaign's offer economics.
  const R = roi.map((x, i) => ((1 + x) * B[i]) / MARGIN_PCT);
  const vRaw = seeds.map((s) => {
    const plan = planById(s.plan);
    const mech = mechanicById(s.mechanic);
    const depth = s.plan === "internet-100" ? Math.min(TYPICAL_DEPTH[s.mechanic], 0.4) : TYPICAL_DEPTH[s.mechanic];
    return subscriberValue24m(plan.list_price, plan.list_price * depth, mech.promo_months, mech.early_disconnect_rate);
  });
  const k = R.reduce((a, x, i) => a + x / vRaw[i], 0) / T.net;
  const net = R.map((x, i) => Math.round(x / (k * vRaw[i])));
  net[n - 1] += T.net - net.reduce((a, b) => a + b, 0);
  const value = R.map((x, i) => x / net[i]);

  // 4. Connect waterfall, leads/orders, attach and speed mix.
  const roiMin = Math.min(...roi), roiMax = Math.max(...roi);
  const rows = seeds.map((s, i) => {
    const mech = mechanicById(s.mechanic);
    const m = marketById(s.market);
    const edr = Math.min(0.14, Math.max(0.05, mech.early_disconnect_rate * rng.range(0.92, 1.12)));
    const incr = Math.min(0.74, Math.max(0.36, 0.38 + 0.32 * ((roi[i] - roiMin) / (roiMax - roiMin || 1)) + rng.range(-0.06, 0.06)));
    const incremental = Math.round(net[i] / (1 - edr));
    const connects = Math.round(incremental / incr);
    const orders = connects;
    const leadsRaw = orders / (m.conversion * rng.range(0.96, 1.04));
    const attachRaw = 0.22 + 0.4 * segmentById(s.segment).bundle_propensity + (s.mechanic === "free-mobile" ? 0.22 : 0);
    const fastRaw = s.plan === "internet-500" ? rng.range(0.22, 0.34) : rng.range(0.72, 0.86);
    return { s, i, edr, incremental, connects, orders, leadsRaw, attachRaw, fastRaw };
  });
  const leadScale = rows.reduce((a, x) => a + x.orders, 0) / T.conversion / rows.reduce((a, x) => a + x.leadsRaw, 0);
  const totalConnects = rows.reduce((a, x) => a + x.connects, 0);
  const attachScale = (T.attach * totalConnects) / rows.reduce((a, x) => a + x.attachRaw * x.connects, 0);

  return rows.map(({ s, i, incremental, connects, orders, leadsRaw, attachRaw, fastRaw }) => {
    const mech = mechanicById(s.mechanic);
    const m = marketById(s.market);
    const depth = s.plan === "internet-100" ? Math.min(TYPICAL_DEPTH[s.mechanic], 0.4) : TYPICAL_DEPTH[s.mechanic];
    const predictedRoi = roi[i] + (i % 3 === 0 ? rng.range(-0.12, -0.02) : rng.range(0.02, 0.16));
    const label = s.label ?? mech.name;
    return {
      id: `c${fy}-${String(i + 1).padStart(2, "0")}`,
      name: `${m.name} – ${label}`,
      market_id: s.market,
      zip_cluster_ids: pickClusters(rng, s.market, rng.int(2, 4)),
      mechanic_id: s.mechanic,
      plan_id: s.plan,
      segment_id: s.segment,
      objective: s.objective,
      channel_mix: channelMix(rng, s.segment, s.mechanic),
      start: s.start,
      weeks: s.weeks,
      budget: B[i],
      discount_depth: depth,
      promo_months: mech.promo_months,
      new_to_spectrum_only: true,
      status: "completed",
      fy,
      offer_line: offerLine(s.mechanic, s.plan, depth, mech.promo_months, s.segment),
      rationale: "",
      tags: [],
      predicted: {
        connects: Math.round(net[i] * rng.range(0.9, 1.15)),
        roi: predictedRoi,
        stay_90d: 1 - mech.early_disconnect_rate,
        confidence: rng.range(0.7, 0.92),
      },
      actual: {
        leads: Math.round(leadsRaw * leadScale),
        orders,
        connects,
        baseline: connects - incremental,
        early_disconnects: incremental - net[i],
        value_24m: value[i],
        revenue_24m: net[i] * value[i],
        mobile_attach_connects: Math.round(connects * Math.min(0.85, attachRaw * attachScale)),
        connects_500plus: Math.round(connects * fastRaw),
      },
    } satisfies Campaign;
  });
}

export const COMPLETED: Campaign[] = [
  ...buildCompleted(2024, FY2024_SEEDS),
  ...buildCompleted(2025, FY2025_SEEDS),
  ...buildCompleted(2026, FY2026_SEEDS),
].map((c) => ({ ...c, payment_mix: paymentMix(c.id, c.segment_id) }));

// ---------------------------------------------------------------------------
// In-flight campaigns (live this week)
// ---------------------------------------------------------------------------
interface InflightSeed {
  id: string; market: string; mechanic: string; plan: string; segment: string; objective: ObjectiveId;
  label: string; start: string; weeks: number; budget: number; depth: number;
  plannedOrders: number; ovp: number; costRatio: number; competitor: number;
  flags: InflightFlag[]; shape: "decline" | "flat" | "late-drop" | "steady"; explanation: string;
}

const INFLIGHT_SEEDS: InflightSeed[] = [
  {
    id: "if-phoenix", market: "phoenix", mechanic: "promo-rate", plan: "internet-500", segment: "switchers", objective: "max-connects",
    label: "New-market launch promo rate", start: "2026-08-19", weeks: 8, budget: 640000, depth: 0.529, plannedOrders: 8750,
    ovp: 0.76, costRatio: 0.78, competitor: 0.6, flags: ["Underperform", "Competitor"], shape: "decline",
    explanation: "Orders have run 24% behind plan for 3 straight weeks. AT&T Fiber is expanding 1 Gig in Tempe and Mesa clusters, and competitor-to-Spectrum switch messaging is under-indexing in paid search and inbound sales.",
  },
  {
    id: "if-charlotte", market: "charlotte", mechanic: "switcher-credit", plan: "internet-500", segment: "switchers", objective: "max-connects",
    label: "Switcher & buyout credits", start: "2026-08-12", weeks: 8, budget: 384000, depth: 0.529, plannedOrders: 2900,
    ovp: 0.88, costRatio: 0.62, competitor: 0.2, flags: ["Subsidy leakage"], shape: "flat",
    explanation: "Orders are near plan, but the holdout shows 41% of connects would have happened at full price. Each truly incremental connect is costing 1.6x plan.",
  },
  {
    id: "if-tampa", market: "tampa", mechanic: "seasonal", plan: "internet-500", segment: "movers", objective: "max-connects",
    label: "Seasonal offer", start: "2026-08-31", weeks: 6, budget: 284310, depth: 0.529, plannedOrders: 2350,
    ovp: 0.78, costRatio: 0.8, competitor: 0.85, flags: ["Competitor", "Underperform"], shape: "late-drop",
    explanation: "Orders fell sharply after AT&T Fiber launched 1 Gig at $60/mo in 6 ZIP clusters on Sep 8. New movers are comparing offers at the address-check step.",
  },
  {
    id: "if-dfw", market: "dfw", mechanic: "free-equipment", plan: "internet-gig", segment: "speed", objective: "max-connects",
    label: "Free 1 Gig upgrade", start: "2026-08-25", weeks: 8, budget: 520000, depth: 0.43, plannedOrders: 4100,
    ovp: 0.88, costRatio: 0.9, competitor: 0.3, flags: [], shape: "steady",
    explanation: "Demand is healthy and orders are close to plan. The free 1 Gig upgrade is moving shoppers to the faster tier.",
  },
  {
    id: "if-la", market: "la", mechanic: "free-mobile", plan: "internet-500", segment: "mobile-first", objective: "max-connects",
    label: "Internet + Mobile bundle", start: "2026-08-05", weeks: 8, budget: 450000, depth: 0.529, plannedOrders: 3600,
    ovp: 0.93, costRatio: 0.9, competitor: 0.6, flags: [], shape: "steady",
    explanation: "Tracking close to plan. Mobile attach at connect is 61%, well above the 38% portfolio average.",
  },
  {
    id: "if-columbus", market: "columbus", mechanic: "seasonal", plan: "internet-500", segment: "movers", objective: "max-connects",
    label: "College move-in seasonal offer", start: "2026-08-10", weeks: 7, budget: 300000, depth: 0.529, plannedOrders: 2500,
    ovp: 0.92, costRatio: 0.92, competitor: 0.4, flags: [], shape: "steady",
    explanation: "College move-in demand landed as forecast. Watch how the offer holds up as move-in demand tapers.",
  },
  {
    id: "if-nyc", market: "nyc", mechanic: "bundle-guarantee", plan: "internet-500", segment: "families", objective: "max-connects",
    label: "2-Year Bundle Price Guarantee", start: "2026-09-01", weeks: 8, budget: 410000, depth: 0.41, plannedOrders: 3000,
    ovp: 0.85, costRatio: 0.84, competitor: 0.6, flags: ["Competitor"], shape: "flat",
    explanation: "Verizon Fios is running a 2 Gig promotion in Brooklyn and Queens. Orders are 15% behind plan in those clusters, and other clusters are on track.",
  },
];

function daysBetween(a: string, b: string) {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}

function buildInflight(): Campaign[] {
  return INFLIGHT_SEEDS.map((s) => {
    const rng = new Rng(`inflight-${s.id}`);
    const mech = mechanicById(s.mechanic);
    const m = marketById(s.market);
    const total = s.weeks * 7;
    const day = daysBetween(s.start, APP_TODAY) + 1;
    const planPerDay = s.plannedOrders / total;
    const daily = Array.from({ length: day }, (_, d) => {
      const dow = (parseISO(s.start).getDay() + d) % 7;
      const weekly = dow === 0 ? 0.75 : dow === 6 ? 1.1 : 1.02;
      const ramp = Math.min(1, 0.65 + d * 0.05);
      const plan = planPerDay * weekly * ramp;
      let perf = s.ovp;
      if (s.shape === "decline") perf = s.ovp + 0.12 - (0.2 * d) / Math.max(1, day - 1);
      if (s.shape === "late-drop") perf = d < day - 8 ? Math.min(1.02, s.ovp + 0.16) : s.ovp - 0.12;
      return { day: d + 1, plan, orders: plan * perf * rng.range(0.92, 1.08) };
    });
    const planned = daily.reduce((a, x) => a + x.plan, 0);
    const actualRaw = daily.reduce((a, x) => a + x.orders, 0);
    const fix = (planned * s.ovp) / actualRaw;
    const series = daily.map((x) => ({ day: x.day, plan: Math.round(x.plan), orders: Math.round(x.orders * fix) }));
    const plannedToDate = series.reduce((a, x) => a + x.plan, 0);
    const ordersToDate = Math.round(plannedToDate * s.ovp);
    const plannedSpend = s.budget * (day / total);
    const sim = simulate({ market: m, mechanic_id: s.mechanic, plan_id: s.plan, segment_id: s.segment, objective: s.objective, discount_depth: s.depth, promo_months: mech.promo_months, weeks: s.weeks, budget: s.budget, new_to_spectrum_only: true });
    return {
      id: s.id,
      name: `${m.name} – ${s.label}`,
      market_id: s.market,
      zip_cluster_ids: pickClusters(rng, s.market, 3),
      mechanic_id: s.mechanic,
      plan_id: s.plan,
      segment_id: s.segment,
      objective: s.objective,
      channel_mix: channelMix(rng, s.segment, s.mechanic),
      start: s.start,
      weeks: s.weeks,
      budget: s.budget,
      discount_depth: s.depth,
      promo_months: mech.promo_months,
      new_to_spectrum_only: true,
      status: "in-flight",
      fy: 2026,
      offer_line: offerLine(s.mechanic, s.plan, s.depth, mech.promo_months, s.segment),
      rationale: "",
      tags: [],
      predicted: { connects: Math.round(sim.net), roi: sim.roi, stay_90d: sim.stay90d, confidence: rng.range(0.72, 0.9) },
      inflight: {
        day,
        total_days: total,
        orders_to_date: ordersToDate,
        planned_orders_to_date: plannedToDate,
        // spend is tracked so that planned cost per order / actual cost per order = costRatio
        spend_to_date: (plannedSpend / plannedToDate) * ordersToDate / s.costRatio,
        planned_spend_to_date: plannedSpend,
        competitor_pressure: s.competitor,
        flags: s.flags,
        daily: series,
        explanation: s.explanation,
      },
    } satisfies Campaign;
  });
}

export const INFLIGHT: Campaign[] = buildInflight().map((c) => ({ ...c, payment_mix: paymentMix(c.id, c.segment_id) }));
/** Full-campaign orders shortfall at the current pace (used by the Phoenix underperformance alert). */
export const projectedShortfall = (c: Campaign) => {
  const s = INFLIGHT_SEEDS.find((x) => x.id === c.id)!;
  return Math.round(s.plannedOrders * (1 - s.ovp));
};

// ---------------------------------------------------------------------------
// Upcoming campaigns (next 8 weeks) — predictions come from the simulation model
// ---------------------------------------------------------------------------

function buildUpcoming(): Campaign[] {
  return UPCOMING_SEEDS.map((s) => {
    const rng = new Rng(`upcoming-${s.id}`);
    const mech = mechanicById(s.mechanic);
    const m = marketById(s.market);
    const promo = s.promo ?? mech.promo_months;
    const sim = simulate({ market: m, mechanic_id: s.mechanic, plan_id: s.plan, segment_id: s.segment, objective: s.objective, discount_depth: s.depth, promo_months: promo, weeks: s.weeks, budget: s.budget, new_to_spectrum_only: true });
    return {
      id: s.id,
      name: `${m.name} – ${s.label}`,
      market_id: s.market,
      zip_cluster_ids: s.clusters ?? pickClusters(rng, s.market, rng.int(2, 4)),
      mechanic_id: s.mechanic,
      plan_id: s.plan,
      segment_id: s.segment,
      objective: s.objective,
      channel_mix: channelMix(rng, s.segment, s.mechanic),
      start: s.start,
      weeks: s.weeks,
      budget: s.budget,
      discount_depth: s.depth,
      promo_months: promo,
      new_to_spectrum_only: true,
      status: s.status,
      fy: 2026,
      offer_line: offerLine(s.mechanic, s.plan, s.depth, promo, s.segment),
      rationale: s.rationale,
      tags: s.tags,
      attention_reason: s.reason,
      predicted: {
        connects: Math.round(sim.net),
        roi: sim.roi,
        stay_90d: sim.stay90d,
        confidence: s.id === HERO_CAMPAIGN_ID ? 0.88 : s.status === "recommended" ? rng.range(0.76, 0.94) : rng.range(0.62, 0.78),
      },
    } satisfies Campaign;
  });
}

export const UPCOMING: Campaign[] = buildUpcoming();
export const ALL_CAMPAIGNS: Campaign[] = [...COMPLETED, ...INFLIGHT, ...UPCOMING];
export const campaignById = (id: string) => ALL_CAMPAIGNS.find((c) => c.id === id);
export const campaignEnd = (c: Campaign) => addDays(c.start, c.weeks * 7 - 1);
export { MARKETS };
