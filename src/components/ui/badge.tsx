import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold leading-tight whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      variant: {
        neutral: "bg-slate-100 text-slate-600",
        teal: "bg-teal-50 text-teal-700",
        amber: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber/30",
        red: "bg-danger-50 text-danger-700",
        blue: "bg-info-50 text-info-700",
        navy: "bg-navy text-white",
        outline: "border border-line bg-white text-ink-muted",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
