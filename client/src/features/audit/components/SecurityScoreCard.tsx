import { ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { formatGrade } from "@/lib/utils/format";
import type { FindingCounts } from "@/lib/schemas/finding.schema";

interface SecurityScoreCardProps {
  score: number;
  findingsCount: number;
  counts: FindingCounts;
  className?: string;
}

export function SecurityScoreCard({
  score,
  findingsCount,
  counts,
  className,
}: SecurityScoreCardProps) {
  const grade = formatGrade(score);
  const Icon =
    score >= 80 ? ShieldCheck : score >= 60 ? ShieldAlert : ShieldX;

  const colorClass =
    grade.color === "safe"
      ? "text-safe"
      : grade.color === "medium"
        ? "text-medium"
        : grade.color === "high"
          ? "text-high"
          : "text-critical";

  const bgClass =
    grade.color === "safe"
      ? "bg-safe-bg"
      : grade.color === "medium"
        ? "bg-medium-bg"
        : grade.color === "high"
          ? "bg-high-bg"
          : "bg-critical-bg";

  return (
    <Card className={className}>
      <CardContent className="p-6">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div
            className={cn(
              "flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-2xl",
              bgClass,
            )}
          >
            <span className={cn("text-3xl font-bold tabular-nums", colorClass)}>
              {score}
            </span>
            <span
              className={cn(
                "text-2xs font-semibold uppercase tracking-wider",
                colorClass,
              )}
            >
              Score
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
            <div className="flex flex-col items-center gap-1 sm:flex-row sm:items-center sm:gap-3">
              <Icon className={cn("h-6 w-6", colorClass)} />
              <h3 className="text-xl font-bold">
                Grade{" "}
                <span className={cn("tabular-nums", colorClass)}>
                  {grade.grade}
                </span>
              </h3>
              <span className="text-sm text-muted-foreground">
                · {grade.label}
              </span>
            </div>

            <p className="text-sm text-muted-foreground">
              {findingsCount === 0
                ? "No vulnerabilities detected. This target passes all checks."
                : `${findingsCount} finding${findingsCount === 1 ? "" : "s"} across all severity levels.`}
            </p>

            <div className="flex flex-wrap justify-center gap-3 pt-1 sm:justify-start">
              <SeverityPill label="Critical" count={counts.CRITICAL} variant="critical" />
              <SeverityPill label="High" count={counts.HIGH} variant="high" />
              <SeverityPill label="Medium" count={counts.MEDIUM} variant="medium" />
              <SeverityPill label="Low" count={counts.LOW} variant="low" />
              <SeverityPill label="Info" count={counts.INFO} variant="info" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SeverityPill({
  label,
  count,
  variant,
}: {
  label: string;
  count: number;
  variant: "critical" | "high" | "medium" | "low" | "info";
}) {
  const variantStyles: Record<typeof variant, string> = {
    critical: "border-critical-border bg-critical-bg text-critical",
    high: "border-high-border bg-high-bg text-high",
    medium: "border-medium-border bg-medium-bg text-medium",
    low: "border-low-border bg-low-bg text-low",
    info: "border-info-border bg-info-bg text-info",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        variantStyles[variant],
      )}
    >
      <span className="tabular-nums">{count}</span>
      <span className="uppercase tracking-wide">{label}</span>
    </span>
  );
}