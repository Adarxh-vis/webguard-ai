import { Activity, ShieldAlert, TrendingUp } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";
import { formatCompact } from "@/lib/utils/format";
import { useThreatDistribution, useSeverityBreakdown } from "../hooks/useDashboardMetrics";

export function ThreatSummaryCard() {
  const { data: distribution, isLoading: loadingDistribution } = useThreatDistribution();
  const { data: severity, isLoading: loadingSeverity } = useSeverityBreakdown();

  const isLoading = loadingDistribution || loadingSeverity;

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  const totalThreats = (distribution?.suspicious ?? 0) + (distribution?.phishing ?? 0);
  const criticalCount = severity?.CRITICAL ?? 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          Threat Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-suspicious-bg">
              <Activity className="h-4 w-4 text-suspicious" />
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                Threats Detected
              </p>
              <p className="text-lg font-bold tabular-nums">
                {formatCompact(totalThreats)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-critical-bg">
              <ShieldAlert className="h-4 w-4 text-critical" />
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                Critical Findings
              </p>
              <p className="text-lg font-bold tabular-nums">
                {formatCompact(criticalCount)}
              </p>
            </div>
          </div>
        </div>

        {/* Severity bars */}
        <div className="space-y-2 pt-2">
          <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            Findings by Severity
          </p>
          <SeverityBar label="Critical" value={severity?.CRITICAL ?? 0} color="bg-critical" />
          <SeverityBar label="High" value={severity?.HIGH ?? 0} color="bg-high" />
          <SeverityBar label="Medium" value={severity?.MEDIUM ?? 0} color="bg-medium" />
          <SeverityBar label="Low" value={severity?.LOW ?? 0} color="bg-low" />
        </div>
      </CardContent>
    </Card>
  );
}

function SeverityBar({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  const max = 100;
  const pct = Math.min(100, (value / max) * 100);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all duration-500", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}