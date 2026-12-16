import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  GitCompare,
  Minus,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import {
  scanComparisonSchema,
  scanListResponseSchema,
  type ScanComparison,
  type ScanListResponse,
} from "@/lib/schemas/scan.schema";
import { FindingCard } from "../components/FindingCard";
import { formatDateTime } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export function CompareScansPage() {
  useDocumentTitle("Compare Scans");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [baseId, setBaseId] = useState(searchParams.get("base") ?? "");
  const [targetId, setTargetId] = useState(searchParams.get("target") ?? "");

  const { data: scanList } = useQuery<ScanListResponse>({
    queryKey: queryKeys.scans.list({
      page: 1,
      page_size: 50,
      sort: "created_at",
      order: "desc",
      scan_type: "AUDIT",
      status: "COMPLETED",
    }),
    queryFn: async () => {
      const raw = await http.get<unknown>(
        `${ENDPOINTS.scans.list}?page=1&page_size=50&scan_type=AUDIT&status=COMPLETED`,
      );
      return scanListResponseSchema.parse(raw);
    },
  });

  const scans = scanList?.items ?? [];

  useEffect(() => {
    const newest = scans[0];
    const previous = scans[1];
    if (!baseId && !targetId && newest && previous) {
      setBaseId(previous.id);
      setTargetId(newest.id);
    }
  }, [scans, baseId, targetId]);

  const { data: diff, isLoading, isError } = useQuery<ScanComparison>({
    queryKey: queryKeys.scans.compare(baseId, targetId),
    queryFn: async () => {
      const raw = await http.get<unknown>(ENDPOINTS.scans.compare(baseId, targetId));
      return scanComparisonSchema.parse(raw);
    },
    enabled: Boolean(baseId && targetId && baseId !== targetId),
  });

  const handleSelectBase = (val: string) => {
    setBaseId(val);
    setSearchParams({ base: val, target: targetId });
  };

  const handleSelectTarget = (val: string) => {
    setTargetId(val);
    setSearchParams({ base: baseId, target: val });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compare Scans"
        description="Track remediation progress and catch new security regressions between two vulnerability audits."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={ROUTES.history}>Back to History</Link>
          </Button>
        }
      />

      {/* Scan selectors */}
      <Card>
        <CardContent className="p-5 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-end gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Baseline Scan (Before)
            </label>
            <Select value={baseId} onValueChange={handleSelectBase}>
              <SelectTrigger>
                <SelectValue placeholder="Select baseline scan..." />
              </SelectTrigger>
              <SelectContent>
                {scans.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.domain} · Score {s.safety_score} ({formatDateTime(s.created_at)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="hidden md:flex h-9 items-center justify-center text-muted-foreground">
            <ArrowRight className="h-4 w-4" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Target Scan (After)
            </label>
            <Select value={targetId} onValueChange={handleSelectTarget}>
              <SelectTrigger>
                <SelectValue placeholder="Select target scan..." />
              </SelectTrigger>
              <SelectContent>
                {scans.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.domain} · Score {s.safety_score} ({formatDateTime(s.created_at)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {scans.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="Need at least two completed audits"
          description="Run at least two vulnerability audits to compare posture changes over time."
          action={{
            label: "Run Vulnerability Audit",
            onClick: () => navigate(ROUTES.audit),
          }}
        />
      ) : baseId === targetId ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Select two different scans above to calculate the security diff.
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : isError || !diff ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-critical">
            Unable to load comparison for the selected scans.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Score Delta
                </p>
                <div className="flex items-center gap-2">
                  {diff.score_delta > 0 ? (
                    <TrendingUp className="h-5 w-5 text-safe" />
                  ) : diff.score_delta < 0 ? (
                    <TrendingDown className="h-5 w-5 text-critical" />
                  ) : (
                    <Minus className="h-5 w-5 text-muted-foreground" />
                  )}
                  <span
                    className={cn(
                      "text-2xl font-bold tabular-nums",
                      diff.score_delta > 0
                        ? "text-safe"
                        : diff.score_delta < 0
                          ? "text-critical"
                          : "text-foreground",
                    )}
                  >
                    {diff.score_delta > 0 ? `+${diff.score_delta}` : diff.score_delta}
                  </span>
                </div>
                <p className="text-2xs text-muted-foreground">
                  {diff.base_scan.safety_score} → {diff.target_scan.safety_score}
                </p>
              </CardContent>
            </Card>

            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardContent className="p-4 space-y-1">
                <p className="text-2xs font-semibold uppercase tracking-wider text-emerald-400">
                  Fixed Findings
                </p>
                <p className="text-2xl font-bold tabular-nums text-emerald-400">
                  {diff.fixed_findings.length}
                </p>
                <p className="text-2xs text-muted-foreground">Resolved since baseline</p>
              </CardContent>
            </Card>

            <Card className="border-rose-500/30 bg-rose-500/5">
              <CardContent className="p-4 space-y-1">
                <p className="text-2xs font-semibold uppercase tracking-wider text-rose-400">
                  New Regressions
                </p>
                <p className="text-2xl font-bold tabular-nums text-rose-400">
                  {diff.new_findings.length}
                </p>
                <p className="text-2xs text-muted-foreground">Newly detected issues</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Unchanged
                </p>
                <p className="text-2xl font-bold tabular-nums text-foreground">
                  {diff.unchanged_findings.length}
                </p>
                <p className="text-2xs text-muted-foreground">Still present in target</p>
              </CardContent>
            </Card>
          </div>

          {/* New Regressions */}
          {diff.new_findings.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <h3 className="text-base font-semibold">
                  New Regressions ({diff.new_findings.length})
                </h3>
              </div>
              <div className="space-y-3">
                {diff.new_findings.map((f) => (
                  <FindingCard key={String(f.id)} finding={f} />
                ))}
              </div>
            </div>
          )}

          {/* Fixed Findings */}
          {diff.fixed_findings.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <h3 className="text-base font-semibold">
                  Resolved / Fixed ({diff.fixed_findings.length})
                </h3>
              </div>
              <div className="space-y-3">
                {diff.fixed_findings.map((f) => (
                  <Card key={String(f.id)} className="border-emerald-500/30 bg-emerald-500/5">
                    <CardHeader className="py-3 px-4">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm font-semibold">{f.title}</CardTitle>
                        <Badge variant="safe" size="sm">Fixed</Badge>
                      </div>
                      <p className="font-mono text-2xs text-muted-foreground">{f.affected_item}</p>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Unchanged */}
          {diff.unchanged_findings.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-muted-foreground">
                Unchanged Findings ({diff.unchanged_findings.length})
              </h3>
              <div className="space-y-3">
                {diff.unchanged_findings.map((f) => (
                  <FindingCard key={String(f.id)} finding={f} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
