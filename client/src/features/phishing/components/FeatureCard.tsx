import { Check, Minus, X } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

interface FeatureCardProps {
  label: string;
  value: string | number | boolean;
  description?: string;
  sentiment?: "positive" | "negative" | "neutral";
  className?: string;
}

const SENTIMENT_STYLES = {
  positive: {
    icon: Check,
    iconBg: "bg-safe-bg",
    iconColor: "text-safe",
  },
  negative: {
    icon: X,
    iconBg: "bg-critical-bg",
    iconColor: "text-critical",
  },
  neutral: {
    icon: Minus,
    iconBg: "bg-muted",
    iconColor: "text-muted-foreground",
  },
} as const;

export function FeatureCard({
  label,
  value,
  description,
  sentiment = "neutral",
  className,
}: FeatureCardProps) {
  const styles = SENTIMENT_STYLES[sentiment];
  const Icon = styles.icon;

  const displayValue =
    typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);

  return (
    <Card className={cn("p-3.5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 truncate text-sm font-semibold tabular-nums">
            {displayValue}
          </p>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <div
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
            styles.iconBg,
          )}
        >
          <Icon className={cn("h-3.5 w-3.5", styles.iconColor)} />
        </div>
      </div>
    </Card>
  );
}