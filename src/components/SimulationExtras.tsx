import * as React from "react";
import { Smartphone } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { segmentById } from "@/data";
import { fmtNum, fmtPct, fmtUSD } from "@/lib/format";
import { BUNDLE_CREDIT, bundleImpact } from "@/lib/optimization";
import type { SimOutput } from "@/lib/simulation";
import { cn } from "@/lib/utils";

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "teal" | "red" }) {
  return (
    <div>
      <div className="label-caps !text-[11px]">{label}</div>
      <div className={cn("mt-0.5 text-[16px] font-semibold num", tone === "teal" && "text-teal-700", tone === "red" && "text-danger")}>{value}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Internet + Mobile bundle
// ---------------------------------------------------------------------------
export function MobileBundle({ out, budget, segmentId, mechanicId, className }: { out: SimOutput; budget: number; segmentId: string; mechanicId: string; className?: string }) {
  const built = mechanicId === "bundle-credit";
  const [on, setOn] = React.useState(false);
  const seg = segmentById(segmentId);
  const b = bundleImpact(out, budget, seg);
  const active = on || built;
  const better = b.roiWith >= b.roiWithout;
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        title={<span className="flex items-center gap-1.5"><Smartphone className="size-4 text-navy" />Add a Mobile line offer</span>}
        subtitle={`$${BUNDLE_CREDIT / 12}/month off a Spectrum Mobile line for 12 months for new Internet customers`}
      />
      <CardContent className="flex flex-1 flex-col gap-3">
        <label className={cn("flex w-fit items-center gap-2 text-[13px]", built ? "cursor-not-allowed opacity-70" : "cursor-pointer")}>
          <Checkbox checked={active} disabled={built} onCheckedChange={(v) => setOn(v === true)} />
          <span className="font-medium">{built ? "Already included in the Internet + Mobile bundle offer" : "Include the Mobile line offer in this campaign"}</span>
        </label>
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-line p-3">
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-ink-muted">Internet only</div>
            <Stat label="Also take Mobile" value={fmtPct(b.organic, 0)} />
            <Stat label="Return on promo spend" value={fmtPct(b.roiWithout, 0)} />
          </div>
          <div className={cn("space-y-2 rounded-md p-2 -m-2", active && "bg-teal-50/70")}>
            <div className="text-[12px] font-semibold text-teal-700">With Mobile offer</div>
            <Stat label="Also take Mobile" value={fmtPct(b.withBundle, 0)} tone="teal" />
            <Stat label="Return on promo spend" value={fmtPct(b.roiWith, 0)} tone={better ? "teal" : "red"} />
          </div>
        </div>
        <div className="mt-auto text-[12.5px] leading-snug text-ink-muted">
          About <b className="text-ink">{fmtNum(b.extraLines)}</b> extra Mobile lines worth {fmtUSD(b.extraProfit)} in profit over 2 years, for {fmtUSD(b.creditCost)} of Mobile credits.{" "}
          <b className={better ? "text-teal-700" : "text-danger"}>{better ? `Worth adding for ${seg.name.toLowerCase()}.` : `Not worth it for ${seg.name.toLowerCase()}: the credit costs more than the extra Mobile profit.`}</b>
        </div>
      </CardContent>
    </Card>
  );
}
