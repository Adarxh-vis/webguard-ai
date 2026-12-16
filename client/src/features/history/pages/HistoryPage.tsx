import { useMemo, useState } from "react";
import { Download, GitCompare, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { Pagination } from "@/components/common/Pagination";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useDebounce } from "@/hooks/useDebounce";
import { useScanHistory } from "../hooks/useScanHistory";
import { HistoryFilters } from "../components/HistoryFilters";
import { ScanHistoryTable } from "../components/ScanHistoryTable";
import { ScanDetailDrawer } from "../components/ScanDetailDrawer";
import {
  DEFAULT_HISTORY_FILTERS,
  type HistoryFilterState,
} from "../types";
import type { Scan } from "@/lib/schemas/scan.schema";
import type { SortOrder } from "@/types/common";

export function HistoryPage() {
  useDocumentTitle("Scan History");

  const [filters, setFilters] = useState<HistoryFilterState>(
    DEFAULT_HISTORY_FILTERS,
  );
  const [selectedScan, setSelectedScan] = useState<Scan | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const debouncedFilters = useDebounce(filters, 250);

  const { data, isLoading, isFetching, refetch } =
    useScanHistory(debouncedFilters);

  const scans = data?.items ?? [];
  const totalPages = data?.total_pages ?? 1;

  const handleFilterChange = (updates: Partial<HistoryFilterState>) => {
    setFilters((prev) => ({ ...prev, ...updates }));
  };

  const handleReset = () => {
    setFilters(DEFAULT_HISTORY_FILTERS);
  };

  const handleSort = (key: string, order: SortOrder) => {
    const validSortKeys = ["created_at", "safety_score"];
    if (!validSortKeys.includes(key)) return;
    setFilters((prev) => ({
      ...prev,
      sort: key as HistoryFilterState["sort"],
      order,
      page: 1,
    }));
  };

  const handleRowClick = (scan: Scan) => {
    setSelectedScan(scan);
    setDrawerOpen(true);
  };

  const handlePageChange = (page: number) => {
    setFilters((prev) => ({ ...prev, page }));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleExportCsv = () => {
    if (!scans.length) return;

    const headers = [
      "URL",
      "Type",
      "Status",
      "Score",
      "Verdict",
      "Created",
    ];
    const rows = scans.map((s) => [
      `"${s.target_url}"`,
      s.scan_type,
      s.status,
      s.safety_score,
      s.phishing_verdict ?? "",
      s.created_at,
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `webguard-history-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search) count++;
    if (filters.scanType !== "ALL") count++;
    if (filters.status !== "ALL") count++;
    if (filters.dateRange !== "30d") count++;
    return count;
  }, [filters]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scan History"
        description="Browse, filter, and export all your past scans and reports."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`mr-2 h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to={ROUTES.compareScans}>
                <GitCompare className="mr-2 h-3.5 w-3.5" />
                Compare Audits
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={!scans.length}
            >
              <Download className="mr-2 h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      <Card>
        <CardContent className="pt-6">
          <HistoryFilters
            filters={filters}
            onChange={handleFilterChange}
            onReset={handleReset}
            resultCount={data?.total}
          />
        </CardContent>
      </Card>

      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Active filters:</span>
          {filters.search && (
            <FilterBadge label={`search: "${filters.search}"`} />
          )}
          {filters.scanType !== "ALL" && (
            <FilterBadge label={`type: ${filters.scanType.toLowerCase()}`} />
          )}
          {filters.status !== "ALL" && (
            <FilterBadge label={`status: ${filters.status.toLowerCase()}`} />
          )}
          {filters.dateRange !== "30d" && (
            <FilterBadge label={`date: ${filters.dateRange}`} />
          )}
        </div>
      )}

      <ScanHistoryTable
        scans={scans}
        loading={isLoading}
        sortBy={filters.sort}
        sortOrder={filters.order}
        onSort={handleSort}
        onRowClick={handleRowClick}
      />

      {!isLoading && scans.length > 0 && (
        <Pagination
          page={filters.page}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      )}

      <ScanDetailDrawer
        scan={selectedScan}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
    </div>
  );
}

function FilterBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2 py-0.5 font-mono text-2xs">
      {label}
    </span>
  );
}