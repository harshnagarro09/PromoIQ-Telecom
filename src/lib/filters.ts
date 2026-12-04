import type { Alert, Campaign, FunnelSnapshot } from "@/data/types";

/**
 * The four global filters, shared by every page. Selections persist across navigation.
 * - markets:   picked per market or a whole region at once (regions are just market groups)
 * - segments:  customer segment targeted / observed
 * - mechanics: offer mechanic
 * - payments:  where new customers pay their bill (re-weights results, does not exclude campaigns)
 * Post-Event Analytics also uses two extra filters (they do not affect other pages):
 * - campaigns: specific completed campaigns
 * - periods:   campaign launch quarter ("q1" = Jan–Mar, "q2" = Apr–Jun)
 */
export interface Filters {
  markets: string[];
  segments: string[];
  mechanics: string[];
  payments: string[];
  campaigns: string[];
  periods: string[];
}
export type FilterKey = keyof Filters;
export const ALL_FILTERS: FilterKey[] = ["markets", "segments", "mechanics", "payments"];
export const POST_EVENT_FILTERS: FilterKey[] = [...ALL_FILTERS, "campaigns", "periods"];
export const PLAN_FILTERS: FilterKey[] = ["markets", "segments", "mechanics"];

export const EMPTY_FILTERS: Filters = { markets: [], segments: [], mechanics: [], payments: [], campaigns: [], periods: [] };

export const marketMatches = (marketId: string, f: Filters) => !f.markets.length || f.markets.includes(marketId);

export const campaignMatches = (c: Campaign, f: Filters) =>
  marketMatches(c.market_id, f) &&
  (!f.segments.length || f.segments.includes(c.segment_id)) &&
  (!f.mechanics.length || f.mechanics.includes(c.mechanic_id));

export const funnelRowMatches = (r: FunnelSnapshot, f: Filters) =>
  marketMatches(r.market_id, f) && (!f.segments.length || f.segments.includes(r.segment));

export const alertMatches = (a: Alert, f: Filters) => marketMatches(a.market_id, f);

export const activeFilterCount = (f: Filters) => Object.values(f).reduce((a, v) => a + (v.length ? 1 : 0), 0);

/** Launch quarter of a campaign start date (YYYY-MM-DD). */
export const quarterOf = (start: string) => (Number(start.slice(5, 7)) <= 3 ? "q1" : "q2");

/** Post-event only: the campaign / launch-quarter filters (not part of campaignMatches so other pages are unaffected). */
export const postEventMatches = (c: Campaign, f: Filters) =>
  (!f.campaigns.length || f.campaigns.includes(c.id)) && (!f.periods.length || f.periods.includes(quarterOf(c.start)));
