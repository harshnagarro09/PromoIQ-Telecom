import type { Channel, Competitor, Objective, OfferMechanic, PaymentChannel, Plan, Segment, Region } from "./types";

/**
 * Reference data modelled on Spectrum's public residential Internet offer (spectrum.com, Nov 2026):
 * Internet 100 / 500 / 1 Gig / 2 Gig with Year-1 prices of $30 / $40 / $60 / $80, a free Unlimited
 * Mobile line for a year, Internet + Mobile bundles with a 2-year Price Guarantee, Advanced WiFi ($10/mo)
 * and Invincible WiFi (5G backup), no contracts and no data caps.
 * Standard (post-Year-1) rates are not published, so `list_price` values are DEMO ASSUMPTIONS.
 * Every volume and financial figure in the app is fictional.
 */

/** The demo's "today". Every relative date in the app is anchored here. */
export const APP_TODAY = "2026-09-15";
export const APP_LAST_SCAN = "2026-09-15T22:00";

export const REGIONS: Region[] = ["West", "Central", "Southeast", "Northeast"];

export const PLANS: Plan[] = [
  { id: "internet-100", name: "Internet 100", speed_mbps: 100, list_price: 65, year1_price: 30 },
  { id: "internet-500", name: "Internet 500", speed_mbps: 500, list_price: 85, year1_price: 40 },
  { id: "internet-gig", name: "Internet 1 Gig", speed_mbps: 1000, list_price: 105, year1_price: 60 },
  { id: "internet-2gig", name: "Internet 2 Gig", speed_mbps: 2000, list_price: 125, year1_price: 80 },
];

export const SEGMENTS: Segment[] = [
  { id: "switchers", name: "Price-sensitive switchers", share_of_traffic: 0.24, price_sensitivity: "High", bundle_propensity: 0.28, response_multiplier: 1.15, top_tier_viewed: "internet-100", best_offer: "Internet 500 at the $40 Year-1 price + free Unlimited Mobile line", expected_lift_pp: 3.8 },
  { id: "speed", name: "Speed seekers and gamers", share_of_traffic: 0.14, price_sensitivity: "Low", bundle_propensity: 0.22, response_multiplier: 0.95, top_tier_viewed: "internet-gig", best_offer: "Free upgrade to Internet 1 Gig with Advanced WiFi", expected_lift_pp: 2.1 },
  { id: "movers", name: "New movers", share_of_traffic: 0.17, price_sensitivity: "Med", bundle_propensity: 0.35, response_multiplier: 1.2, top_tier_viewed: "internet-500", best_offer: "Mover offer: Internet 500 $40/mo + waived pro installation", expected_lift_pp: 4.6 },
  { id: "mobile-first", name: "Mobile-first households", share_of_traffic: 0.15, price_sensitivity: "Med", bundle_propensity: 0.62, response_multiplier: 1.0, top_tier_viewed: "internet-500", best_offer: "Internet + Mobile bundle with 2-year Price Guarantee", expected_lift_pp: 3.1 },
  { id: "families", name: "Families and heavy users", share_of_traffic: 0.18, price_sensitivity: "Med", bundle_propensity: 0.48, response_multiplier: 1.05, top_tier_viewed: "internet-gig", best_offer: "Internet 1 Gig with Advanced WiFi included", expected_lift_pp: 2.7 },
  { id: "wfh", name: "Work-from-home", share_of_traffic: 0.12, price_sensitivity: "Low", bundle_propensity: 0.3, response_multiplier: 0.9, top_tier_viewed: "internet-gig", best_offer: "Invincible WiFi (5G backup + battery) included", expected_lift_pp: 1.9 },
];

