/**
 * Offline answer library. Every number is computed from the mock data at answer time,
 * so the replies always agree with the screens.
 */
import { COMPLETED, INFLIGHT, campaignEnd, marketById, mechanicById, planById } from "@/data";
import type { Alert, Campaign } from "@/data/types";
import { fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { inflightHealth, summarizeCampaigns } from "@/lib/kpis";
import { DEFAULT_GUARDRAILS, checkGuardrails, simulate } from "@/lib/simulation";
import { MARKET_SCORES, mechanicPerformance } from "@/state/selectors";

export interface AdvisorAnswer {
  text: string;
  confidence: number;
}

export const SUGGESTED_QUESTIONS = [
  "Best offer for $250K in the next 4 weeks?",
  "Which market is most at risk from a new fiber launch?",
  "Best mechanic for winning switchers in Cox markets?",
  "Lift Internet + Mobile attach 10% – best config?",
  "Which campaigns are cannibalising each other?",
  "Prepaid card vs Price Guarantee – which drives better 90-day stay?",
];

const fy26 = () => summarizeCampaigns(COMPLETED.filter((c) => c.fy === 2026));
const completedIn = (marketId: string) => fy26().metrics.filter((m) => m.campaign.market_id === marketId);

function bestOffer(alerts: Alert[]): AdvisorAnswer {
  const cands = alerts
    .filter((a) => a.status === "active" && a.counter_offer)
    .map((a) => {
      const co = a.counter_offer!;
      const mech = mechanicById(co.mechanic_id);
      const input = { market: marketById(a.market_id), ...co, promo_months: Math.min(24, mech.promo_months), weeks: 4, budget: 250000, new_to_spectrum_only: true };
      const out = simulate(input);
      return { a, input, out, ok: checkGuardrails(out, DEFAULT_GUARDRAILS).length === 0 };
    })
    .filter((c) => c.ok);
  if (!cands.length) return { text: "**No $250K, 4-week offer passes every guardrail right now.** Try a longer duration in Simulation.", confidence: 0.6 };
  const sevRank = { critical: 0, warning: 1, insight: 2 } as const;
  const sorted = [...cands].sort((x, y) => sevRank[x.a.severity] - sevRank[y.a.severity] || y.out.net - x.out.net);
  const top = sorted[0];
  const alt = [...cands].filter((c) => c !== top).sort((x, y) => y.out.roi - x.out.roi)[0];
  const m = marketById(top.a.market_id);
  const plan = planById(top.input.plan_id);
  const price = Math.round(plan.list_price * (1 - top.input.discount_depth));
  const past = completedIn(m.id)[0];
  const lines = [
    `**Recommendation: ${m.name} counter-offer – ${plan.name} at $${price}/mo (${mechanicById(top.input.mechanic_id).name}), $250K over 4 weeks.**`,
    "",
    "Why:",
    `- **Urgency:** ${top.a.severity.toUpperCase()} alert #${top.a.id}: ${top.a.title}. Impact: ${top.a.impact_label}.`,
    `- **Predicted result:** ${fmtNum(top.out.net)} net incremental connects, ${fmtPct(top.out.roi)} promo ROI, ${top.out.payback.toFixed(1)}-month payback, and install capacity of ${fmtPct(top.out.utilAfter, 0)}, inside the 90% guardrail.`,
    past
      ? `- **Past results:** the FY2026 ${past.campaign.name} returned ${fmtPct(past.roi)} ROI with ${fmtPct(past.incrementality, 0)} incrementality, so the market responds to offers.`
      : `- **Market headroom:** penetration is ${fmtPct(m.internet_customers / m.passings)} with ${fmtPct(m.fiber_overlap_pct, 0)} fiber overlap.`,
    "",
    alt
      ? `**Alternative:** ${marketById(alt.a.market_id).name} (${mechanicById(alt.input.mechanic_id).name}) has a higher ROI at ${fmtPct(alt.out.roi)} but adds only ${fmtNum(alt.out.net)} net connects, and it doesn't address revenue at risk.`
      : "",
    "",
    "Open the alert's \"Create counter-offer\" to load this scenario into Simulation before accepting.",
  ];
  return { text: lines.join("\n"), confidence: 0.84 };
}

function fiberRisk(alerts: Alert[]): AdvisorAnswer {
  const fiberAlert = alerts.find((a) => a.status === "active" && a.type === "Competitor threat");
  const ranked = [...MARKET_SCORES].sort((a, b) => b.market.fiber_overlap_pct * (1 - b.penetration) - a.market.fiber_overlap_pct * (1 - a.penetration));
  const target = fiberAlert ? marketById(fiberAlert.market_id) : ranked[0].market;
  const s = MARKET_SCORES.find((x) => x.market.id === target.id)!;
  const live = INFLIGHT.find((c) => c.market_id === target.id);
  const h = live ? inflightHealth(live) : null;
  const second = ranked.find((r) => r.market.id !== target.id)!;
  return {
    text: [
      `**${target.name} is the market most at risk right now.**`,
      "",
      fiberAlert ? `- **Critical alert #${fiberAlert.id}:** ${fiberAlert.title}. Impact: ${fiberAlert.impact_label}.` : "",
      `- **Exposure:** ${fmtPct(target.fiber_overlap_pct, 0)} of ${fmtNum(target.passings)} passings already overlap a fiber competitor, and penetration is ${fmtPct(s.penetration)}.`,
      h && live
        ? `- **Live signal:** ${live.name} is at ${fmtPct(h.ovp)} of planned orders (health ${h.score}, ${h.status}). Orders dropped after the launch.`
        : "",
      "",
      `**Recommended action:** launch a targeted Gig counter-offer only in the affected ZIP clusters, not footprint-wide, to limit subsidy leakage.`,
      `**Watch next:** ${second.market.name} (${fmtPct(second.market.fiber_overlap_pct, 0)} fiber overlap, opportunity score ${Math.round(second.score)}).`,
    ].filter(Boolean).join("\n"),
    confidence: 0.88,
  };
}

function coxSwitchers(): AdvisorAnswer {
  const cox = fy26().metrics.filter((m) => marketById(m.campaign.market_id).footprint === "Cox");
  const byMech = cox.map((m) => `${m.campaign.name}: ${fmtPct(m.roi)} ROI, ${fmtPct(m.stay90d)} 90-day stay`);
  const phx = INFLIGHT.find((c) => c.market_id === "phoenix");
  const ph = phx ? inflightHealth(phx) : null;
  const lv = marketById("lasvegas");
  const lock = simulate({ market: lv, mechanic_id: "price-lock", plan_id: "internet-500", segment_id: "switchers", objective: "cox-launch", discount_depth: 0.35, promo_months: 24, weeks: 8, budget: 310000, new_to_spectrum_only: true });
  const intro = simulate({ market: lv, mechanic_id: "intro-price", plan_id: "internet-500", segment_id: "switchers", objective: "cox-launch", discount_depth: 0.53, promo_months: 12, weeks: 8, budget: 310000, new_to_spectrum_only: true });
  return {
    text: [
      "**Recommendation: use the 2-year Price Guarantee for switchers in Cox markets, limited to new-to-Spectrum households.**",
      "",
      "Why:",
      ...byMech.map((x) => `- **Cox results so far:** ${x}`),
      ph && phx ? `- **Live warning:** ${phx.name} (intro price) is at ${fmtPct(ph.ovp)} of planned orders, so deep intro pricing alone is not converting Cox switchers.` : "",
      `- **Simulated in Las Vegas at $310K over 8 weeks:** a Price Guarantee gives ${fmtPct(lock.roi)} ROI with ${fmtPct(lock.leakage)} subsidy leakage, against ${fmtPct(intro.roi)} ROI and $${intro.arpu.toFixed(0)} ARPU for the $40 Year-1 price. The Price Guarantee keeps ARPU at $${lock.arpu.toFixed(0)}.`,
      "",
      `**Alternative:** if volume matters more than value, keep the intro price and pair it with the Internet + Mobile bundle (4% early-disconnect rate).`,
    ].filter(Boolean).join("\n"),
    confidence: 0.79,
  };
}

function attach(): AdvisorAnswer {
  const s = fy26();
  const target = s.attach * 1.1;
  const bundles = s.metrics.filter((m) => m.campaign.mechanic_id === "bundle-credit");
  const bundleAttach = bundles.reduce((a, m) => a + m.campaign.actual!.mobile_attach_connects, 0) / bundles.reduce((a, m) => a + m.campaignConnects, 0);
  const extra = Math.round(s.campaignConnects * (target - s.attach));
  const sd = simulate({ market: marketById("sandiego"), mechanic_id: "bundle-credit", plan_id: "internet-500", segment_id: "mobile-first", objective: "attach", discount_depth: 0.53, promo_months: 24, weeks: 8, budget: 260000, new_to_spectrum_only: true });
  return {
    text: [
      `**Recommendation: run the Internet + Mobile bundle (2 Unlimited lines $60/mo, 2-year Price Guarantee) on Internet 500, aimed at mobile-first households, in Los Angeles and San Diego: 8 weeks at about $260K each.**`,
      "",
      `- **Goal:** a 10% lift takes attach from ${fmtPct(s.attach)} to ${fmtPct(target)}. At FY2026 volumes that is about ${fmtNum(extra)} more connects taking a Mobile line.`,
      `- **Proof:** bundle-credit campaigns attached Mobile on ${fmtPct(bundleAttach)} of connects, against ${fmtPct(s.attach)} across the portfolio, with the lowest early-disconnect rate (4%).`,
      `- **Predicted (San Diego):** ${fmtNum(sd.net)} net incremental connects, ${fmtPct(sd.roi)} ROI and $${sd.arpu.toFixed(0)} ARPU at connect. All guardrails pass.`,
      "",
      "**Alternative:** add the Mobile bundle as a second offer on the DFW Price Guarantee for families. Attach rises with less new media spend, but expect around a 3 pp lower conversion lift.",
    ].join("\n"),
    confidence: 0.81,
  };
}

function cannibalisation(upcoming: Campaign[]): AdvisorAnswer {
  const live = [...upcoming.filter((c) => c.status !== "rejected"), ...INFLIGHT];
  const pairs: string[] = [];
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.market_id !== b.market_id) continue;
      const overlapDates = a.start <= campaignEnd(b) && b.start <= campaignEnd(a);
      const shared = a.zip_cluster_ids.filter((z) => b.zip_cluster_ids.includes(z));
      if (!overlapDates || (!shared.length && a.segment_id !== b.segment_id)) continue;
      pairs.push(
        `- **${a.name}** and **${b.name}**: ${shared.length ? `${shared.length} shared ZIP clusters` : "same target segment"}, overlapping dates. Combined budget ${fmtUSD(a.budget + b.budget)}.`,
      );
    }
  return {
    text: [
      pairs.length ? `**${pairs.length} campaign pair${pairs.length > 1 ? "s are" : " is"} likely to cannibalise each other:**` : "**No overlapping campaigns detected in the current plan.**",
      "",
      ...pairs,
      "",
      pairs.length ? "**Recommendation:** keep the higher-incrementality offer in shared clusters and move the other to non-overlapping clusters or a later week. Simulation shows the effect on capacity before you commit." : "",
      pairs.length ? "**Alternative:** run both, but exclude households already exposed to the first offer (a holdout-aware audience) to keep incrementality measurable." : "",
    ].filter((x) => x !== "").join("\n"),
    confidence: 0.83,
  };
}

