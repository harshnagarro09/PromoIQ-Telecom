// All data in PromoIQ – Telecom is FICTIONAL and illustrative. Not Charter figures.

export type Region = "West" | "Central" | "Southeast" | "Northeast";
export type Footprint = "Legacy" | "Cox";
export type MarketType = "high-demand" | "strong-competitor" | "low-competition" | "low-potential";

export interface Market {
  id: string;
  name: string;
  short: string;
  state: string;
  region: Region;
  footprint: Footprint;
  market_type: MarketType;
  passings: number;
  internet_customers: number;
  fiber_overlap_pct: number;
  has_5g_home: boolean;
  new_movers_90d: number;
  baseline_connects_per_week: number;
  base_lift: number;
  /** Market-level lead-to-order conversion tendency (fraction). */
  conversion: number;
  /** Search / digital demand index, 0-100. */
  demand_index: number;
  competitor_ids: string[];
}

export interface ZipCluster {
  id: string;
  market_id: string;
  name: string;
  zip_codes: string[];
  passings: number;
  penetration: number;
  fiber_available: boolean;
  fiveg_available: boolean;
  competitor_ids: string[];
  new_movers_90d: number;
  market_type: MarketType;
}

export type CompetitorType = "fiber" | "5g-home" | "satellite";
export interface Competitor {
  id: string;
  name: string;
  type: CompetitorType;
  /** The kind of real-world rival this fictional brand stands in for. */
  profile: string;
  markets: string[];
  intro_price: number;
  top_speed: string;
  /** Years the rival locks its price (5 = 5-year guarantee, 0 = flat pricing, null = not published). */
  price_lock_years?: number | null;
}

export interface Plan {
  id: string;
  name: string;
  speed_mbps: number;
  /** Standard monthly rate after the promotional year (demo assumption). */
  list_price: number;
  /** Spectrum's published Year-1 price for new customers. */
  year1_price: number;
}

export type Level = "Low" | "Med" | "High";
export interface Segment {
  id: string;
  name: string;
  share_of_traffic: number;
  price_sensitivity: Level;
  bundle_propensity: number;
  response_multiplier: number;
  top_tier_viewed: string;
  best_offer: string;
  expected_lift_pp: number;
}

export interface OfferMechanic {
  id: string;
  name: string;
  short: string;
  multiplier: number;
  early_disconnect_rate: number;
  cost_model: string;
  /** Default length of the promotional price, in months. */
  promo_months: number;
}

export type ObjectiveId = "max-connects" | "new-customers";
export interface Objective {
  id: ObjectiveId;
  name: string;
  multiplier: number;
}

export type ChannelId =
  | "paid-search" | "paid-social" | "display" | "direct-mail" | "email"
  | "referral" | "retail" | "door-to-door" | "inbound-call";
export interface Channel {
  id: ChannelId;
  name: string;
  lead_quality: number;
  conversion: number;
  cost_efficiency: number;
  leads_per_k: number;
}

export type CampaignStatus = "completed" | "in-flight" | "recommended" | "needs-attention" | "accepted" | "rejected";
export type CampaignTag = "Targets fiber entry" | "New-market launch" | "New-mover hotspot" | "Low penetration";

/** Where new customers pay their Spectrum bill. */
export interface PaymentChannel {
  id: string;
  name: string;
  /** 24-month value relative to the campaign average (AutoPay customers stay longer). */
  value_mult: number;
  /** Early-disconnect rate relative to the campaign average. */
  disconnect_mult: number;
}

export interface CampaignActual {
  leads: number;
  orders: number;
  /** Campaign connects (attributed via offer code or exposure). */
  connects: number;
  baseline: number;
  early_disconnects: number;
  /** Expected 24-month revenue per net incremental connect. */
  value_24m: number;
  revenue_24m: number;
  mobile_attach_connects: number;
  connects_500plus: number;
}

export type InflightFlag = "Underperform" | "Competitor" | "Subsidy leakage";

export interface InflightState {
  day: number;
  total_days: number;
  orders_to_date: number;
  planned_orders_to_date: number;
  spend_to_date: number;
  planned_spend_to_date: number;
  competitor_pressure: number;
  flags: InflightFlag[];
  daily: { day: number; orders: number; plan: number }[];
  explanation: string;
}

export interface Campaign {
  id: string;
  name: string;
  market_id: string;
  zip_cluster_ids: string[];
  mechanic_id: string;
  plan_id: string;
  segment_id: string;
  objective: ObjectiveId;
  channel_mix: Partial<Record<ChannelId, number>>;
  start: string;
  weeks: number;
  budget: number;
  discount_depth: number;
  promo_months: number;
  new_to_spectrum_only: boolean;
  status: CampaignStatus;
  fy: number;
  offer_line: string;
  rationale: string;
  tags: CampaignTag[];
  attention_reason?: string;
  predicted: { connects: number; roi: number; stay_90d: number; confidence: number };
  /** Share of new connects by bill-payment channel (sums to 1). */
  payment_mix?: Record<string, number>;
  actual?: CampaignActual;
  inflight?: InflightState;
}

export interface ChannelResult {
  channel: ChannelId;
  month: string; // YYYY-MM
  market_id: string;
  spend: number;
  leads: number;
  lead_quality: number;
  orders: number;
  net_incremental_connects: number;
}

export type Device = "mobile" | "desktop";
export interface FunnelSnapshot {
  date: string;
  market_id: string;
  segment: string;
  device: Device;
  visits: number;
  address_checks: number;
  serviceable: number;
  plan_browse: number;
  carts: number;
  checkouts: number;
  orders: number;
  abandoned_contacted: number;
  recovered_orders: number;
}

export type Severity = "critical" | "warning" | "insight";
export interface Alert {
  id: string;
  severity: Severity;
  type: string;
  title: string;
  detail: string;
  market_id: string;
  impact_label: string;
  created_at: string;
  status: "active" | "dismissed";
  counter_offer?: {
    mechanic_id: string;
    plan_id: string;
    segment_id: string;
    objective: ObjectiveId;
    discount_depth: number;
    weeks: number;
    budget: number;
  };
}