export const MECHANICS: OfferMechanic[] = [
  { id: "intro-price", name: "Year-1 intro price", short: "Year-1 price", multiplier: 1.2, early_disconnect_rate: 0.08, cost_model: "(standard rate − Year-1 price) × 12 months", promo_months: 12 },
  { id: "price-lock", name: "Price Guarantee", short: "Price Guarantee", multiplier: 1.15, early_disconnect_rate: 0.05, cost_model: "Locked rate below standard for 24 months", promo_months: 24 },
  { id: "speed-upgrade", name: "Free speed upgrade", short: "Speed upgrade", multiplier: 1.0, early_disconnect_rate: 0.06, cost_model: "Higher tier at a lower-tier price for 12 months", promo_months: 12 },
  { id: "gift-card", name: "Prepaid card", short: "Prepaid card", multiplier: 1.35, early_disconnect_rate: 0.12, cost_model: "One-off $100–$300 Visa prepaid card after install (stores and door-to-door)", promo_months: 12 },
  { id: "waived-install", name: "Waived pro installation", short: "Waived install", multiplier: 0.85, early_disconnect_rate: 0.07, cost_model: "Professional installation fee waived", promo_months: 12 },
  { id: "free-router", name: "WiFi upgrade", short: "WiFi upgrade", multiplier: 0.8, early_disconnect_rate: 0.06, cost_model: "Advanced WiFi ($10/mo) or Invincible WiFi included for 12 months", promo_months: 12 },
  { id: "bundle-credit", name: "Internet + Mobile bundle", short: "Mobile bundle", multiplier: 1.1, early_disconnect_rate: 0.04, cost_model: "2 Unlimited lines $60/mo, 2-year Price Guarantee, Switch & save credit", promo_months: 24 },
  { id: "referral", name: "Referral credit", short: "Referral", multiplier: 0.9, early_disconnect_rate: 0.045, cost_model: "Bill credit to referrer and new customer", promo_months: 12 },
  { id: "new-mover", name: "Mover offer", short: "Mover offer", multiplier: 1.25, early_disconnect_rate: 0.07, cost_model: "Year-1 price + waived pro installation at move-in", promo_months: 12 },
];

export const OBJECTIVES: Objective[] = [
  { id: "max-connects", name: "Maximise incremental connects", multiplier: 1.0 },
  { id: "defend", name: "Defend market vs fiber / 5G", multiplier: 0.95 },
  { id: "switchers", name: "Win switchers", multiplier: 1.05 },
  { id: "attach", name: "Grow Internet + Mobile attach", multiplier: 0.92 },
  { id: "cox-launch", name: "Support Cox market launch", multiplier: 1.1 },
  { id: "new-movers", name: "Capture new movers", multiplier: 1.08 },
];

/** Acquisition channels. `leads_per_k` = qualified leads per $1K, `conversion` = relative lead-to-order rate. */
export const CHANNELS: Channel[] = [
  { id: "paid-search", name: "Paid search", lead_quality: 71, conversion: 1.12, cost_efficiency: 1.1, leads_per_k: 34 },
  { id: "paid-social", name: "Paid social", lead_quality: 52, conversion: 0.8, cost_efficiency: 0.85, leads_per_k: 36 },
  { id: "display", name: "Streaming TV & display", lead_quality: 44, conversion: 0.66, cost_efficiency: 0.7, leads_per_k: 39 },
  { id: "direct-mail", name: "Direct mail", lead_quality: 48, conversion: 0.76, cost_efficiency: 0.8, leads_per_k: 23 },
  { id: "email", name: "Email & SMS", lead_quality: 62, conversion: 1.0, cost_efficiency: 1.25, leads_per_k: 42 },
  { id: "referral", name: "Referral", lead_quality: 78, conversion: 1.34, cost_efficiency: 1.5, leads_per_k: 23 },
  { id: "retail", name: "Spectrum stores", lead_quality: 69, conversion: 1.18, cost_efficiency: 0.95, leads_per_k: 18 },
  { id: "door-to-door", name: "Door-to-door sales", lead_quality: 55, conversion: 0.94, cost_efficiency: 0.9, leads_per_k: 21 },
  { id: "inbound-call", name: "Inbound sales calls", lead_quality: 74, conversion: 1.28, cost_efficiency: 1.2, leads_per_k: 26 },
];

/**
 * Competitors are FICTIONAL brands, each modelled on a type of rival Spectrum meets locally.
 * Intro prices are illustrative.
 */
