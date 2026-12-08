import type { Channel, Competitor, Objective, OfferMechanic, PaymentChannel, Plan, Segment, Region } from "./types";

/**
 * Reference data modelled on Spectrum's public residential Internet offer (spectrum.com, Nov 2026):
 * Internet 100 / 500 / 1 Gig / 2 Gig with Year-1 prices of $30 / $40 / $60 / $80, a free Unlimited
 * Mobile line for a year, Internet + Mobile bundles with a 2-year Price Guarantee, Advanced WiFi ($10/mo)
 * and Invincible WiFi (5G backup), no contracts and no data caps.
 * Standard (post-Year-1) rates are from Spectrum's broadband disclosure ($50 / $85 / $105 / $125). Competitor prices and
 * price-lock terms follow public rate cards (Nov-Dec 2026). Savings Guarantee, free Unlimited line and 2-3 year
 * bundle guarantees mirror Spectrum's current promotions.
 * Every volume and financial figure in the app is fictional.
 */

/** The demo's "today". Every relative date in the app is anchored here. */
export const APP_TODAY = "2026-09-15";
export const APP_LAST_SCAN = "2026-09-15T22:00";

export const REGIONS: Region[] = ["West", "Central", "Southeast", "Northeast"];

export const PLANS: Plan[] = [
  { id: "internet-100", name: "Internet 100", speed_mbps: 100, list_price: 50, year1_price: 30 },
  { id: "internet-500", name: "Internet 500", speed_mbps: 500, list_price: 85, year1_price: 40 },
  { id: "internet-gig", name: "Internet 1 Gig", speed_mbps: 1000, list_price: 105, year1_price: 60 },
  { id: "internet-2gig", name: "Internet 2 Gig", speed_mbps: 2000, list_price: 125, year1_price: 80 },
];

export const SEGMENTS: Segment[] = [
  { id: "switchers", name: "Competitor switchers", share_of_traffic: 0.24, price_sensitivity: "High", bundle_propensity: 0.28, response_multiplier: 1.15, top_tier_viewed: "internet-100", best_offer: "Internet 500 at the $40 Year-1 price + free Unlimited Mobile line", expected_lift_pp: 3.8 },
  { id: "speed", name: "Speed upgrade shoppers", share_of_traffic: 0.14, price_sensitivity: "Low", bundle_propensity: 0.22, response_multiplier: 0.95, top_tier_viewed: "internet-gig", best_offer: "Free upgrade to Internet 1 Gig with Advanced WiFi", expected_lift_pp: 2.1 },
  { id: "movers", name: "New movers", share_of_traffic: 0.17, price_sensitivity: "Med", bundle_propensity: 0.35, response_multiplier: 1.2, top_tier_viewed: "internet-500", best_offer: "Seasonal offer: Internet 500 $50/mo + free line at move-in", expected_lift_pp: 4.6 },
  { id: "mobile-first", name: "Internet + Mobile shoppers", share_of_traffic: 0.15, price_sensitivity: "Med", bundle_propensity: 0.62, response_multiplier: 1.0, top_tier_viewed: "internet-500", best_offer: "Internet + Mobile bundle with 2-year Price Guarantee", expected_lift_pp: 3.1 },
  { id: "families", name: "Multi-device households", share_of_traffic: 0.18, price_sensitivity: "Med", bundle_propensity: 0.48, response_multiplier: 1.05, top_tier_viewed: "internet-gig", best_offer: "Internet 1 Gig with Advanced WiFi included", expected_lift_pp: 2.7 },
  { id: "wfh", name: "Work-from-home households", share_of_traffic: 0.12, price_sensitivity: "Low", bundle_propensity: 0.3, response_multiplier: 0.9, top_tier_viewed: "internet-gig", best_offer: "Invincible WiFi (5G backup + battery) included", expected_lift_pp: 1.9 },
];

