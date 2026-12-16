import { Badge } from "@/components/ui/badge";
import { STATUS_CONFIG } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import type { ScanStatus } from "@/types/common";

interface StatusBadgeProps {
  status: ScanStatus;
  showDot?: boolean;
  className?: string;
}

export function StatusBadge({
  status,
  showDot = true,
  className,
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  const variantMap: Record<ScanStatus, "info" | "low" | "success" | "critical"> = {
    QUEUED: "info",
    RUNNING: "low",
    COMPLETED: "success",
    FAILED: "critical",
  };

  return (
    <Badge
      variant={variantMap[status]}
      className={cn("gap-1.5 capitalize", className)}
    >
      {showDot && (
        <span
          className={cn(
            "inline-block h-1.5 w-1.5 rounded-full bg-current",
            config.pulse && "animate-pulse",
          )}
        />
      )}
      {config.label}
    </Badge>
  );
}