export const COMPETITORS: Competitor[] = [
  { id: "fiberco", name: "FiberCo", type: "fiber", profile: "National telco fiber", markets: ["la", "dfw", "austin", "charlotte", "columbus", "milwaukee", "stlouis", "sandiego", "okc", "tampa"], intro_price: 55, top_speed: "5 Gig" },
  { id: "velo", name: "Velo Fiber", type: "fiber", profile: "Regional telco fiber", markets: ["nyc", "tampa", "la", "phoenix", "lasvegas", "omaha"], intro_price: 50, top_speed: "2 Gig" },
  { id: "summit", name: "Summit Fiber", type: "fiber", profile: "Independent fiber overbuilder", markets: ["austin", "charlotte", "omaha"], intro_price: 65, top_speed: "8 Gig" },
  { id: "airlink", name: "AirLink 5G", type: "5g-home", profile: "Wireless carrier 5G home Internet", markets: ["la", "dfw", "nyc", "tampa", "austin", "phoenix", "lasvegas", "sandiego", "columbus", "charlotte", "stlouis"], intro_price: 50, top_speed: "415 Mbps" },
  { id: "orbitnet", name: "OrbitNet", type: "satellite", profile: "Low-earth-orbit satellite", markets: ["okc", "omaha", "stlouis", "milwaukee", "phoenix"], intro_price: 120, top_speed: "250 Mbps" },
];

export const COMPETITOR_TYPE_LABEL: Record<string, string> = {
  fiber: "Fiber",
  "5g-home": "5G home Internet",
  satellite: "Satellite",
};

/** Bill-payment channels Spectrum customers use (shares and value effects are demo assumptions). */
export const PAYMENT_CHANNELS: PaymentChannel[] = [
  { id: "app", name: "My Spectrum App", value_mult: 1.06, disconnect_mult: 0.8 },
  { id: "web", name: "Spectrum.com", value_mult: 1.0, disconnect_mult: 1.0 },
  { id: "autopay", name: "AutoPay (bank / card)", value_mult: 1.14, disconnect_mult: 0.55 },
  { id: "phone", name: "Pay by phone", value_mult: 0.9, disconnect_mult: 1.35 },
  { id: "store", name: "Spectrum store", value_mult: 0.92, disconnect_mult: 1.25 },
  { id: "locations", name: "Authorized payment locations", value_mult: 0.82, disconnect_mult: 1.7 },
  { id: "mail", name: "Mail (check)", value_mult: 0.88, disconnect_mult: 1.45 },
];

/** Typical payment mix by segment (weights, normalised per campaign with noise). */
export const SEGMENT_PAYMENT_MIX: Record<string, Record<string, number>> = {
  switchers: { app: 0.26, web: 0.2, autopay: 0.18, phone: 0.12, store: 0.09, locations: 0.11, mail: 0.04 },
  speed: { app: 0.38, web: 0.24, autopay: 0.3, phone: 0.03, store: 0.03, locations: 0.01, mail: 0.01 },
  movers: { app: 0.33, web: 0.24, autopay: 0.25, phone: 0.06, store: 0.06, locations: 0.04, mail: 0.02 },
  "mobile-first": { app: 0.45, web: 0.12, autopay: 0.24, phone: 0.06, store: 0.08, locations: 0.04, mail: 0.01 },
  families: { app: 0.28, web: 0.22, autopay: 0.34, phone: 0.07, store: 0.04, locations: 0.03, mail: 0.02 },
  wfh: { app: 0.3, web: 0.27, autopay: 0.36, phone: 0.03, store: 0.02, locations: 0.01, mail: 0.01 },
};

export const planById = (id: string) => PLANS.find((p) => p.id === id)!;
export const segmentById = (id: string) => SEGMENTS.find((s) => s.id === id)!;
export const mechanicById = (id: string) => MECHANICS.find((m) => m.id === id)!;
export const objectiveById = (id: string) => OBJECTIVES.find((o) => o.id === id)!;
export const channelById = (id: string) => CHANNELS.find((c) => c.id === id)!;
export const competitorById = (id: string) => COMPETITORS.find((c) => c.id === id)!;
