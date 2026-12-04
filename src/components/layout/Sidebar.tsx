import { NavLink } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BellRing,
  CalendarDays,
  Map as MapIcon,
  Settings,
  SlidersHorizontal,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/AppContext";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}
/** Six main tabs plus one insights tab (market opportunity + online customer journey). */
const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Analyse",
    items: [
      { to: "/analytics", label: "Post-Event Analysis", icon: BarChart3 },
      { to: "/insights", label: "Market & Customers", icon: MapIcon },
    ],
  },
  {
    title: "Plan",
    items: [
      { to: "/planning", label: "Planning", icon: CalendarDays },
      { to: "/simulation", label: "Simulation", icon: SlidersHorizontal },
    ],
  },
  {
    title: "Monitor",
    items: [
      { to: "/in-flight", label: "In-Flight", icon: Activity },
      { to: "/smart-alerts", label: "Smart Alerts", icon: BellRing },
      { to: "/ai-advisor", label: "AI Advisor", icon: Sparkles },
    ],
  },
];

function Item({ item, badge }: { item: NavItem; badge?: number }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      title={item.label}
      className={({ isActive }) =>
        cn(
          "group relative flex h-10 items-center gap-3 rounded-md px-3 text-[13.5px] transition-colors",
          "justify-center xl:justify-start",
          isActive ? "bg-white/10 font-semibold text-white" : "text-slate-300 hover:bg-white/5 hover:text-white",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-teal" />}
          <Icon className="size-4 shrink-0" />
          <span className="hidden truncate xl:inline">{item.label}</span>
          {badge ? (
            <span className="absolute right-1 top-1 rounded-full bg-danger px-1 text-[10.5px] font-semibold leading-[14px] text-white xl:static xl:ml-auto xl:px-1.5">
              {badge}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  );
}

export function Sidebar() {
  const { alerts } = useApp();
  const activeAlerts = alerts.filter((a) => a.status === "active").length;
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-16 flex-col bg-sidebar xl:w-[216px]">
      <div className="flex items-center gap-2.5 px-3 pt-5 pb-4 xl:px-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal/15 ring-1 ring-teal/30">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
            <path d="M6 18V6h5.5a3.5 3.5 0 0 1 0 7H6" fill="none" stroke="#1FA98A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="17.5" cy="17" r="2" fill="#fff" />
          </svg>
        </div>
        <div className="hidden leading-tight xl:block">
          <div className="text-[15px] font-bold tracking-tight text-white">PromoIQ</div>
          <div className="text-[11.5px] text-slate-400">by Nagarro</div>
        </div>
      </div>

      <div className="mx-2 mb-5 px-2.5 py-1 xl:mx-3">
        <div className="flex items-center justify-center xl:justify-start">
          <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-navy">SPECTRUM</span>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2 xl:px-3">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="mb-1.5 hidden px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 xl:block">
              {g.title}
            </div>
            <div className="mb-1 border-t border-white/10 xl:hidden" />
            <div className="space-y-1">
              {g.items.map((it) => (
                <Item key={it.to} item={it} badge={it.to === "/smart-alerts" ? activeAlerts : undefined} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-2 py-3 xl:px-3">
        <Item item={{ to: "/settings", label: "Settings", icon: Settings }} />
      </div>
    </aside>
  );
}
