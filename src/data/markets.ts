import type { Market, MarketType, ZipCluster } from "./types";
import { Rng } from "@/lib/random";
import { calibrateBaseLift } from "@/lib/simulation";
import { COMPETITORS, mechanicById } from "./reference";
import { EXTRA_ANCHORS, UPCOMING_SEEDS } from "./upcomingSeeds";

/** Footprint areas are real for context; every number below is FICTIONAL. */
interface MarketSeed {
  id: string; name: string; short: string; state: string;
  region: Market["region"]; footprint: Market["footprint"]; type: MarketType;
  passingsM: number; pen: number; fiber: number; has5g: boolean; demand: number; conv: number;
  util: number; zips: number; zipPrefix: string; areas: string[];
}

const SEEDS: MarketSeed[] = [
  { id: "la", name: "Los Angeles", short: "LA", state: "CA", region: "West", footprint: "Legacy", type: "strong-competitor", passingsM: 1.6, pen: 0.46, fiber: 0.62, has5g: true, demand: 62, conv: 0.206, util: 0.66, zips: 6, zipPrefix: "900", areas: ["Downtown core", "Westside", "San Fernando Valley", "South Bay", "Eastside", "Harbor corridor"] },
  { id: "dfw", name: "Dallas–Fort Worth", short: "DFW", state: "TX", region: "Central", footprint: "Legacy", type: "high-demand", passingsM: 1.3, pen: 0.36, fiber: 0.44, has5g: true, demand: 84, conv: 0.219, util: 0.65, zips: 6, zipPrefix: "750", areas: ["Uptown Dallas", "Plano / Frisco", "Arlington", "Fort Worth west", "Irving / Las Colinas", "Garland / Mesquite"] },
  { id: "nyc", name: "New York City", short: "NYC", state: "NY", region: "Northeast", footprint: "Legacy", type: "strong-competitor", passingsM: 1.4, pen: 0.48, fiber: 0.66, has5g: true, demand: 58, conv: 0.198, util: 0.69, zips: 6, zipPrefix: "100", areas: ["Manhattan north", "Manhattan south", "Brooklyn west", "Queens central", "Staten Island", "Bronx south"] },
  { id: "tampa", name: "Tampa", short: "Tampa", state: "FL", region: "Southeast", footprint: "Legacy", type: "strong-competitor", passingsM: 0.7, pen: 0.45, fiber: 0.58, has5g: true, demand: 64, conv: 0.207, util: 0.64, zips: 6, zipPrefix: "336", areas: ["Downtown / Channelside", "Westshore", "Brandon", "New Tampa", "St. Petersburg", "Clearwater"] },
  { id: "charlotte", name: "Charlotte", short: "Charlotte", state: "NC", region: "Southeast", footprint: "Legacy", type: "low-competition", passingsM: 0.6, pen: 0.44, fiber: 0.3, has5g: true, demand: 55, conv: 0.226, util: 0.61, zips: 5, zipPrefix: "282", areas: ["Uptown", "South End", "University City", "Ballantyne", "Matthews"] },
  { id: "columbus", name: "Columbus", short: "Columbus", state: "OH", region: "Central", footprint: "Legacy", type: "high-demand", passingsM: 0.5, pen: 0.35, fiber: 0.38, has5g: true, demand: 80, conv: 0.232, util: 0.63, zips: 5, zipPrefix: "432", areas: ["University district", "Short North", "Dublin", "Westerville", "Grove City"] },
  { id: "austin", name: "Austin", short: "Austin", state: "TX", region: "Central", footprint: "Legacy", type: "high-demand", passingsM: 0.6, pen: 0.34, fiber: 0.52, has5g: true, demand: 88, conv: 0.229, util: 0.67, zips: 5, zipPrefix: "787", areas: ["University / West Campus", "East Austin", "Round Rock", "South Lamar", "Cedar Park"] },
  { id: "milwaukee", name: "Milwaukee", short: "Milwaukee", state: "WI", region: "Central", footprint: "Legacy", type: "low-competition", passingsM: 0.4, pen: 0.45, fiber: 0.24, has5g: false, demand: 50, conv: 0.218, util: 0.58, zips: 4, zipPrefix: "532", areas: ["Downtown / Third Ward", "Wauwatosa", "Bay View", "Brookfield"] },
  { id: "stlouis", name: "St. Louis", short: "St. Louis", state: "MO", region: "Central", footprint: "Legacy", type: "low-competition", passingsM: 0.5, pen: 0.43, fiber: 0.22, has5g: true, demand: 52, conv: 0.214, util: 0.6, zips: 5, zipPrefix: "631", areas: ["Central West End", "South City", "Clayton", "St. Charles", "Florissant"] },
  { id: "phoenix", name: "Phoenix", short: "Phoenix", state: "AZ", region: "West", footprint: "Cox", type: "high-demand", passingsM: 0.8, pen: 0.33, fiber: 0.48, has5g: true, demand: 82, conv: 0.201, util: 0.65, zips: 6, zipPrefix: "850", areas: ["Central Phoenix", "Scottsdale", "Tempe", "Mesa", "Glendale", "Chandler"] },
  { id: "lasvegas", name: "Las Vegas", short: "Las Vegas", state: "NV", region: "West", footprint: "Cox", type: "strong-competitor", passingsM: 0.5, pen: 0.4, fiber: 0.56, has5g: true, demand: 63, conv: 0.196, util: 0.58, zips: 5, zipPrefix: "891", areas: ["The Strip corridor", "Henderson", "Summerlin", "North Las Vegas", "Spring Valley"] },
  { id: "sandiego", name: "San Diego", short: "San Diego", state: "CA", region: "West", footprint: "Cox", type: "strong-competitor", passingsM: 0.4, pen: 0.42, fiber: 0.54, has5g: true, demand: 60, conv: 0.203, util: 0.55, zips: 4, zipPrefix: "921", areas: ["Downtown / Gaslamp", "North County coastal", "Chula Vista", "Mission Valley"] },
  { id: "omaha", name: "Omaha", short: "Omaha", state: "NE", region: "Central", footprint: "Cox", type: "low-competition", passingsM: 0.3, pen: 0.41, fiber: 0.18, has5g: false, demand: 48, conv: 0.221, util: 0.56, zips: 4, zipPrefix: "681", areas: ["Midtown", "West Omaha", "Bellevue", "Papillion"] },
  { id: "okc", name: "Oklahoma City", short: "OKC", state: "OK", region: "Central", footprint: "Cox", type: "low-potential", passingsM: 0.2, pen: 0.38, fiber: 0.12, has5g: false, demand: 30, conv: 0.192, util: 0.52, zips: 4, zipPrefix: "731", areas: ["Downtown / Bricktown", "Edmond", "Norman", "Moore"] },
];

