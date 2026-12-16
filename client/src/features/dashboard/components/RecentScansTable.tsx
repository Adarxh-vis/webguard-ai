import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { ROUTES } from "@/config/constants";
import { formatRelative, formatUrl } from "@/lib/utils/format";
import { getGradeColor, VERDICT_CONFIG } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import { useRecentScans } from "../hooks/useDashboardMetrics";
import type { RecentScan } from "../types";

export function RecentScansTable() {
  const { data, isLoading } = useRecentScans(10);

  const columns: DataTableColumn<RecentScan>[] = [
    {
      key: "target_url",
      header: "Target",
      accessor: (row) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-mono text-xs">
            {formatUrl(row.target_url, 45)}
          </span>
        </div>
      ),
    },
    {
      key: "scan_type",
      header: "Type",
      width: "110px",
      accessor: (row) => (
        <Badge variant="outline" size="sm" className="capitalize">
          {row.scan_type.toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "safety_score",
      header: "Score",
      width: "80px",
      accessor: (row) => (
        <span className={cn("font-semibold tabular-nums", getGradeColor(row.safety_score))}>
          {row.safety_score}
        </span>
      ),
    },
    {
      key: "verdict",
      header: "Verdict",
      width: "130px",
      accessor: (row) => {
        if (!row.verdict) return <span className="text-xs text-muted-foreground">—</span>;
        const config = VERDICT_CONFIG[row.verdict as keyof typeof VERDICT_CONFIG];
        if (!config) return <span className="text-xs text-muted-foreground">—</span>;
        const Icon = config.icon;
        return (
          <Badge
            variant={
              row.verdict === "PHISHING"
                ? "malicious"
                : row.verdict === "SUSPICIOUS"
                  ? "suspicious"
                  : "safe"
            }
            size="sm"
          >
            <Icon className="h-3 w-3" />
            {config.label}
          </Badge>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      width: "130px",
      accessor: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "created_at",
      header: "Time",
      width: "120px",
      accessor: (row) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {formatRelative(row.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "50px",
      accessor: (row) => (
        <Button
          variant="ghost"
          size="icon-sm"
          asChild
          onClick={(e) => e.stopPropagation()}
          className="text-muted-foreground hover:text-foreground"
        >
          <Link to={ROUTES.auditResults(row.id)} aria-label="View scan">
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Recent Activity</h2>
        <Button variant="ghost" size="sm" asChild>
          <Link to={ROUTES.history}>
            View All
            <ExternalLink className="ml-1.5 h-3 w-3" />
          </Link>
        </Button>
      </div>

      <DataTable
        data={data?.items ?? []}
        columns={columns}
        getRowId={(row) => row.id}
        loading={isLoading}
        emptyTitle="No scans yet"
        emptyDescription="Start by analyzing a URL or running a vulnerability audit."
      />
    </div>
  );
}