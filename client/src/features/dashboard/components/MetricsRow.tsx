import { Activity, AlertTriangle, ShieldAlert, ShieldCheck } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { MetricTile } from "./MetricTile";
import { useDashboardMetrics } from "../hooks/useDashboardMetrics";
import { formatCompact, formatGrade } from "@/lib/utils/format";

export function MetricsRow() {
  const { data, isLoading, isError } = useDashboardMetrics();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-lg border border-critical-border bg-critical-bg p-4 text-sm text-critical">
        Failed to load dashboard metrics.
      </div>
    );
  }

  const grade = formatGrade(data.average_score);

  return (
    <div className="stagger-children grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricTile
        label="Total Scans"
        value={formatCompact(data.total_scans)}
        icon={Activity}
        delta={data.total_scans_delta}
        deltaLabel="vs last 30 days"
        intent="default"
      />

      <MetricTile
        label="Threats Detected"
        value={formatCompact(data.threats_detected)}
        icon={AlertTriangle}
        delta={data.threats_detected_delta}
        deltaLabel="vs last 30 days"
        intent="warning"
      />

      <MetricTile
        label="Average Grade"
        value={grade.grade}
        icon={ShieldCheck}
        hint={grade.label}
        intent="success"
      />

      <MetricTile
        label="Critical Findings"
        value={formatCompact(data.critical_findings)}
        icon={ShieldAlert}
        delta={data.critical_findings_delta}
        deltaLabel="vs last 30 days"
        intent="danger"
      />
    </div>
  );
}