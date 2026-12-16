import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ExternalLink,
  Fish,
  Globe2,
  Plus,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import {
  targetInventoryResponseSchema,
  type TargetInventoryItem,
  type TargetInventoryResponse,
} from "@/lib/schemas/scan.schema";
import { useCreateScan } from "@/features/audit/hooks/useCreateScan";
import { formatRelative } from "@/lib/utils/format";
import { getGradeColor } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";

export function TargetsPage() {
  useDocumentTitle("Monitored Targets");
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [rescanningDomain, setRescanningDomain] = useState<string | null>(null);

  const { data, isLoading, isFetching, refetch } = useQuery<TargetInventoryResponse>({
    queryKey: queryKeys.scans.targets(),
    queryFn: async () => {
      const raw = await http.get<unknown>(ENDPOINTS.scans.targets);
      return targetInventoryResponseSchema.parse(raw);
    },
    staleTime: 30_000,
  });

  const createScan = useCreateScan({
    onSuccess: (res) => {
      toast.success("Re-scan queued");
      navigate(ROUTES.auditResults(res.scan_id));
    },
    onSettled: () => setRescanningDomain(null),
  });

  const items = useMemo(() => {
    const all = data?.items ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (t) =>
        t.domain.toLowerCase().includes(q) ||
        t.latest_url.toLowerCase().includes(q),
    );
  }, [data?.items, search]);

  const handleRescan = (item: TargetInventoryItem) => {
    setRescanningDomain(item.domain);
    createScan.mutate({
      target_url: item.latest_url,
      scan_type: "AUDIT",
      mode: "standard",
      authorized: true,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monitored Targets"
        description="Asset inventory grouped by domain, showing latest security grade, critical findings, and quick re-scan."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={cn("mr-2 h-3.5 w-3.5", isFetching && "animate-spin")} />
              Refresh
            </Button>
            <Button size="sm" asChild>
              <Link to={ROUTES.audit}>
                <Plus className="mr-2 h-3.5 w-3.5" />
                Add Target
              </Link>
            </Button>
          </>
        }
      />

      <div className="max-w-md">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filter targets by domain or URL..."
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Globe2}
          title={search ? "No matching targets" : "No monitored domains yet"}
          description={
            search
              ? "Try adjusting your domain filter."
              : "Run a Vulnerability Audit or Phishing Inspection to automatically populate your asset inventory."
          }
          action={{
            label: "Launch First Scan",
            onClick: () => navigate(ROUTES.audit),
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.domain} className="flex flex-col justify-between hover:border-primary/40 transition-colors">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Globe2 className="h-4 w-4 text-primary shrink-0" />
                      <h3 className="truncate font-semibold text-sm text-foreground">
                        {item.domain}
                      </h3>
                    </div>
                    <p className="truncate font-mono text-2xs text-muted-foreground">
                      {item.latest_url}
                    </p>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <span
                      className={cn(
                        "text-2xl font-extrabold leading-none tabular-nums",
                        getGradeColor(item.latest_score),
                      )}
                    >
                      {item.latest_grade}
                    </span>
                    <span className="text-[10px] text-muted-foreground tabular-nums mt-0.5">
                      {item.latest_score}/100
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={item.latest_status} />
                  <Badge variant="outline" size="sm">
                    {item.scan_count} {item.scan_count === 1 ? "scan" : "scans"}
                  </Badge>
                  {item.critical_count > 0 && (
                    <Badge variant="critical" size="sm">
                      <ShieldAlert className="h-3 w-3" />
                      {item.critical_count} Critical
                    </Badge>
                  )}
                  {item.high_count > 0 && (
                    <Badge variant="high" size="sm">
                      <AlertTriangle className="h-3 w-3" />
                      {item.high_count} High
                    </Badge>
                  )}
                  {item.phishing_flagged && (
                    <Badge variant="malicious" size="sm">
                      <Fish className="h-3 w-3" />
                      Phishing Risk
                    </Badge>
                  )}
                  {item.critical_count === 0 && item.high_count === 0 && !item.phishing_flagged && (
                    <Badge variant="safe" size="sm">
                      <ShieldCheck className="h-3 w-3" />
                      Healthy
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="text-muted-foreground">
                    Last scanned {formatRelative(item.last_scanned_at)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      disabled={rescanningDomain === item.domain}
                      onClick={() => handleRescan(item)}
                    >
                      <ScanSearch className="mr-1 h-3 w-3" />
                      Re-scan
                    </Button>
                    <Button variant="outline" size="sm" className="h-7 px-2 text-xs" asChild>
                      <Link to={ROUTES.auditResults(item.latest_scan_id)}>
                        View <ExternalLink className="ml-1 h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
