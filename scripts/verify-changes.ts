/* Verifies the post-event / journey calculations stay consistent: npx tsx --tsconfig tsconfig.app.json scripts/verify-changes.ts */
import { COMPLETED, FUNNEL, SOURCES, applyScale, sourceScale } from "../src/data";
import { EMPTY_FILTERS } from "../src/lib/filters";
import { analyticsFor, analyticsOmitting, breakdown } from "../src/state/selectors";
import { summarizeFunnel } from "../src/lib/kpis";
import { promoRoi } from "../src/lib/kpis";

let fails = 0;
const ok = (name: string, cond: boolean, detail = "") => { if (!cond) fails++; console.log(`${cond ? "PASS" : "FAIL"}  ${name} ${detail}`); };
const close = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const fy = 2026;

// 1. Every breakdown level reconciles to the KPI totals (no filters)
const all = analyticsFor(fy, EMPTY_FILTERS);
for (const level of ["market", "mechanic", "segment", "campaign", "channel", "payment"] as const) {
  const rows = breakdown(level, all, { campaigns: all.prevCampaigns, summary: all.prev });
  const inv = rows.reduce((a, r) => a + r.investment, 0), net = rows.reduce((a, r) => a + r.net, 0), rev = rows.reduce((a, r) => a + r.revenue, 0);
  ok(`level=${level}: spend sums to KPI`, close(inv, all.summary.investment), `${inv.toFixed(0)} vs ${all.summary.investment.toFixed(0)}`);
  ok(`level=${level}: net adds sum to KPI`, close(net, all.summary.net, 1e-4), `${net.toFixed(1)} vs ${all.summary.net.toFixed(1)}`);
  ok(`level=${level}: aggregate ROI equals KPI ROI`, close(promoRoi(net, rev / net, inv), all.summary.aggregateRoi, 1e-4));
}

// 2. Filter sync: selecting one market -> that market's row equals the filtered KPI, others still listed
const f1 = { ...EMPTY_FILTERS, markets: ["tampa"] };
const sel = analyticsFor(fy, f1);
const ctx = analyticsOmitting(fy, f1, "markets");
const mrows = breakdown("market", ctx, { campaigns: ctx.prevCampaigns, summary: ctx.prev });
const tampa = mrows.find((r) => r.key === "tampa")!;
ok("market filter: peers still listed", mrows.length > 1, `${mrows.length} markets`);
ok("market filter: selected row net = KPI net", close(tampa.net, sel.summary.net, 1e-4));
ok("market filter: selected row ROI = KPI ROI", close(tampa.roi, sel.summary.aggregateRoi, 1e-4));

// 3. Combined filters: mechanic + campaign + period + payment
const camp = COMPLETED.find((c) => c.fy === fy && c.mechanic_id === "new-mover")!;
const f2 = { ...EMPTY_FILTERS, campaigns: [camp.id], mechanics: [camp.mechanic_id], periods: ["q1", "q2"], payments: ["autopay", "app"] };
const a2 = analyticsFor(fy, f2);
const c2 = analyticsOmitting(fy, f2, "campaigns");
const r2 = breakdown("campaign", c2, { campaigns: c2.prevCampaigns, summary: c2.prev }, f2.payments).find((r) => r.key === camp.id)!;
ok("campaign filter: only that campaign counted", a2.summary.count === 1);
ok("campaign+offer+payment: row net = KPI net", close(r2.net, a2.summary.net, 1e-4), `${r2.net.toFixed(1)} vs ${a2.summary.net.toFixed(1)}`);
ok("campaign+offer+payment: row ROI = KPI ROI", close(r2.roi, a2.summary.aggregateRoi, 1e-4));

// 3b. Payment channel selection: selected channel rows add up to the filtered KPI
const f3 = { ...EMPTY_FILTERS, payments: ["autopay", "app"], markets: ["dfw", "la"] };
const a3 = analyticsFor(fy, f3), c3 = analyticsOmitting(fy, f3, "payments");
const p3 = breakdown("payment", c3, { campaigns: c3.prevCampaigns, summary: c3.prev }, [], f3.payments).filter((r) => f3.payments.includes(r.key));
const n3 = p3.reduce((a, r) => a + r.net, 0), i3 = p3.reduce((a, r) => a + r.investment, 0), v3 = p3.reduce((a, r) => a + r.revenue, 0);
ok("payment filter: selected rows net = KPI net", close(n3, a3.summary.net, 1e-4), `${n3.toFixed(1)} vs ${a3.summary.net.toFixed(1)}`);
ok("payment filter: selected rows spend = KPI spend", close(i3, a3.summary.investment, 1e-6));
ok("payment filter: selected rows ROI = KPI ROI", close(promoRoi(n3, v3 / n3, i3), a3.summary.aggregateRoi, 1e-4));

// 4. Launch-period filter splits the year with no loss
const q1 = analyticsFor(fy, { ...EMPTY_FILTERS, periods: ["q1"] }).summary, q2 = analyticsFor(fy, { ...EMPTY_FILTERS, periods: ["q2"] }).summary;
ok("Q1 + Q2 spend = full year", close(q1.investment + q2.investment, all.summary.investment));
ok("Q1 + Q2 net adds = full year", close(q1.net + q2.net, all.summary.net, 1e-4));

// 5. KPI sanity
const s = all.summary;
ok("CPA = spend / net adds", close(s.cpic, s.investment / s.net));
ok("24m value = revenue / net adds", close(s.value24m, s.revenue24m / s.net));
ok("leakage $ <= spend", s.metrics.reduce((a, m) => a + m.investment * m.leakage, 0) <= s.investment);

// 6. Funnel: all sources == original, partitions add up
const tot = (rows: typeof FUNNEL) => summarizeFunnel(rows);
const base = tot(FUNNEL), allSrc = tot(applyScale(FUNNEL, sourceScale([])));
ok("all sources = footprint totals", close(base.orders, allSrc.orders) && close(base.visits, allSrc.visits));
const parts = SOURCES.map((x) => tot(applyScale(FUNNEL, sourceScale([x.id]))));
for (const k of ["visits", "address_checks", "carts", "orders", "installs"] as const)
  ok(`sources partition ${k}`, close(parts.reduce((a, p) => a + p[k], 0), base[k], 1e-9));
ok("calibration: abandonment ~62%", Math.abs(base.abandonment - 0.62) < 0.01, base.abandonment.toFixed(3));
const bySrc = parts.map((p) => p.orders / p.visits);
ok("sources differ in conversion", Math.max(...bySrc) / Math.min(...bySrc) > 1.3, bySrc.map((x) => (x * 100).toFixed(2) + "%").join(" "));
console.log(fails ? `\n${fails} FAILED` : "\nAll checks passed");
process.exit(fails ? 1 : 0);
