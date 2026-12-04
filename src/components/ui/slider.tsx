import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "@/lib/utils";

export const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & { tone?: "teal" | "navy" | "red" }
>(({ className, tone = "teal", ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn("relative flex h-5 w-full touch-none select-none items-center", className)}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-slate-200">
      <SliderPrimitive.Range
        className={cn("absolute h-full", tone === "teal" ? "bg-teal" : tone === "red" ? "bg-danger" : "bg-navy")}
      />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      className={cn(
        "block size-4 rounded-full border-2 bg-white shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal/40",
        tone === "teal" ? "border-teal" : tone === "red" ? "border-danger" : "border-navy",
      )}
    />
  </SliderPrimitive.Root>
));
Slider.displayName = "Slider";
