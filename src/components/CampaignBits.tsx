import { Badge } from "@/components/ui/badge";
import type { Campaign, CampaignTag } from "@/data/types";
import { objectiveById } from "@/data";
import { Building2, Flame, MapPin, TrendingUp } from "lucide-react";

export function StatusChip({ c }: { c: Campaign }) {
  if (c.id.startsWith("draft-") && c.status !== "accepted") return <Badge variant="blue">Counter-offer draft</Badge>;
  switch (c.status) {
    case "accepted":
      return <Badge variant="navy">Accepted</Badge>;
    case "recommended":
      return <Badge variant="teal">Recommended</Badge>;
    case "needs-attention":
      return <Badge variant="amber">Needs attention</Badge>;
    case "rejected":
      return <Badge variant="neutral">Rejected</Badge>;
    case "in-flight":
      return <Badge variant="blue">In flight</Badge>;
    default:
      return <Badge variant="outline">Completed</Badge>;
  }
}

const TAG_ICON: Record<CampaignTag, typeof Flame> = {
  "Targets fiber entry": Flame,
  "New-market launch": Building2,
  "New-mover hotspot": MapPin,
  "Low penetration": TrendingUp,
};

export function TagChip({ tag }: { tag: CampaignTag }) {
  const Icon = TAG_ICON[tag];
  return (
    <Badge variant={tag === "Targets fiber entry" ? "red" : tag === "New-market launch" ? "blue" : "teal"} className="font-medium">
      <Icon /> {tag}
    </Badge>
  );
}

export function ObjectiveChip({ id }: { id: Campaign["objective"] }) {
  return (
    <span className="inline-block rounded bg-navy px-1.5 py-0.5 text-[10.5px] font-semibold leading-tight text-white">
      {objectiveById(id).name}
    </span>
  );
}
