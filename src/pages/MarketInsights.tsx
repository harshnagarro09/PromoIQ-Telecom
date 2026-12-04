import { useSearchParams } from "react-router-dom";
import { Map as MapIcon, MousePointerClick } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { cn } from "@/lib/utils";
import { MarketOpportunityView } from "./MarketOpportunity";
import { CustomerJourneyView } from "./DigitalJourney";

type View = "markets" | "journey";

const VIEWS: { id: View; label: string; icon: typeof MapIcon }[] = [
  { id: "markets", label: "Where to grow", icon: MapIcon },
  { id: "journey", label: "How customers buy online", icon: MousePointerClick },
];

/**
 * One tab for market opportunity (where to target) and the online customer journey (whom to target and
 * what to offer). The two views share the market filter; segment only applies to the online journey.
 */
export default function MarketInsights() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "journey" ? "journey" : "markets";

  return (
    <PageShell
      title="Market & Customer Insights"
      subtitle="Find where to grow and understand how customers buy, before planning the next promotion"
      filterScope={view === "journey" ? ["markets", "segments"] : ["markets"]}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Insight view" className="inline-flex w-full rounded-lg border border-line bg-white p-1 sm:w-auto">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              role="tab"
              aria-selected={view === v.id}
              onClick={() => setParams({ view: v.id }, { replace: true })}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-[13.5px] font-semibold transition-colors sm:flex-none",
                view === v.id ? "bg-navy text-white" : "text-ink-muted hover:text-ink",
              )}
            >
              <v.icon className="size-4" />
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {view === "markets" ? <MarketOpportunityView /> : <CustomerJourneyView />}
    </PageShell>
  );
}
