/**
 * Bill-payment channel projection.
 *
 * Each campaign records how its new connects split across payment channels (payment_mix).
 * Selecting payment channels keeps only those customers: volumes and the attributed share of
 * investment scale by the selected share, and 24-month value / early disconnects shift by the
 * channels' relative behaviour (AutoPay and app payers stay longer). Multipliers are normalised
 * per campaign, so selecting every channel returns the campaign unchanged.
 *
 * With real data: payment channel comes from billing (first 2 bills' payment method per account).
 */
import type { Campaign } from "@/data/types";
import { PAYMENT_CHANNELS } from "@/data/reference";

const byId = Object.fromEntries(PAYMENT_CHANNELS.map((p) => [p.id, p]));

export function paymentShare(c: Campaign, payments: string[]) {
  const mix = c.payment_mix ?? {};
  if (!payments.length) return { share: 1, valueMult: 1, disconnectMult: 1 };
  const all = Object.entries(mix);
  const avgV = all.reduce((a, [id, w]) => a + w * byId[id].value_mult, 0);
  const avgD = all.reduce((a, [id, w]) => a + w * byId[id].disconnect_mult, 0);
  const sel = all.filter(([id]) => payments.includes(id));
  const share = sel.reduce((a, [, w]) => a + w, 0);
  if (share <= 0) return { share: 0, valueMult: 1, disconnectMult: 1 };
  const v = sel.reduce((a, [id, w]) => a + w * byId[id].value_mult, 0) / share;
  const d = sel.reduce((a, [id, w]) => a + w * byId[id].disconnect_mult, 0) / share;
  return { share, valueMult: v / avgV, disconnectMult: d / avgD };
}

/** Completed campaign restricted to customers paying through the selected channels. */
export function projectCompleted(c: Campaign, payments: string[]): Campaign {
  if (!payments.length || !c.actual) return c;
  const { share, valueMult, disconnectMult } = paymentShare(c, payments);
  const a = c.actual;
  const connects = a.connects * share;
  const baseline = a.baseline * share;
  const incremental = connects - baseline;
  const early = Math.min(incremental * 0.5, a.early_disconnects * share * disconnectMult);
  const value = a.value_24m * valueMult;
  return {
    ...c,
    budget: c.budget * share,
    actual: {
      leads: a.leads * share,
      orders: a.orders * share,
      connects,
      baseline,
      early_disconnects: early,
      value_24m: value,
      revenue_24m: (incremental - early) * value,
      mobile_attach_connects: a.mobile_attach_connects * share,
      connects_500plus: a.connects_500plus * share,
    },
  };
}

/** In-flight campaign volumes for the selected payment channels (ratios such as health are unchanged). */
export function projectInflight(c: Campaign, payments: string[]): Campaign {
  if (!payments.length || !c.inflight) return c;
  const { share } = paymentShare(c, payments);
  const f = c.inflight;
  return {
    ...c,
    budget: c.budget * share,
    inflight: {
      ...f,
      orders_to_date: Math.round(f.orders_to_date * share),
      planned_orders_to_date: Math.round(f.planned_orders_to_date * share),
      connects_to_date: Math.round(f.connects_to_date * share),
      predicted_connects_to_date: Math.round(f.predicted_connects_to_date * share),
      spend_to_date: f.spend_to_date * share,
      planned_spend_to_date: f.planned_spend_to_date * share,
      daily: f.daily.map((d) => ({ ...d, orders: Math.round(d.orders * share), plan: Math.round(d.plan * share) })),
    },
  };
}