export const MECHANICS: OfferMechanic[] = [
  { id: "promo-rate", name: "Promo rate", short: "Promo rate", multiplier: 1.2, early_disconnect_rate: 0.08, cost_model: "Standalone $30 / $40 / $60 / $80 (100 Mbps / 500 Mbps / 1 Gig / 2 Gig) for 12 months, then $50 / $85 / $105 / $125", promo_months: 12 },
  { id: "free-mobile", name: "Free mobile line", short: "Free mobile line", multiplier: 1.1, early_disconnect_rate: 0.05, cost_model: "One Unlimited line at $0 with any internet plan (about $30–40/mo value), Auto Pay required, one per account, 12 months", promo_months: 12 },
  { id: "bundle-guarantee", name: "Bundle price guarantee", short: "Bundle guarantee", multiplier: 1.15, early_disconnect_rate: 0.04, cost_model: "Price lock when bundling: internet + 2 mobile lines or + TV for 2 years, internet + mobile + TV for 3 years", promo_months: 24 },
  { id: "free-internet", name: "Free Internet Forever", short: "Free Internet", multiplier: 0.85, early_disconnect_rate: 0.07, cost_model: "Internet 100 at $0 with 4 mobile lines and at least 2 numbers ported; lasts while the 4 lines stay active", promo_months: 12 },
  { id: "savings-guarantee", name: "Savings Guarantee", short: "Savings Guarantee", multiplier: 1.05, early_disconnect_rate: 0.04, cost_model: "Switch 2+ mobile lines from Verizon, AT&T or T-Mobile: $1,000 first-year savings or Spectrum covers the gap", promo_months: 12 },
  { id: "switcher-credit", name: "Switcher & buyout credits", short: "Switcher credits", multiplier: 1.35, early_disconnect_rate: 0.12, cost_model: "One-time: up to $2,500 device payoff ($500 per line) and up to $500 toward an early termination fee with internet + TV or voice", promo_months: 12 },
  { id: "free-equipment", name: "Free equipment", short: "Free equipment", multiplier: 0.8, early_disconnect_rate: 0.06, cost_model: "Free modem on all plans; Advanced WiFi ($10/mo) free on Gig and in bundles, for the life of the plan", promo_months: 12 },
  { id: "channel-offer", name: "Channel-specific offer", short: "Channel offer", multiplier: 0.9, early_disconnect_rate: 0.045, cost_model: "Online-only Gig at $50; Cox-area 500 Mbps for $50 + free line through 2026-12-31", promo_months: 12 },
  { id: "seasonal", name: "Seasonal offer", short: "Seasonal", multiplier: 1.25, early_disconnect_rate: 0.07, cost_model: "Black Friday / Cyber Monday (500 Mbps $50, Gig $60, free line) and Cox-area market launches, running for weeks", promo_months: 12 },
];

export const OBJECTIVES: Objective[] = [
  { id: "max-connects", name: "Increase connections", multiplier: 1.0 },
  { id: "new-customers", name: "New customer acquisition", multiplier: 1.0 },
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
 * Rival providers Spectrum meets locally. Entry prices and price-lock years follow public rate cards
 * (Dec 2026); which markets each serves is a demo assumption.
 */
export const COMPETITORS: Competitor[] = [
  { id: "fiberco", name: "AT&T Fiber", type: "fiber", profile: "National telco fiber, price lock", markets: ["la", "dfw", "austin", "charlotte", "columbus", "milwaukee", "stlouis", "sandiego", "okc", "tampa"], intro_price: 50, top_speed: "5 Gig", price_lock_years: null },
  { id: "velo", name: "Verizon Fios", type: "fiber", profile: "Telco fiber, 3-5 year guarantee", markets: ["nyc", "tampa", "la", "phoenix", "lasvegas", "omaha"], intro_price: 40, top_speed: "5 Gig", price_lock_years: 5 },
  { id: "summit", name: "Google Fiber", type: "fiber", profile: "Fiber, flat pricing, no promos", markets: ["austin", "charlotte", "omaha"], intro_price: 70, top_speed: "8 Gig", price_lock_years: 0 },
  { id: "airlink", name: "T-Mobile Home Internet", type: "5g-home", profile: "Wireless carrier 5G home Internet", markets: ["la", "dfw", "nyc", "tampa", "austin", "phoenix", "lasvegas", "sandiego", "columbus", "charlotte", "stlouis"], intro_price: 50, top_speed: "498 Mbps", price_lock_years: 5 },
  { id: "orbitnet", name: "Starlink", type: "satellite", profile: "Low-earth-orbit satellite", markets: ["okc", "omaha", "stlouis", "milwaukee", "phoenix"], intro_price: 55, top_speed: "200 Mbps", price_lock_years: 0 },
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
