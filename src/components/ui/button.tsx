import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/50 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-navy text-white hover:bg-navy-800",
        teal: "bg-teal text-white hover:bg-teal-700",
        outline: "border border-line bg-white text-ink hover:bg-page",
        ghost: "text-ink hover:bg-page",
        accept: "border border-teal/40 bg-teal-50 text-teal-700 hover:bg-teal-100",
        reject: "border border-danger/30 bg-danger-50 text-danger-700 hover:bg-danger-100",
        amber: "border border-amber/50 bg-amber-50 text-amber-700 hover:bg-amber-100",
        danger: "bg-danger text-white hover:bg-danger-700",
        link: "text-info underline-offset-2 hover:underline px-0",
      },
      size: { default: "h-8 px-3", sm: "h-7 px-2.5 text-[11.5px]", lg: "h-9 px-4 text-[12.5px]", icon: "h-8 w-8" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";
