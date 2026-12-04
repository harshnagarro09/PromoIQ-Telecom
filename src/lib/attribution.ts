/**
 * Channel attribution: splits each campaign's results across its channel mix.
 * Because channel figures are derived from campaigns, channel totals always equal campaign totals,
 * and every global filter (market, segment, offer mechanic) applies to channel views too.
 *
 * With real data, replace this with multi-touch attribution from the lead/order systems:
 * spend by channel (media plan), leads by first qualified touch (CRM), orders and installs by
 * attributed channel (order management / billing), net incremental connects by holdout cell.
 */
import type { Campaign, ChannelId } from "@/data/types";
import { CHANNELS } from "@/data/reference";

export interface ChannelAttribution {
  channel: ChannelId;
  campaign_id: string;
  market_id: string;
  spend: number;
  leads: number;
  lead_quality: number;
  orders: number;
  connects: number;
  incremental: number;
  net: number;
  revenue24m: number;
}

const byId = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));

function shares(weights: number[]) {
  const s = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map((w) => w / s);
}

export function attributeChannels(campaigns: Campaign[]): ChannelAttribution[] {
  const out: ChannelAttribution[] = [];
  for (const c of campaigns) {
    const a = c.actual;
    if (!a) continue;
    const mix = Object.entries(c.channel_mix) as [ChannelId, number][];
    const spendS = shares(mix.map(([, w]) => w));
    const leadS = shares(mix.map(([id, w]) => w * byId[id].leads_per_k));
    const orderS = shares(mix.map(([id], i) => leadS[i] * byId[id].conversion));
    const effS = shares(mix.map(([id, w]) => w * byId[id].cost_efficiency));
    const incremental = a.connects - a.baseline;
    const net = incremental - a.early_disconnects;
    mix.forEach(([id], i) => {
      const connectS = 0.5 * orderS[i] + 0.5 * effS[i];
      out.push({
        channel: id,
        campaign_id: c.id,
        market_id: c.market_id,
        spend: c.budget * spendS[i],
        leads: a.leads * leadS[i],
        lead_quality: byId[id].lead_quality,
        orders: a.orders * orderS[i],
        connects: a.connects * connectS,
        incremental: incremental * effS[i],
        net: net * effS[i],
        revenue24m: net * effS[i] * a.value_24m,
      });
    });
  }
  return out;
}
