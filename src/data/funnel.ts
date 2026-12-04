import type { Device, FunnelSnapshot } from "./types";
import { Rng } from "@/lib/random";
import { addDays, parseISO } from "@/lib/format";
import { APP_TODAY, SEGMENTS } from "./reference";
import { MARKETS } from "./markets";

export const FUNNEL_DAYS = 30;
export const FUNNEL_START = addDays(APP_TODAY, -(FUNNEL_DAYS - 1));

const TARGETS = { visits: 4_600_000, address_checks: 1_100_000, abandonment: 0.62, recovery: 0.14 };

const SEG_FACTORS: Record<string, { check: number; cart: number }> = {
  switchers: { check: 1.12, cart: 1.05 },
  speed: { check: 0.95, cart: 1.12 },
  movers: { check: 1.3, cart: 1.15 },
  "mobile-first": { check: 0.88, cart: 0.9 },
  families: { check: 1.0, cart: 1.0 },
  wfh: { check: 0.9, cart: 1.08 },
};

function build(): FunnelSnapshot[] {
  const rng = new Rng("funnel-v1");
  const rows: FunnelSnapshot[] = [];
  const mWeights = MARKETS.map((m) => m.passings * (m.demand_index / 60));
  const mSum = mWeights.reduce((a, b) => a + b, 0);
  const perDay = TARGETS.visits / FUNNEL_DAYS;
  for (let d = 0; d < FUNNEL_DAYS; d++) {
    const date = addDays(FUNNEL_START, d);
    const dow = parseISO(date).getDay();
    const dayF = (dow === 5 || dow === 6 ? 0.9 : 1.04) * rng.range(0.94, 1.06);
    MARKETS.forEach((m, mi) => {
      const serviceRate = m.market_type === "low-potential" ? 0.7 : 0.81;
      for (const s of SEGMENTS) {
        const sf = SEG_FACTORS[s.id];
        for (const device of ["mobile", "desktop"] as Device[]) {
          const devShare = device === "mobile" ? 0.6 : 0.4;
          const visits = perDay * dayF * (mWeights[mi] / mSum) * s.share_of_traffic * devShare * rng.range(0.9, 1.1);
          const address_checks = visits * 0.24 * sf.check * (device === "mobile" ? 0.92 : 1.12) * rng.range(0.94, 1.06);
          const serviceable = address_checks * serviceRate * rng.range(0.97, 1.03);
          const plan_browse = serviceable * 0.7 * rng.range(0.95, 1.05);
          const carts = plan_browse * 0.42 * sf.cart * rng.range(0.94, 1.06);
          const checkouts = carts * (device === "mobile" ? 0.56 : 0.66) * rng.range(0.95, 1.05);
          const orders = checkouts * (device === "mobile" ? 0.6 : 0.66) * rng.range(0.95, 1.05);
          const installs = orders * 0.93 * rng.range(0.98, 1.01);
          const abandoned_contacted = (carts - orders) * 0.55;
          const recovered_orders = abandoned_contacted * 0.14 * rng.range(0.85, 1.15);
          rows.push({ date, market_id: m.id, segment: s.id, device, visits, address_checks, serviceable, plan_browse, carts, checkouts, orders, installs, abandoned_contacted, recovered_orders });
        }
      }
    });
  }
  // Calibrate footprint totals.
  const tot = (k: keyof FunnelSnapshot) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const sV = TARGETS.visits / tot("visits");
  const sA = TARGETS.address_checks / tot("address_checks");
  const sS = sA; // keep serviceability ratio
  for (const r of rows) {
    r.visits *= sV;
    r.address_checks *= sA;
    r.serviceable *= sS;
    r.plan_browse *= sS;
    r.carts *= sS;
    r.checkouts *= sS;
  }
  const sO = ((1 - TARGETS.abandonment) * tot("carts")) / tot("orders");
  for (const r of rows) {
    r.orders *= sO;
    r.installs *= sO;
    r.abandoned_contacted = (r.carts - r.orders) * 0.55;
  }
  const sR = (TARGETS.recovery * tot("abandoned_contacted")) / tot("recovered_orders");
  for (const r of rows) r.recovered_orders *= sR;
  return rows;
}

export const FUNNEL: FunnelSnapshot[] = build();

/** Intent score distribution (0-100 in 10-pt buckets) per segment. */
const INTENT_SHAPE: Record<string, number[]> = {
  switchers: [6, 9, 12, 14, 15, 14, 11, 9, 6, 4],
  speed: [5, 7, 9, 11, 13, 15, 15, 12, 8, 5],
  movers: [3, 5, 7, 10, 13, 15, 16, 14, 10, 7],
  "mobile-first": [9, 12, 14, 15, 14, 12, 10, 7, 4, 3],
  families: [6, 8, 11, 13, 15, 15, 13, 10, 6, 3],
  wfh: [5, 7, 9, 12, 14, 15, 14, 12, 8, 4],
};
export function intentDistribution(visitsBySegment: Record<string, number>) {
  return Array.from({ length: 10 }, (_, b) => {
    const row: Record<string, number | string> = { bucket: `${b * 10}-${b * 10 + 9}` };
    for (const s of SEGMENTS) {
      const shape = INTENT_SHAPE[s.id];
      const total = shape.reduce((a, x) => a + x, 0);
      row[s.id] = ((visitsBySegment[s.id] ?? 0) * shape[b]) / total;
    }
    return row;
  });
}

