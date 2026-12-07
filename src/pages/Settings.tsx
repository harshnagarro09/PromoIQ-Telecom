import { PageShell } from "@/components/layout/PageShell";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KPI_DICTIONARY, MARGIN_PCT, ORDER_TO_INSTALL } from "@/lib/kpis";
import { DEFAULT_GUARDRAILS } from "@/lib/simulation";
import { getAdvisorProvider } from "@/ai/advisor";
import { fmtPct } from "@/lib/format";

export default function SettingsPage() {
  const provider = getAdvisorProvider();
  return (
    <PageShell title="Settings" subtitle="Model assumptions, guardrail defaults and the KPI dictionary" showFilters={false}>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader title="Data" />
          <CardContent className="space-y-2 text-[12px]">
            <p>Plans follow Spectrum's public offer (Internet 100 / 500 / 1 Gig / 2 Gig at $30 / $40 / $60 / $80 for 12 months, then $50 / $85 / $105 / $125). Volumes, volumes and financials are <b>fictional and illustrative</b>, generated with a seeded random generator so the demo looks the same on every run. These are not Charter figures.</p>
            <p className="text-ink-muted">Rivals shown: AT&amp;T Fiber, Verizon Fios, Google Fiber, T-Mobile Home Internet and Starlink, using public Dec 2026 entry prices and price-lock terms. Which markets each serves is a demo assumption.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Model assumptions" />
          <CardContent className="space-y-1.5 text-[12px]">
            <Row k="Contribution margin" v={fmtPct(MARGIN_PCT, 0)} />
            <Row k="Order-to-install rate" v={fmtPct(ORDER_TO_INSTALL, 0)} />
            <Row k="Value horizon" v="24 months" />
            <Row k="Lead-to-order target" v="30%" />
            <Row k="Demo date" v="Sep 15, 2026" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Guardrail defaults" />
          <CardContent className="space-y-1.5 text-[12px]">
            <Row k="Min ROI" v={fmtPct(DEFAULT_GUARDRAILS.minRoi, 0)} />
            <Row k="Max install capacity" v={fmtPct(DEFAULT_GUARDRAILS.maxUtil, 0)} />
            <Row k="Min ARPU at connect" v={`$${DEFAULT_GUARDRAILS.minArpu}`} />
            <Row k="Max payback" v={`${DEFAULT_GUARDRAILS.maxPayback} months`} />
            <Row k="AI Advisor" v={provider.name === "anthropic" ? "Claude Opus 5.5 (live)" : "Offline canned answers"} />
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader title="Data & model notes" subtitle="What each part of the platform is based on" />
        <CardContent className="space-y-1.5 text-[12px]">
          <Row k="Objective" v="Increase broadband connections through new customer acquisition" />
          <Row k="Plans, offers, competitors" v="src/data/reference.ts (illustrative)" />
          <Row k="Markets and ZIP clusters" v="src/data/markets.ts (illustrative)" />
          <Row k="Campaign history and in-flight state" v="src/data/campaigns.ts (seeded, illustrative)" />
          <Row k="Uplift and ROI model" v="src/lib/simulation.ts, learned from the campaign history above" />
          <Row k="KPI formulas" v="src/lib/kpis.ts" />
          <p className="pt-1 text-ink-muted">All figures are mock data, not Charter/Spectrum performance. Replace the data files with real extracts before using any number externally.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader title="KPI dictionary" subtitle="Every formula lives in src/lib/kpis.ts, so numbers agree on every screen" />
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="border-y border-line bg-page/60">
              <tr>
                <th className="th">Group</th>
                <th className="th">KPI</th>
                <th className="th">Definition</th>
                <th className="th">Formula</th>
                <th className="th">Data source</th>
                <th className="th">Unit</th>
                <th className="th">Better</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {KPI_DICTIONARY.map((k) => (
                <tr key={k.name}>
                  <td className="td text-ink-muted">{k.group}</td>
                  <td className="td font-semibold">{k.name}</td>
                  <td className="td">{k.definition}</td>
                  <td className="td font-mono text-[11.5px] text-ink-muted">{k.formula}</td>
                  <td className="td text-[11.5px] text-ink-muted">{k.source}</td>
                  <td className="td">{k.unit}</td>
                  <td className="td">
                    <Badge variant={k.better === "up" ? "teal" : k.better === "down" ? "amber" : "neutral"}>{k.better}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </PageShell>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-ink-muted">{k}</span>
      <span className="font-semibold num">{v}</span>
    </div>
  );
}