const TYPE_LIFT: Record<MarketType, number> = {
  "high-demand": 380,
  "strong-competitor": 300,
  "low-competition": 290,
  "low-potential": 150,
};

// Footprint totals the generator calibrates to (all fictional).
const TARGET_PASSINGS = 9_800_000;
const TARGET_PENETRATION = 0.412;
const TARGET_FIBER_OVERLAP = 0.46;
const TARGET_NEW_MOVERS = 182_000;

function buildMarkets(): Market[] {
  const rng = new Rng("markets-v1");
  const raw = SEEDS.map((s) => ({ s, passings: s.passingsM * 1e6 * rng.jitter(1, 0.025) }));
  const pScale = TARGET_PASSINGS / raw.reduce((a, r) => a + r.passings, 0);
  const passings = raw.map((r) => Math.round((r.passings * pScale) / 100) * 100);
  passings[passings.length - 1] += TARGET_PASSINGS - passings.reduce((a, b) => a + b, 0);

  const penRaw = SEEDS.map((s, i) => s.pen * passings[i]);
  const penScale = (TARGET_PENETRATION * TARGET_PASSINGS) / penRaw.reduce((a, b) => a + b, 0);
  const fibRaw = SEEDS.map((s, i) => s.fiber * passings[i]);
  const fibScale = (TARGET_FIBER_OVERLAP * TARGET_PASSINGS) / fibRaw.reduce((a, b) => a + b, 0);
  const moverRate = SEEDS.map((s) => (s.type === "high-demand" ? 0.024 : s.type === "low-potential" ? 0.012 : 0.017) * rng.jitter(1, 0.1));
  const moverRaw = SEEDS.map((_, i) => moverRate[i] * passings[i]);
  const moverScale = TARGET_NEW_MOVERS / moverRaw.reduce((a, b) => a + b, 0);
  const movers = moverRaw.map((m) => Math.round(m * moverScale));
  movers[movers.length - 1] += TARGET_NEW_MOVERS - movers.reduce((a, b) => a + b, 0);

  const markets: Market[] = SEEDS.map((s, i) => {
    const isHero = s.id === "dfw";
    const size = passings[i] / 1.3e6;
    return {
      id: s.id,
      name: s.name,
      short: s.short,
      state: s.state,
      region: s.region,
      footprint: s.footprint,
      market_type: s.type,
      passings: passings[i],
      internet_customers: Math.round(s.pen * penScale * passings[i]),
      fiber_overlap_pct: s.fiber * fibScale,
      has_5g_home: s.has5g,
      new_movers_90d: movers[i],
      baseline_connects_per_week: isHero ? 110 : Math.round(110 * size * rng.jitter(1, 0.08)),
      base_lift: TYPE_LIFT[s.type] * (0.55 + 0.45 * Math.sqrt(size)) * rng.jitter(1, 0.05),
      install_slots_per_week: isHero ? 1000 : Math.round(1300 * size * rng.jitter(1, 0.08)),
      install_util: s.util,
      conversion: s.conv,
      demand_index: s.demand,
      competitor_ids: COMPETITORS.filter((c) => c.markets.includes(s.id)).map((c) => c.id),
    };
  });

  // Calibrate each market's base lift on its anchor campaign, so the anchor's simulated ROI equals the
  // readout for comparable past offers (e.g. Dallas–Fort Worth 2-Year Price Guarantee = 71.2%).
  for (const m of markets) {
    const a = [...UPCOMING_SEEDS, ...EXTRA_ANCHORS].find((x) => x.market === m.id && x.targetRoi !== undefined);
    if (!a) continue;
    m.base_lift = calibrateBaseLift(
      {
        market: m, mechanic_id: a.mechanic, plan_id: a.plan, segment_id: a.segment, objective: a.objective,
        discount_depth: a.depth, promo_months: Math.min(24, a.promo ?? mechanicById(a.mechanic).promo_months),
        weeks: a.weeks, budget: a.budget, new_to_spectrum_only: true,
      },
      a.targetRoi!,
    );
  }
  return markets;
}

