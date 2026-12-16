import { Link } from "react-router-dom";
import { ArrowRight, ExternalLink, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/common/DataTable";
import { ROUTES } from "@/config/constants";
import {
  formatDateTime,
  formatRelative,
  formatUrl,
} from "@/lib/utils/format";
import {
  getGradeColor,
  VERDICT_CONFIG,
} from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import type { Scan } from "@/lib/schemas/scan.schema";
import type { SortOrder } from "@/types/common";

interface ScanHistoryTableProps {
  scans: Scan[];
  loading?: boolean;
  sortBy?: string;
  sortOrder?: SortOrder;
  onSort?: (key: string, order: SortOrder) => void;
  onRowClick?: (scan: Scan) => void;
}

export function ScanHistoryTable({
  scans,
  loading,
  sortBy,
  sortOrder,
  onSort,
  onRowClick,
}: ScanHistoryTableProps) {
  const columns: DataTableColumn<Scan>[] = [
    {
      key: "target_url",
      header: "Target",
      accessor: (row) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-mono text-xs">
            {formatUrl(row.target_url, 55)}
          </span>
        </div>
      ),
    },
    {
      key: "scan_type",
      header: "Type",
      width: "120px",
      sortable: true,
      accessor: (row) => (
        <Badge variant="outline" size="sm" className="capitalize">
          {row.scan_type.toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "safety_score",
      header: "Score",
      width: "90px",
      sortable: true,
      align: "right",
      accessor: (row) => (
        <span
          className={cn(
            "font-semibold tabular-nums",
            getGradeColor(row.safety_score),
          )}
        >
          {row.safety_score}
        </span>
      ),
    },
    {
      key: "phishing_verdict",
      header: "Verdict",
      width: "140px",
      accessor: (row) => {
        if (!row.phishing_verdict)
          return (
            <span className="text-xs text-muted-foreground">—</span>
          );
        const config = VERDICT_CONFIG[row.phishing_verdict];
        const Icon = config.icon;
        return (
          <Badge
            variant={
              row.phishing_verdict === "PHISHING"
                ? "malicious"
                : row.phishing_verdict === "SUSPICIOUS"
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
      sortable: true,
      accessor: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "created_at",
      header: "Date",
      width: "150px",
      sortable: true,
      accessor: (row) => (
        <div className="space-y-0.5">
          <p className="text-xs whitespace-nowrap">
            {formatDateTime(row.created_at)}
          </p>
          <p className="text-2xs text-muted-foreground">
            {formatRelative(row.created_at)}
          </p>
        </div>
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
          <Link to={ROUTES.auditResults(row.id)} aria-label="View details">
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <DataTable
      data={scans}
      columns={columns}
      getRowId={(row) => row.id}
      loading={loading}
      sortBy={sortBy}
      sortOrder={sortOrder}
      onSort={onSort}
      onRowClick={onRowClick}
      emptyTitle="No scans found"
      emptyDescription="Try adjusting your filters or start a new scan to see results here."
    />
  );
}