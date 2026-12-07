import * as React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { KpiInfo, Legend } from "@/components/shared";
import { INSTALL_WINDOWS, WEEKDAYS, installHeatmap, marketById } from "@/data";
import { fmtPct } from "@/lib/format";
import { capacityBand } from "@/lib/kpis";

const BAND_STYLE: Record<string, { bg: string; fg: string }> = {
  Low: { bg: "#DCE3EA", fg: "#334155" },
  Moderate: { bg: "#8BDCC4", fg: "#0B3B30" },
  High: { bg: "#F59E0B", fg: "#3B2500" },
  "Near capacity": { bg: "#D64545", fg: "#FFFFFF" },
};

/** Share of technician install slots booked next week, by day × window. Market comes from context (no dropdown). */
export function InstallCapacity({ marketId, note, className }: { marketId: string; note?: string; className?: string }) {
  const grid = installHeatmap(marketId);
  const over = grid.flat().filter((u) => u > 0.9).length;
  return (
    <Card className={className}>
      <CardHeader
        title={
          <span className="flex items-center gap-1.5">
            Install capacity next week · {marketById(marketId).name} <KpiInfo name="Install capacity utilisation" />
          </span>
        }
        subtitle={`${over} of 42 install windows over 90% booked${note ? ` · ${note}` : ""}`}
      />
      <CardContent>
        <div className="grid grid-cols-[36px_repeat(6,1fr)] gap-1">
          <div />
          {INSTALL_WINDOWS.map((w) => (
            <div key={w} className="pb-0.5 text-center text-[10.5px] text-ink-muted">{w}</div>
          ))}
          {grid.map((row, d) => (
            <React.Fragment key={WEEKDAYS[d]}>
              <div className="flex items-center text-[11px] font-medium text-ink-muted">{WEEKDAYS[d]}</div>
              {row.map((u, k) => {
                const band = capacityBand(u);
                const st = BAND_STYLE[band];
                return (
                  <div
                    key={k}
                    title={`${WEEKDAYS[d]} ${INSTALL_WINDOWS[k]}: ${fmtPct(u, 0)} booked (${band})`}
                    className="flex h-7 items-center justify-center rounded text-[10.5px] font-semibold num"
                    style={{ background: st.bg, color: st.fg }}
                  >
                    {Math.round(u * 100)}%
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
        <div className="mt-2.5">
          <Legend
            items={[
              { label: "Low", color: BAND_STYLE.Low.bg, hint: "< 60%" },
              { label: "Moderate", color: BAND_STYLE.Moderate.bg, hint: "60–80%" },
              { label: "High", color: BAND_STYLE.High.bg, hint: "80–90%" },
              { label: "Near capacity", color: BAND_STYLE["Near capacity"].bg, hint: "> 90% backlog risk" },
            ]}
          />
        </div>
      </CardContent>
    </Card>
  );
}