export const MARKETS: Market[] = buildMarkets();
export const marketById = (id: string) => MARKETS.find((m) => m.id === id)!;

function buildClusters(): ZipCluster[] {
  const rng = new Rng("zip-clusters-v1");
  const out: ZipCluster[] = [];
  for (const s of SEEDS) {
    const m = MARKETS.find((x) => x.id === s.id)!;
    const n = s.zips;
    const weights = Array.from({ length: n }, () => rng.range(0.6, 1.4));
    const wSum = weights.reduce((a, b) => a + b, 0);
    const passings = weights.map((w) => Math.round((m.passings * w) / wSum / 10) * 10);
    passings[n - 1] += m.passings - passings.reduce((a, b) => a + b, 0);
    const marketPen = m.internet_customers / m.passings;
    const pens = passings.map(() => marketPen * rng.range(0.78, 1.22));
    const penAdj = (marketPen * m.passings) / pens.reduce((a, p, i) => a + p * passings[i], 0);
    // Fiber: mark clusters (largest-weight-first after shuffle) until overlap is reached.
    const order = Array.from({ length: n }, (_, i) => i).sort(() => rng.float() - 0.5);
    const fiberSet = new Set<number>();
    let fiberPass = 0;
    for (const i of order) {
      if (fiberPass / m.passings >= m.fiber_overlap_pct) break;
      fiberSet.add(i);
      fiberPass += passings[i];
    }
    const mw = passings.map((p) => p * rng.range(0.7, 1.3));
    const mwSum = mw.reduce((a, b) => a + b, 0);
    const movers = mw.map((w) => Math.round((m.new_movers_90d * w) / mwSum));
    movers[n - 1] += m.new_movers_90d - movers.reduce((a, b) => a + b, 0);
    const fiberComps = COMPETITORS.filter((c) => c.type === "fiber" && c.markets.includes(m.id));

    for (let i = 0; i < n; i++) {
      const pen = pens[i] * penAdj;
      const fiber = fiberSet.has(i);
      const fiveg = m.has_5g_home && rng.float() < 0.72;
      const comps: string[] = [];
      if (fiber && fiberComps.length) comps.push(fiberComps[i % fiberComps.length].id);
      if (fiveg) comps.push("airlink");
      if (COMPETITORS.find((c) => c.id === "orbitnet")!.markets.includes(m.id)) comps.push("orbitnet");
      let type: MarketType = m.market_type;
      if (m.market_type === "low-potential") type = pen < marketPen ? "low-potential" : "low-competition";
      else if (fiber && pen > marketPen * 0.95) type = "strong-competitor";
      else if (!fiber && pen < marketPen * 0.95) type = "high-demand";
      else if (!fiber) type = "low-competition";
      const zipBase = Number(s.zipPrefix) * 100;
      const zipCount = rng.int(3, 6);
      out.push({
        id: `${m.id}-z${i + 1}`,
        market_id: m.id,
        name: s.areas[i],
        zip_codes: Array.from({ length: zipCount }, (_, k) => String(zipBase + ((i * 7 + k * 3 + 1) % 100)).padStart(5, "0")),
        passings: passings[i],
        penetration: pen,
        fiber_available: fiber,
        fiveg_available: fiveg,
        competitor_ids: comps,
        new_movers_90d: movers[i],
        market_type: type,
      });
    }
  }
  return out;
}

