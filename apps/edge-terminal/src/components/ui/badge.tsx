import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium leading-none",
  {
    variants: {
      variant: {
        neutral: "bg-white/[0.06] text-[#8b96a8] border border-white/[0.08]",
        emerald: "bg-emerald-500/12 text-emerald-400 border border-emerald-500/25",
        amber: "bg-amber-500/12 text-amber-300 border border-amber-500/25",
        crimson: "bg-red-500/12 text-red-400 border border-red-500/25",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
