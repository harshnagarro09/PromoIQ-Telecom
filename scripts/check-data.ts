/* Prints the headline KPIs so the calibration can be verified: npm run check:data */
import { COMPLETED, INFLIGHT, UPCOMING, MARKETS, ZIP_CLUSTERS, FUNNEL, marketById, SEED_ALERTS, mechanicById } from "../src/data";
import { summarizeCampaigns, summarizeFunnel, marketTotals, inflightHealth } from "../src/lib/kpis";
import { attributeChannels } from "../src/lib/attribution";
import { simulate, findAlternative, DEFAULT_GUARDRAILS, checkGuardrails, type SimInput } from "../src/lib/simulation";

const pct = (x: number) => (x * 100).toFixed(1) + "%";
const toInput = (c: (typeof UPCOMING)[number]): SimInput => ({ market: marketById(c.market_id), mechanic_id: c.mechanic_id, plan_id: c.plan_id, segment_id: c.segment_id, objective: c.objective, discount_depth: c.discount_depth, promo_months: Math.min(24, c.promo_months), weeks: c.weeks, budget: c.budget, new_to_spectrum_only: true });

for (const fy of [2024, 2025, 2026]) {
  const cs = COMPLETED.filter((c) => c.fy === fy);
  const s = summarizeCampaigns(cs);
  console.log(`FY${fy}: n=${s.count} invest=${s.investment.toFixed(0)} avgRoi=${pct(s.avgRoi)} portfolioRoi=${pct(s.aggregateRoi)} conv=${pct(s.conversion)} value=${s.value24m.toFixed(1)} net=${s.net} cpic=${s.cpic.toFixed(2)} attach=${pct(s.attach)} incr=${pct(s.incrementality)}`);
  const ch = attributeChannels(cs);
  const sum = (k: "spend" | "net" | "orders" | "leads") => ch.reduce((a, r) => a + r[k], 0);
  console.log(`   channel attribution: spend=${sum("spend").toFixed(0)} net=${sum("net").toFixed(0)} conv=${pct(sum("orders") / sum("leads"))}`);
}
const mt = marketTotals(MARKETS);
console.log(`Markets: passings=${mt.passings} pen=${pct(mt.penetration)} fiber=${pct(mt.fiberOverlap)} movers=${mt.newMovers} clusters=${ZIP_CLUSTERS.length}`);
const f = summarizeFunnel(FUNNEL);
console.log(`Funnel: visits=${f.visits.toFixed(0)} checks=${f.address_checks.toFixed(0)} aband=${pct(f.abandonment)} recov=${pct(f.recovery)}`);
const hs = INFLIGHT.map((c) => ({ c, h: inflightHealth(c) }));
for (const { c, h } of hs) console.log(`   IF ${c.name.padEnd(46)} health=${h.score} ${h.status} ovp=${pct(h.ovp)} predROI=${pct(c.predicted.roi)}`);
console.log(`Inflight avg health=${(hs.reduce((a, x) => a + x.h.score, 0) / hs.length).toFixed(1)} atRisk=${hs.filter((x) => x.h.status === "Critical").length} budgetAtRisk=${hs.filter((x) => x.h.status === "Critical").reduce((a, x) => a + x.h.remainingBudget, 0).toFixed(0)}`);
for (const c of UPCOMING) {
  const o = simulate(toInput(c));
  console.log(`   UP ${c.status.padEnd(15)} ${c.name.padEnd(44)} roi=${pct(o.roi)} net=${o.net.toFixed(0)} util=${pct(o.utilAfter)} arpu=${o.arpu.toFixed(0)} payback=${o.payback.toFixed(1)} breaches=${checkGuardrails(o, DEFAULT_GUARDRAILS).map((b) => b.key).join(",")}`);
}
console.log(`Upcoming budget=${UPCOMING.reduce((a, c) => a + c.budget, 0)} NA=${UPCOMING.filter((c) => c.status === "needs-attention").reduce((a, c) => a + c.budget, 0)}`);
for (const a of SEED_ALERTS) {
  const co = a.counter_offer!;
  const o = simulate({ market: marketById(a.market_id), ...co, promo_months: Math.min(24, mechanicById(co.mechanic_id).promo_months), new_to_spectrum_only: true });
  console.log(`   ALERT ${a.id} ${a.market_id.padEnd(9)} roi=${pct(o.roi)} util=${pct(o.utilAfter)} arpu=${o.arpu.toFixed(0)} breaches=${checkGuardrails(o, DEFAULT_GUARDRAILS).map((b) => b.key).join(",")}`);
}
const hero = UPCOMING.find((c) => c.id === "up-dfw-lock")!;
for (const d of [0.35, 0.4, 0.45, 0.5, 0.53, 0.55, 0.6]) {
  const o = simulate({ ...toInput(hero), discount_depth: d });
  console.log(`   DFW depth ${d}: roi=${pct(o.roi)} util=${pct(o.utilAfter)} arpu=${o.arpu.toFixed(1)} payback=${o.payback.toFixed(1)}`);
}
const alt = findAlternative({ ...toInput(hero), discount_depth: 0.58 }, DEFAULT_GUARDRAILS);
console.log("Alternative from 58%:", alt && { d: alt.discount_depth, b: alt.budget, util: pct(alt.output.utilAfter), roi: pct(alt.output.roi) });
