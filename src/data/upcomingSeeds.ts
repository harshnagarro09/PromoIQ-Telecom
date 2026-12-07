import type { CampaignTag, ObjectiveId } from "./types";

/**
 * The 14 campaigns in the next-8-weeks plan. Offers mirror Spectrum's public new-customer constructs
 * (Year-1 pricing, Price Guarantee, Internet + Mobile bundles, WiFi upgrades, mover offers).
 * `targetRoi` marks the market's calibration anchor: the market's base lift is solved so this
 * campaign's simulated ROI equals the post-event readout for comparable past offers.
 */
export interface UpcomingSeed {
  id: string; market: string; mechanic: string; plan: string; segment: string; objective: ObjectiveId;
  label: string; start: string; weeks: number; budget: number; depth: number; promo?: number;
  status: "recommended" | "needs-attention"; tags: CampaignTag[]; rationale: string; reason?: string;
  clusters?: string[]; targetRoi?: number;
}

export const UPCOMING_SEEDS: UpcomingSeed[] = [
  {
    id: "up-dfw-lock", market: "dfw", mechanic: "price-lock", plan: "internet-500", segment: "switchers", objective: "max-connects",
    label: "2-Year Price Guarantee", start: "2026-09-21", weeks: 8, budget: 420000, depth: 0.35, promo: 24, status: "recommended",
    tags: ["Low penetration", "Targets fiber entry"], targetRoi: 0.712,
    rationale: "Broadband growth: DFW penetration is 36% against a 41% footprint average, so there are many homes not yet customers. January's Price Guarantee was the market's best performer; it wins new connections from AT&T Fiber and T-Mobile Home Internet switchers without dropping to the $40 Year-1 price.",
  },
  {
    id: "up-lv-launch", market: "lasvegas", mechanic: "intro-price", plan: "internet-500", segment: "switchers", objective: "new-customers",
    label: "New-market launch Year-1 price", start: "2026-09-21", weeks: 8, budget: 310000, depth: 0.529, status: "recommended",
    tags: ["New-market launch"], targetRoi: 0.78,
    rationale: "New customer acquisition: Households move to Spectrum branding from Sep 16. Internet 500 at the $40 Year-1 price plus a free Unlimited Mobile line gives switchers a clear reason to connect with Spectrum over Verizon Fios.",
  },
  {
    id: "up-sd-bundle", market: "sandiego", mechanic: "bundle-credit", plan: "internet-500", segment: "mobile-first", objective: "max-connects",
    label: "Internet + Mobile bundle", start: "2026-09-28", weeks: 6, budget: 180000, depth: 0.529, status: "recommended",
    tags: ["New-market launch"], targetRoi: 0.58,
    rationale: "Broadband growth: Internet + Mobile shoppers are 15% of San Diego web traffic. A broadband plan with Mobile lines included turns more of them into new broadband connections and adds Mobile lines per order.",
  },
  {
    id: "up-columbus-movers", market: "columbus", mechanic: "new-mover", plan: "internet-500", segment: "movers", objective: "new-customers",
    label: "Mover offer", start: "2026-09-21", weeks: 6, budget: 160000, depth: 0.529, status: "recommended",
    tags: ["New-mover hotspot", "Low penetration"], targetRoi: 0.96,
    rationale: "New customer acquisition: new-housing permits are up across Columbus ZIP clusters, and the March mover offer was the top-ROI completed campaign. Internet 500 at $40 with waived pro installation removes move-in friction and wins movers before a rival does.",
  },
  {
    id: "up-la-bundle", market: "la", mechanic: "bundle-credit", plan: "internet-500", segment: "mobile-first", objective: "max-connects",
    label: "Internet + Mobile bundle wave 2", start: "2026-10-05", weeks: 8, budget: 260000, depth: 0.529, status: "recommended",
    tags: ["Targets fiber entry"], clusters: ["la-z1", "la-z2", "la-z4"], targetRoi: 0.53,
    rationale: "The live LA bundle is tracking near plan with 61% Mobile attach. Extending it into Q4 holds share where fiber overlaps 59% of passings and T-Mobile Home Internet is discounting.",
  },
  {
    id: "up-charlotte-install", market: "charlotte", mechanic: "waived-install", plan: "internet-500", segment: "families", objective: "max-connects",
    label: "Waived pro installation", start: "2026-10-12", weeks: 6, budget: 150000, depth: 0.47, status: "recommended",
    tags: [], targetRoi: 0.42,
    rationale: "Replaces the Charlotte prepaid-card offer, which leaks 41% of spend to households that would have bought anyway. A lighter offer keeps volume at far lower subsidy.",
  },
  {
    id: "up-omaha-upgrade", market: "omaha", mechanic: "speed-upgrade", plan: "internet-gig", segment: "wfh", objective: "new-customers",
    label: "New-market launch 1 Gig upgrade", start: "2026-10-05", weeks: 6, budget: 150000, depth: 0.43, status: "recommended",
    tags: ["New-market launch"], targetRoi: 0.475,
    rationale: "Omaha has only 17% fiber overlap, one of the lowest in the footprint. Internet 1 Gig at $60 with Advanced WiFi introduces Spectrum to work-from-home households without a deep cut.",
  },
  {
    id: "up-nyc-lock", market: "nyc", mechanic: "price-lock", plan: "internet-500", segment: "families", objective: "max-connects",
    label: "2-Year Price Guarantee – Q4", start: "2026-10-19", weeks: 8, budget: 170000, depth: 0.41, promo: 24, status: "recommended",
    tags: ["Targets fiber entry"], targetRoi: 0.66,
    rationale: "The Verizon Fios 2 Gig promotion overlaps Brooklyn and Queens. A 2-year Price Guarantee with a 5% early-disconnect rate defends the highest-value households.",
  },
  {
    id: "up-milwaukee-referral", market: "milwaukee", mechanic: "referral", plan: "internet-500", segment: "families", objective: "new-customers",
    label: "Referral credit", start: "2026-10-26", weeks: 6, budget: 150000, depth: 0.47, status: "recommended",
    tags: [], targetRoi: 0.45,
    rationale: "Referral leads in Milwaukee carry the highest lead quality (78). The spring referral offer converted 1.3x the channel average.",
  },
  {
    id: "up-stl-intro", market: "stlouis", mechanic: "intro-price", plan: "internet-500", segment: "switchers", objective: "new-customers",
    label: "Switcher Year-1 price", start: "2026-11-02", weeks: 6, budget: 150000, depth: 0.529, status: "recommended",
    tags: [], targetRoi: 0.62,
    rationale: "St. Louis switchers see little fiber choice (21% overlap). Internet 500 at $40 with no contract or data cap is expected to beat the spring waived-install offer, which returned 12% ROI.",
  },
  // ---- Needs attention ----
  {
    id: "up-dfw-gift", market: "dfw", mechanic: "gift-card", plan: "internet-500", segment: "switchers", objective: "max-connects",
    label: "$200 prepaid card", start: "2026-09-28", weeks: 6, budget: 340000, depth: 0.529, status: "needs-attention",
    tags: ["Low penetration"],
    rationale: "Targets the same switchers as the DFW Price Guarantee while weekday install windows are forecast at 96%.",
    reason: "Capacity clash: overlaps the DFW Price Guarantee while weekday 8am-12pm install slots are forecast at 96%.",
  },
  {
    id: "up-la-intro", market: "la", mechanic: "intro-price", plan: "internet-100", segment: "switchers", objective: "new-customers",
    label: "$30/mo Internet 100", start: "2026-10-12", weeks: 8, budget: 320000, depth: 0.4, status: "needs-attention",
    tags: ["Targets fiber entry"], clusters: ["la-z1", "la-z2", "la-z4"],
    rationale: "A $30 entry-tier offer in the same three ZIP clusters as the LA bundle wave 2.",
    reason: "Below the $40 ARPU-at-connect floor ($30/mo), and overlaps LA bundle wave 2 in the same ZIP clusters, so the offers would cannibalise each other.",
  },
  {
    id: "up-okc-install", market: "okc", mechanic: "waived-install", plan: "internet-500", segment: "families", objective: "max-connects",
    label: "New-market launch waived install", start: "2026-10-05", weeks: 6, budget: 200000, depth: 0.47, status: "needs-attention",
    tags: ["New-market launch"], targetRoi: 0.11,
    rationale: "Oklahoma City has the lowest demand index (30) and serviceability in the footprint.",
    reason: "Low ROI: predicted return is below the 25% portfolio hurdle in a low-serviceability market.",
  },
  {
    id: "up-austin-gig", market: "austin", mechanic: "speed-upgrade", plan: "internet-gig", segment: "speed", objective: "max-connects",
    label: "Gamer 1 Gig upgrade", start: "2026-10-19", weeks: 6, budget: 240000, depth: 0.43, status: "needs-attention",
    tags: ["Targets fiber entry"], targetRoi: 0.21,
    rationale: "Targets speed seekers after the college move-in window has closed.",
    reason: "Low ROI: launches after the Aug 15 – Sep 5 move-in peak. A mover offer timed for move-in would return about 2x.",
  },
];

/** Calibration anchors for markets with no upcoming campaign (comparable past offers). */
export const EXTRA_ANCHORS: UpcomingSeed[] = [
  {
    id: "anchor-tampa", market: "tampa", mechanic: "intro-price", plan: "internet-gig", segment: "switchers", objective: "max-connects",
    label: "", start: "2026-09-21", weeks: 6, budget: 350000, depth: 0.43, status: "recommended", tags: [], rationale: "", targetRoi: 0.45,
  },
  {
    id: "anchor-phoenix", market: "phoenix", mechanic: "speed-upgrade", plan: "internet-gig", segment: "switchers", objective: "max-connects",
    label: "", start: "2026-09-21", weeks: 6, budget: 250000, depth: 0.43, status: "recommended", tags: [], rationale: "", targetRoi: 0.5,
  },
];

export const HERO_CAMPAIGN_ID = "up-dfw-lock";
