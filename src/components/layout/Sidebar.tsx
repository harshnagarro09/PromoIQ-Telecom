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
    title: "Analytics",
    items: [
      { to: "/analytics", label: "Post Event Analytics", icon: BarChart3 },
      { to: "/insights", label: "Market & Customer Insights", icon: MapIcon },
    ],
  },
  {
    title: "Planning",
    items: [
      { to: "/planning", label: "Planning", icon: CalendarDays },
      { to: "/simulation", label: "Simulation", icon: SlidersHorizontal },
    ],
  },
  {
    title: "Execution",
    items: [{ to: "/in-flight", label: "In-Flight", icon: Activity }],
  },
  {
    title: "Intelligence",
    items: [
      { to: "/ai-advisor", label: "AI Advisor", icon: Sparkles },
      { to: "/smart-alerts", label: "Smart Alerts", icon: BellRing },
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
          "group relative flex h-9 items-center gap-2 rounded-md px-2.5 text-[12.5px] transition-colors",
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
            <span className="absolute right-1 top-1 rounded-full bg-danger px-1 text-[9.5px] font-semibold leading-[14px] text-white xl:static xl:ml-auto xl:px-1.5">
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
    <aside className="fixed inset-y-0 left-0 z-30 flex w-16 flex-col bg-sidebar xl:w-[248px]">
      <div className="flex items-center gap-2.5 px-3 pt-4 pb-3 xl:px-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal/15 ring-1 ring-teal/30">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
            <path d="M6 18V6h5.5a3.5 3.5 0 0 1 0 7H6" fill="none" stroke="#1FA98A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="17.5" cy="17" r="2" fill="#fff" />
          </svg>
        </div>
        <div className="hidden leading-tight xl:block">
          <div className="text-[14px] font-bold tracking-tight text-white">PromoIQ</div>
          <div className="text-[10.5px] text-slate-400">by Nagarro</div>
        </div>
      </div>

      <div className="mx-2 mb-3 flex items-center justify-center xl:mx-3 xl:justify-start">
        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-navy">SPECTRUM</span>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2 xl:px-3">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="mb-1 hidden px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 xl:block">
              {g.title}
            </div>
            <div className="mb-1 border-t border-white/10 xl:hidden" />
            <div className="space-y-0.5">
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