/** Uplift quadrant shares per segment: persuadables, sure things, lost causes, do-not-disturb. */
export const UPLIFT_SHARES: Record<string, [number, number, number, number]> = {
  switchers: [0.34, 0.12, 0.47, 0.07],
  speed: [0.18, 0.24, 0.5, 0.08],
  movers: [0.31, 0.22, 0.42, 0.05],
  "mobile-first": [0.22, 0.14, 0.56, 0.08],
  families: [0.2, 0.21, 0.52, 0.07],
  wfh: [0.16, 0.26, 0.5, 0.08],
};

export const DROPOFF_PAGES = ["Address check", "Plan selector", "Cart review", "Checkout – details", "Checkout – payment", "Install date picker"];
export const DROPOFF_STEPS = ["Page load", "First input", "Validation", "Submit"];
/** Share of sessions exiting at each page x interaction step. */
export function dropoffMatrix(device: Device | "all"): number[][] {
  const rng = new Rng(`dropoff-${device}`);
  const base = [
    [0.04, 0.09, 0.21, 0.05], // address check: validation (not serviceable / unit not found)
    [0.06, 0.24, 0.05, 0.07], // plan selector: first input (choice overload)
    [0.05, 0.08, 0.04, 0.09],
    [0.03, 0.07, 0.11, 0.04],
    [0.04, 0.09, 0.14, 0.26], // checkout payment: submit
    [0.05, 0.22, 0.08, 0.06], // install date picker: first input (no near-term slots)
  ];
  const devF = device === "mobile" ? 1.15 : device === "desktop" ? 0.8 : 1;
  return base.map((row) => row.map((x) => Math.min(0.45, x * devF * rng.range(0.92, 1.08))));
}

// ---------------------------------------------------------------------------
// Traffic sources ("channels" into the shopping journey)
// ---------------------------------------------------------------------------
/**
 * Each source has a share of visits and conversion indices (1.0 = average) for the four step ratios
 * that differ by source. Indices are normalised per stage (see sourceScale), so selecting every source
 * reproduces the footprint totals exactly and the numbers stay consistent with the rest of the page.
 */
export const SOURCES = [
  { id: "search", name: "Search (paid & organic)", share: 0.34, idx: { check: 1.08, cart: 1.06, checkout: 1.04, order: 1.05 } },
  { id: "direct", name: "Direct & brand", share: 0.24, idx: { check: 0.98, cart: 1.1, checkout: 1.08, order: 1.1 } },
  { id: "crm", name: "Email & SMS", share: 0.14, idx: { check: 1.2, cart: 1.2, checkout: 1.12, order: 1.15 } },
  { id: "social", name: "Paid social & display", share: 0.18, idx: { check: 0.82, cart: 0.8, checkout: 0.88, order: 0.82 } },
  { id: "partner", name: "Partners & referral", share: 0.1, idx: { check: 1.0, cart: 1.05, checkout: 1.0, order: 1.02 } },
] as const;

export type SourceId = (typeof SOURCES)[number]["id"];
export type FunnelMetric = "visits" | "address_checks" | "serviceable" | "plan_browse" | "carts" | "checkouts" | "orders" | "installs" | "abandoned_contacted" | "recovered_orders";

/** Multipliers to apply to each funnel metric when only `selected` sources are kept (empty = all sources). */
export function sourceScale(selected: string[]): Record<FunnelMetric, number> {
  const cum = (s: (typeof SOURCES)[number]): Record<FunnelMetric, number> => {
    const c = s.idx.check, ca = c * s.idx.cart, co = ca * s.idx.checkout, o = co * s.idx.order;
    return { visits: 1, address_checks: c, serviceable: c, plan_browse: c, carts: ca, checkouts: co, orders: o, installs: o, abandoned_contacted: ca, recovered_orders: ca };
  };
  const keys = Object.keys(cum(SOURCES[0])) as FunnelMetric[];
  const out = {} as Record<FunnelMetric, number>;
  for (const k of keys) {
    const total = SOURCES.reduce((a, s) => a + s.share * cum(s)[k], 0);
    const part = SOURCES.filter((s) => !selected.length || selected.includes(s.id)).reduce((a, s) => a + s.share * cum(s)[k], 0);
    out[k] = part / total;
  }
  return out;
}

export function applyScale(rows: FunnelSnapshot[], scale: Record<FunnelMetric, number>): FunnelSnapshot[] {
  return rows.map((r) => {
    const o = { ...r };
    for (const k of Object.keys(scale) as FunnelMetric[]) o[k] = r[k] * scale[k];
    return o;
  });
}
