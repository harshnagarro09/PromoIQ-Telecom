import * as React from "react";
import type { Alert, Campaign } from "@/data/types";
import { APP_LAST_SCAN, APP_TODAY, SEED_ALERTS, UPCOMING, marketById, mechanicById, offerLine } from "@/data";
import { EMPTY_FILTERS, type FilterKey, type Filters } from "@/lib/filters";
import { parseISO } from "@/lib/format";
import { simulate } from "@/lib/simulation";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  confidence?: number;
  pending?: boolean;
}

interface Toast {
  id: number;
  text: string;
  tone: "teal" | "navy" | "red";
}

interface AppState {
  fy: 2025 | 2026;
  setFy: (fy: 2025 | 2026) => void;
  filters: Filters;
  setFilter: (key: FilterKey, values: string[]) => void;
  resetFilters: () => void;

  upcoming: Campaign[];
  acceptCampaign: (id: string) => void;
  rejectCampaign: (id: string) => void;
  undoReject: (id: string) => void;
  applyScenario: (id: string, patch: Partial<Campaign>) => void;
  /** Accept a campaign (optionally with simulated changes) and start it: it then appears on the In-Flight page. */
  launchCampaign: (id: string, patch?: Partial<Campaign>) => void;
  launched: Campaign[];
  draft: Campaign | null;
  createCounterOffer: (alert: Alert) => string;
  clearDraft: () => void;

  alerts: Alert[];
  dismissAlert: (id: string) => void;
  resolvedToday: number;
  lastScan: Date;
  scanning: boolean;
  rescan: () => void;

  chat: ChatMessage[];
  setChat: React.Dispatch<React.SetStateAction<ChatMessage[]>>;

  toasts: Toast[];
  toast: (text: string, tone?: Toast["tone"]) => void;
}

const Ctx = React.createContext<AppState | null>(null);

