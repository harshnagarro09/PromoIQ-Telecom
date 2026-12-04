/* Server-renders every page (AI Advisor needs Vite env, so it is checked by the build only) to catch runtime errors: npx tsx --tsconfig tsconfig.app.json scripts/smoke-render.tsx */
import * as React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "../src/state/AppContext";
import PostEvent from "../src/pages/PostEventAnalytics";
import Insights from "../src/pages/MarketInsights";
import Planning from "../src/pages/Planning";
import Simulation from "../src/pages/Simulation";
import InFlight from "../src/pages/InFlight";
import SmartAlerts from "../src/pages/SmartAlerts";

const pages: [string, React.ComponentType, string, string[]][] = [
  ["Post-Event", PostEvent, "/analytics", ["New customers won", "From leads to lasting customers", "Leads that ordered, by market", "Customer quality by offer", "Where the return comes from", "Performance breakdown"]],
  ["Insights · markets", Insights, "/insights?view=markets", ["Where to grow", "Market map"]],
  ["Insights · journey", Insights, "/insights?view=journey", ["How customers buy online", "Shopping funnel"]],
  ["Planning", Planning, "/planning", ["AI recommended campaigns", "Path to 30%", "Sales channel budget"]],
  ["Simulation", Simulation, "/simulation", ["Simulation controls", "Scenario comparison", "Add a Mobile line offer"]],
  ["In-Flight", InFlight, "/in-flight", ["Lead priority"]],
  ["Smart Alerts", SmartAlerts, "/smart-alerts", ["Movers &amp; new homes", "Moving-season spike"]],
];
let bad = 0;
for (const [name, C, url, must] of pages) {
  try {
    const html = renderToString(<MemoryRouter initialEntries={[url]}><AppProvider><C /></AppProvider></MemoryRouter>);
    const missing = must.filter((t) => !html.includes(t));
    if (html.includes("Demo data")) missing.push("(demo badge present)");
    bad += missing.length;
    console.log(`${name}: rendered ${html.length} chars`, missing.length ? `MISSING ${missing.join(", ")}` : "ok");
  } catch (e) {
    bad++;
    console.log(name, "THREW", e);
  }
}
process.exit(bad ? 1 : 0);
