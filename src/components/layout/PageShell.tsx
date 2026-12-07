import * as React from "react";
import { Segmented } from "@/components/ui/select";
import { ALL_FILTERS, type FilterKey } from "@/lib/filters";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/AppContext";
import { FilterBar } from "./FilterBar";

export function PageShell({
  title,
  subtitle,
  showFy,
  filterScope = ALL_FILTERS,
  showFilters = true,
  children,
  contentClassName,
}: {
  title: string;
  subtitle: string;
  showFy?: boolean;
  /** Global filters that apply to this page; the others are shown disabled (selection is kept). */
  filterScope?: FilterKey[];
  showFilters?: boolean;
  children: React.ReactNode;
  contentClassName?: string;
}) {
  const { fy, setFy } = useApp();
  React.useEffect(() => {
    document.title = `${title} · PromoIQ – Telecom`;
  }, [title]);
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-3">
          <div className="min-w-0">
            <h1 className="text-[17px] font-semibold leading-tight text-ink">{title}</h1>
            <p className="mt-0.5 truncate text-[12px] text-ink-muted">{subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {showFy && (
              <Segmented
                value={String(fy) as "2025" | "2026"}
                onChange={(v) => setFy(Number(v) as 2025 | 2026)}
                options={[
                  { value: "2025", label: "FY2025" },
                  { value: "2026", label: "FY2026" },
                ]}
              />
            )}
          </div>
        </div>
        {showFilters && <FilterBar scope={filterScope} />}
      </header>
      <main className={cn("flex-1 space-y-4 px-6 py-4", contentClassName)}>
        {children}
      </main>
    </div>
  );
}