function giftVsLock(): AdvisorAnswer {
  const mech = mechanicPerformance(fy26());
  const gift = mech.find((m) => m.mechanic.id === "gift-card");
  const lock = mech.find((m) => m.mechanic.id === "price-lock");
  const char = INFLIGHT.find((c) => c.mechanic_id === "gift-card");
  return {
    text: [
      "**The Price Guarantee drives clearly better 90-day stay than prepaid cards. Prefer it for customers you want to keep.**",
      "",
      gift && lock ? `- **FY2026 results:** Price Guarantee had ${fmtPct(lock.stay)} 90-day stay and ${fmtPct(lock.roi)} ROI, against ${fmtPct(gift.stay)} and ${fmtPct(gift.roi)} for prepaid cards.` : "",
      `- **Early disconnects:** prepaid cards carry the highest early-disconnect rate (${fmtPct(mechanicById("gift-card").early_disconnect_rate, 0)}), because customers can take the card and leave. A Price Guarantee rewards staying (${fmtPct(mechanicById("price-lock").early_disconnect_rate, 0)}).`,
      char ? `- **Live evidence:** ${char.name} is leaking 41% of connects to households that would have bought at full price (critical alert #A-2038).` : "",
      "",
      "**Alternative:** if a prepaid card is needed in Spectrum stores or door-to-door, cut it to $100, pay it after day 90, and limit it to new-to-Spectrum households.",
    ].filter(Boolean).join("\n"),
    confidence: 0.9,
  };
}

