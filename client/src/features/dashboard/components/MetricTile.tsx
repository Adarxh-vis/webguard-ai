import { ArrowDown, ArrowUp, Minus, type LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

interface MetricTileProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  delta?: number | null;
  deltaLabel?: string;
  trend?: "up" | "down" | "neutral";
  intent?: "default" | "success" | "warning" | "danger";
  hint?: string;
  className?: string;
}

const INTENT_STYLES = {
  default: {
    iconBg: "bg-primary/10",
    iconColor: "text-primary",
  },
  success: {
    iconBg: "bg-safe-bg",
    iconColor: "text-safe",
  },
  warning: {
    iconBg: "bg-suspicious-bg",
    iconColor: "text-suspicious",
  },
  danger: {
    iconBg: "bg-critical-bg",
    iconColor: "text-critical",
  },
} as const;

export function MetricTile({
  label,
  value,
  icon: Icon,
  delta,
  deltaLabel,
  trend,
  intent = "default",
  hint,
  className,
}: MetricTileProps) {
  const styles = INTENT_STYLES[intent];
  const resolvedTrend =
    trend ?? (delta == null ? "neutral" : delta > 0 ? "up" : delta < 0 ? "down" : "neutral");

  const trendColor =
    resolvedTrend === "up"
      ? "text-safe"
      : resolvedTrend === "down"
        ? "text-critical"
        : "text-muted-foreground";

  const TrendIcon =
    resolvedTrend === "up" ? ArrowUp : resolvedTrend === "down" ? ArrowDown : Minus;

  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="text-2xl font-bold tabular-nums tracking-tight">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            styles.iconBg,
          )}
        >
          <Icon className={cn("h-4.5 w-4.5", styles.iconColor)} />
        </div>
      </div>

      {(delta != null || deltaLabel || hint) && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {delta != null && (
            <span className={cn("inline-flex items-center gap-1 font-medium", trendColor)}>
              <TrendIcon className="h-3 w-3" />
              {delta > 0 ? "+" : ""}
              {delta}%
            </span>
          )}
          {(deltaLabel || hint) && (
            <span className="truncate text-muted-foreground">
              {deltaLabel ?? hint}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}