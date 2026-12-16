import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline: "border-border text-foreground",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        success:
          "border-safe-border bg-safe-bg text-safe hover:bg-safe/20",
        warning:
          "border-suspicious-border bg-suspicious-bg text-suspicious hover:bg-suspicious/20",
        critical:
          "border-critical-border bg-critical-bg text-critical hover:bg-critical/20",
        high: "border-high-border bg-high-bg text-high hover:bg-high/20",
        medium:
          "border-medium-border bg-medium-bg text-medium hover:bg-medium/20",
        low: "border-low-border bg-low-bg text-low hover:bg-low/20",
        info: "border-info-border bg-info-bg text-info hover:bg-info/20",
        safe: "border-safe-border bg-safe-bg text-safe hover:bg-safe/20",
        suspicious:
          "border-suspicious-border bg-suspicious-bg text-suspicious hover:bg-suspicious/20",
        malicious:
          "border-malicious-border bg-malicious-bg text-malicious hover:bg-malicious/20",
      },
      size: {
        default: "px-2.5 py-0.5 text-xs",
        sm: "px-2 py-0 text-2xs",
        lg: "px-3 py-1 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  icon?: React.ReactNode;
}

function Badge({
  className,
  variant,
  size,
  icon,
  children,
  ...props
}: BadgeProps) {
  return (
    <div
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    >
      {icon && <span className="[&_svg]:size-3">{icon}</span>}
      {children}
    </div>
  );
}

export { Badge, badgeVariants };