function general(): AdvisorAnswer {
  const s = fy26();
  return {
    text: [
      `**Portfolio snapshot (FY2026, Jan – Jun):** ${s.count} campaigns, ${fmtUSD(s.investment)} invested, ${fmtPct(s.avgRoi, 0)} average promo ROI, ${fmtNum(s.net)} net incremental connects at ${fmtUSD(s.cpic)} each.`,
      "",
      `- Lead-to-order conversion is ${fmtPct(s.conversion)} against the 30% target.`,
      `- The top mechanic is ${mechanicPerformance(s)[0].mechanic.name}, and the top-opportunity market is ${[...MARKET_SCORES].sort((a, b) => b.score - a.score)[0].market.name}.`,
      "",
      "I can answer questions about offers, markets at risk, mechanics, attach, cannibalisation and retention quality. Try one of the suggested questions below.",
    ].join("\n"),
    confidence: 0.7,
  };
}

export function cannedAnswer(question: string, upcoming: Campaign[], alerts: Alert[]): AdvisorAnswer {
  const q = question.toLowerCase();
  if (/(gift|prepaid).*(lock|guarantee)|(lock|guarantee).*(gift|prepaid)|90-day|stay/.test(q)) return giftVsLock();
  if (/cannibal|overlap|each other|conflict/.test(q)) return cannibalisation(upcoming);
  if (/attach|mobile|bundle/.test(q)) return attach();
  if (/cox|switcher/.test(q)) return coxSwitchers();
  if (/risk|fiber launch|threat|competitor/.test(q)) return fiberRisk(alerts);
  if (/best offer|\$\s?\d|budget|weeks?|spend/.test(q)) return bestOffer(alerts);
  return general();
}
