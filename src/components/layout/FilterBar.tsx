import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { COMPLETED, MARKETS, MECHANICS, PAYMENT_CHANNELS, REGIONS, SEGMENTS } from "@/data";
import { activeFilterCount, type FilterKey } from "@/lib/filters";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

interface Option {
  value: string;
  label: string;
  hint?: string;
}

function Trigger({ text, active, disabled, label }: { text: string; active: boolean; disabled?: boolean; label: string }) {
  return (
    <PopoverTrigger asChild disabled={disabled}>
      <button
        title={disabled ? `${label} doesn't apply to this page. Your selection is kept for other pages.` : undefined}
        aria-label={`Filter by ${label}`}
        className={cn(
          "flex h-8 w-[172px] items-center justify-between gap-2 rounded-md border bg-white px-2.5 text-[13px] transition-colors",
          active ? "border-navy/40 font-medium text-navy" : "border-line text-ink hover:border-slate-300",
          disabled && "cursor-not-allowed border-dashed opacity-45 hover:border-line",
        )}
      >
        <span className="truncate">{text}</span>
        <ChevronDown className="size-3.5 shrink-0 text-ink-muted" />
      </button>
    </PopoverTrigger>
  );
}

function Footer({ onAll, onClear }: { onAll: () => void; onClear: () => void }) {
  return (
    <div className="mt-1 flex justify-between border-t border-line px-1 pt-1.5">
      <button className="text-[12.5px] text-ink-muted hover:text-ink" onClick={onAll}>Select all</button>
      <button className="text-[12.5px] font-medium text-info hover:underline" onClick={onClear}>Clear</button>
    </div>
  );
}

function ListFilter({ label, plural, options, value, onChange, disabled }: { label: string; plural: string; options: Option[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const text = value.length === 0 ? `All ${plural}` : value.length === 1 ? options.find((o) => o.value === value[0])?.label ?? value[0] : `${value.length} ${plural}`;
  return (
    <Popover>
      <Trigger text={text} active={value.length > 0} disabled={disabled} label={label} />
      <PopoverContent className="w-64">
        <div className="max-h-72 overflow-y-auto">
          {options.map((o) => {
            const checked = value.includes(o.value);
            return (
              <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px] hover:bg-page">
                <Checkbox checked={checked} onCheckedChange={() => onChange(checked ? value.filter((v) => v !== o.value) : [...value, o.value])} />
                <span className="flex-1 truncate">{o.label}</span>
              </label>
            );
          })}
        </div>
        <Footer onAll={() => onChange(options.map((o) => o.value))} onClear={() => onChange([])} />
      </PopoverContent>
    </Popover>
  );
}

/** Region → market picker: ticking a region selects all of its markets. */
function MarketFilter({ value, onChange, disabled }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const fullRegion = REGIONS.find((r) => {
    const ids = MARKETS.filter((m) => m.region === r).map((m) => m.id);
    return ids.length === value.length && ids.every((id) => value.includes(id));
  });
  const text =
    value.length === 0 ? "All markets" : fullRegion ? `${fullRegion} region` : value.length === 1 ? MARKETS.find((m) => m.id === value[0])!.name : `${value.length} markets`;
  return (
    <Popover>
      <Trigger text={text} active={value.length > 0} disabled={disabled} label="Market" />
      <PopoverContent className="w-72">
        <div className="max-h-80 overflow-y-auto">
          {REGIONS.map((r) => {
            const ids = MARKETS.filter((m) => m.region === r).map((m) => m.id);
            const n = ids.filter((id) => value.includes(id)).length;
            const state = n === 0 ? false : n === ids.length ? true : "indeterminate";
            return (
              <div key={r} className="mb-1">
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px] font-semibold hover:bg-page">
                  <Checkbox
                    checked={state}
                    onCheckedChange={() => onChange(state === true ? value.filter((v) => !ids.includes(v)) : [...new Set([...value, ...ids])])}
                  />
                  {r}
                </label>
                {MARKETS.filter((m) => m.region === r).map((m) => {
                  const checked = value.includes(m.id);
                  return (
                    <label key={m.id} className="ml-5 flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-[13px] hover:bg-page">
                      <Checkbox checked={checked} onCheckedChange={() => onChange(checked ? value.filter((v) => v !== m.id) : [...value, m.id])} />
                      <span className="flex-1">{m.name}</span>
                      {m.footprint === "Cox" && <span className="text-[11.5px] text-info">Cox</span>}
                    </label>
                  );
                })}
              </div>
            );
          })}
        </div>
        <Footer onAll={() => onChange(MARKETS.map((m) => m.id))} onClear={() => onChange([])} />
      </PopoverContent>
    </Popover>
  );
}

export function FilterBar({ scope }: { scope: FilterKey[] }) {
  const { fy, filters, setFilter, resetFilters } = useApp();
  const campaignOptions = COMPLETED.filter((c) => c.fy === fy).map((c) => ({ value: c.id, label: c.name }));
  const active = activeFilterCount(filters);
  const off = (k: FilterKey) => !scope.includes(k);
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-6 py-2.5">
      <SlidersHorizontal className="size-3.5 text-ink-muted" />
      <span className="label-caps mr-1">Filters</span>
      <MarketFilter value={filters.markets} onChange={(v) => setFilter("markets", v)} />
      {!off("segments") && <ListFilter label="Customer segment" plural="segments" options={SEGMENTS.map((s) => ({ value: s.id, label: s.name }))} value={filters.segments} onChange={(v) => setFilter("segments", v)} />}
      {!off("mechanics") && <ListFilter label="Offer type" plural="offer types" options={MECHANICS.map((m) => ({ value: m.id, label: m.name }))} value={filters.mechanics} onChange={(v) => setFilter("mechanics", v)} />}
      {!off("payments") && <ListFilter label="Payment method" plural="payment methods" options={PAYMENT_CHANNELS.map((p) => ({ value: p.id, label: p.name }))} value={filters.payments} onChange={(v) => setFilter("payments", v)} />}
      {scope.includes("campaigns") && (
        <ListFilter label="Campaign" plural="campaigns" options={campaignOptions} value={filters.campaigns.filter((id) => campaignOptions.some((o) => o.value === id))} onChange={(v) => setFilter("campaigns", v)} />
      )}
      {scope.includes("periods") && (
        <ListFilter label="Launch period" plural="launch periods" options={[{ value: "q1", label: "Q1 launches (Jan – Mar)" }, { value: "q2", label: "Q2 launches (Apr – Jun)" }]} value={filters.periods} onChange={(v) => setFilter("periods", v)} />
      )}
      {active > 0 && (
        <button onClick={resetFilters} className="flex items-center gap-1 rounded px-2 py-1 text-[13px] font-medium text-info hover:bg-info-50">
          <RotateCcw className="size-3.5" /> Reset
        </button>
      )}
    </div>
  );
}
