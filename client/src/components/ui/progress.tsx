import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils/cn";

const progressVariants = cva(
  "relative h-2 w-full overflow-hidden rounded-full bg-muted",
  {
    variants: {
      size: {
        default: "h-2",
        sm: "h-1.5",
        lg: "h-3",
      },
      variant: {
        default: "",
        success: "",
        warning: "",
        danger: "",
      },
    },
    defaultVariants: {
      size: "default",
      variant: "default",
    },
  },
);

const indicatorVariants = cva("h-full w-full flex-1 transition-all duration-500 ease-out", {
  variants: {
    variant: {
      default: "bg-primary",
      success: "bg-safe",
      warning: "bg-suspicious",
      danger: "bg-critical",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export interface ProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>,
    VariantProps<typeof progressVariants> {
  value?: number;
  indeterminate?: boolean;
}

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(
  (
    { className, value = 0, size, variant, indeterminate = false, ...props },
    ref,
  ) => {
    const clamped = Math.max(0, Math.min(100, value));

    return (
      <ProgressPrimitive.Root
        ref={ref}
        className={cn(progressVariants({ size, variant, className }))}
        value={indeterminate ? undefined : clamped}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className={cn(
            indicatorVariants({ variant }),
            indeterminate && "animate-pulse",
          )}
          style={
            indeterminate
              ? { width: "40%" }
              : { transform: `translateX(-${100 - clamped}%)` }
          }
        />
      </ProgressPrimitive.Root>
    );
  },
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };