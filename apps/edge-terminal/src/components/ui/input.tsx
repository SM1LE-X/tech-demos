import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-8 w-full rounded-[4px] border border-white/10 bg-[#07090d] px-2.5 text-[13px] text-[#edf1f7] placeholder:text-[#5c6678] transition-colors duration-150 hover:border-white/15 focus:border-emerald-500/60 focus:outline-none",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";