export const ZIP_CLUSTERS: ZipCluster[] = buildClusters();

export function lowestCompetitorPrice(competitorIds: string[]): number | null {
  const prices = COMPETITORS.filter((c) => competitorIds.includes(c.id)).map((c) => c.intro_price);
  return prices.length ? Math.min(...prices) : null;
}

export const MARKET_TYPE_LABEL: Record<MarketType, string> = {
  "high-demand": "High demand / low penetration",
  "strong-competitor": "Strong competitor",
  "low-competition": "Low competition / steady demand",
  "low-potential": "Low serviceability or potential",
};

export const INSTALL_WINDOWS = ["8-10am", "10-12", "12-2pm", "2-4", "4-6", "6-8pm"];
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Share of technician slots booked by day x install window for a market (next week). */
export function installHeatmap(marketId: string): number[][] {
  const m = marketById(marketId);
  const rng = new Rng(`heatmap-${marketId}`);
  const windowShape = [1.18, 1.12, 0.92, 0.88, 1.02, 1.08];
  return WEEKDAYS.map((_, d) => {
    const dayShape = d >= 5 ? (d === 5 ? 1.08 : 0.82) : 1.0 + (d === 0 ? 0.04 : 0);
    return windowShape.map((w, k) => {
      let u = m.install_util * 1.12 * w * dayShape * rng.range(0.94, 1.06);
      // Dallas–Fort Worth weekday morning crunch (drives the capacity warning alert).
      if (marketId === "dfw" && d < 5 && k < 2) u = rng.range(0.94, 0.98);
      return Math.min(0.99, Math.max(0.32, u));
    });
  });
}