/** Recompute predicted results for an upcoming campaign with the simulation model. */
export function repredict(c: Campaign): Campaign {
  const out = simulate({
    market: marketById(c.market_id),
    mechanic_id: c.mechanic_id,
    plan_id: c.plan_id,
    segment_id: c.segment_id,
    objective: c.objective,
    discount_depth: c.discount_depth,
    promo_months: c.promo_months,
    weeks: c.weeks,
    budget: c.budget,
    new_to_spectrum_only: c.new_to_spectrum_only,
  });
  return {
    ...c,
    offer_line: offerLine(c.mechanic_id, c.plan_id, c.discount_depth, c.promo_months, c.segment_id),
    predicted: { ...c.predicted, connects: Math.round(out.net), roi: out.roi, stay_90d: out.stay90d },
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [fy, setFyRaw] = React.useState<2025 | 2026>(2026);
  const [filters, setFilters] = React.useState<Filters>(EMPTY_FILTERS);
  const [upcoming, setUpcoming] = React.useState<Campaign[]>(UPCOMING);
  const [rejectedFrom, setRejectedFrom] = React.useState<Record<string, Campaign["status"]>>({});
  const [draft, setDraft] = React.useState<Campaign | null>(null);
  const [launched, setLaunched] = React.useState<Campaign[]>([]);
  const [alerts, setAlerts] = React.useState<Alert[]>(SEED_ALERTS);
  const [resolvedToday, setResolved] = React.useState(0);
  const [lastScan, setLastScan] = React.useState<Date>(parseISO(APP_LAST_SCAN));
  const [scanning, setScanning] = React.useState(false);
  const [chat, setChat] = React.useState<ChatMessage[]>([]);
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const loadedAt = React.useRef(Date.now());

  const toast = React.useCallback((text: string, tone: Toast["tone"] = "navy") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // Campaign ids belong to one fiscal year, so a campaign selection is cleared when the year changes.
  const setFy = React.useCallback((y: 2025 | 2026) => {
    setFyRaw(y);
    setFilters((f) => (f.campaigns.length ? { ...f, campaigns: [] } : f));
  }, []);

  const setFilter = React.useCallback((key: FilterKey, values: string[]) => {
    setFilters((f) => ({ ...f, [key]: values }));
  }, []);

  const acceptCampaign = React.useCallback((id: string) => {
    setUpcoming((u) => u.map((c) => (c.id === id ? { ...c, status: "accepted" } : c)));
    setDraft((d) => (d && d.id === id ? { ...d, status: "accepted" } : d));
  }, []);

  const rejectCampaign = React.useCallback((id: string) => {
    setUpcoming((u) => {
      const c = u.find((x) => x.id === id);
      if (c) setRejectedFrom((r) => ({ ...r, [id]: c.status }));
      return u.map((x) => (x.id === id ? { ...x, status: "rejected" } : x));
    });
  }, []);

  const undoReject = React.useCallback(
    (id: string) => {
      setUpcoming((u) => u.map((x) => (x.id === id ? { ...x, status: rejectedFrom[id] ?? "recommended" } : x)));
    },
    [rejectedFrom],
  );

  const applyScenario = React.useCallback((id: string, patch: Partial<Campaign>) => {
    setUpcoming((u) => u.map((c) => (c.id === id ? repredict({ ...c, ...patch, status: "accepted" }) : c)));
    setDraft((d) => (d && d.id === id ? repredict({ ...d, ...patch, status: "accepted" }) : d));
  }, []);

  const launchCampaign = React.useCallback(
    (id: string, patch: Partial<Campaign> = {}) => {
      const base = upcoming.find((c) => c.id === id) ?? (draft && draft.id === id ? draft : null);
      if (!base) return;
      const c = repredict({ ...base, ...patch, status: "accepted" });
      setUpcoming((u) => u.map((x) => (x.id === id ? c : x)));
      setDraft((d) => (d && d.id === id ? c : d));
      const total = c.weeks * 7;
      const plannedOrders = c.predicted.connects / total; // day-1 forecast
      const live: Campaign = {
        ...c,
        id: `live-${c.id}`,
        status: "in-flight",
        start: APP_TODAY,
        inflight: {
          day: 1,
          total_days: total,
          orders_to_date: Math.round(plannedOrders),
          planned_orders_to_date: Math.round(plannedOrders),
          spend_to_date: c.budget / total,
          planned_spend_to_date: c.budget / total,
          competitor_pressure: 0.2,
          flags: [],
          daily: [{ day: 1, orders: Math.round(plannedOrders), plan: Math.round(plannedOrders) }],
          explanation: "Just launched from Simulation. Results build up daily from here.",
        },
      };
      setLaunched((l) => [...l.filter((x) => x.id !== live.id), live]);
    },
    [upcoming, draft],
  );

  const createCounterOffer = React.useCallback((alert: Alert) => {
    const m = marketById(alert.market_id);
    const co = alert.counter_offer!;
    const mech = mechanicById(co.mechanic_id);
    const c: Campaign = repredict({
      id: `draft-${alert.id}`,
      name: `${m.name} – Counter-offer (${mech.short})`,
      market_id: m.id,
      zip_cluster_ids: [],
      mechanic_id: co.mechanic_id,
      plan_id: co.plan_id,
      segment_id: co.segment_id,
      objective: co.objective,
      channel_mix: { "paid-search": 0.5, "direct-mail": 0.3, "door-to-door": 0.2 },
      start: "2026-09-21",
      weeks: co.weeks,
      budget: co.budget,
      discount_depth: co.discount_depth,
      promo_months: mech.promo_months,
      new_to_spectrum_only: true,
      status: "recommended",
      fy: 2026,
      offer_line: "",
      rationale: `Drafted from alert #${alert.id}: ${alert.title}`,
      tags: [],
      predicted: { connects: 0, roi: 0, stay_90d: 0, confidence: 0.81 },
    });
    setDraft(c);
    return c.id;
  }, []);

  const dismissAlert = React.useCallback((id: string) => {
    setAlerts((a) => a.map((x) => (x.id === id ? { ...x, status: "dismissed" } : x)));
    setResolved((n) => n + 1);
  }, []);

  const rescan = React.useCallback(() => {
    setScanning(true);
    window.setTimeout(() => {
      const elapsedMin = Math.max(1, Math.round((Date.now() - loadedAt.current) / 60000));
      setLastScan(new Date(parseISO(APP_LAST_SCAN).getTime() + elapsedMin * 60000));
      setScanning(false);
    }, 1400);
  }, []);

  const value: AppState = {
    fy, setFy, filters, setFilter, resetFilters: () => setFilters(EMPTY_FILTERS),
    upcoming, acceptCampaign, rejectCampaign, undoReject, applyScenario, launchCampaign, launched,
    draft, createCounterOffer, clearDraft: () => setDraft(null),
    alerts, dismissAlert, resolvedToday, lastScan, scanning, rescan,
    chat, setChat, toasts, toast,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}
