import { Link } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  ExternalLink,
  Globe,
  ShieldAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/common/StatusBadge";
import { CopyButton } from "@/components/common/CopyButton";
import { ROUTES } from "@/config/constants";
import {
  formatDateTime,
  formatDuration,
  formatRelative,
} from "@/lib/utils/format";
import {
  getGradeColor,
  VERDICT_CONFIG,
  STATUS_CONFIG,
} from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import type { Scan } from "@/lib/schemas/scan.schema";

interface ScanDetailDrawerProps {
  scan: Scan | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ScanDetailDrawer({
  scan,
  open,
  onOpenChange,
}: ScanDetailDrawerProps) {
  if (!scan) return null;

  const summary = scan.summary;
  const gradeColor = getGradeColor(scan.safety_score);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="space-y-3">
          <div className="flex items-center gap-2">
            <StatusBadge status={scan.status} />
            <Badge variant="outline" size="sm" className="capitalize">
              {scan.scan_type.toLowerCase()}
            </Badge>
          </div>
          <SheetTitle className="text-left text-lg">Scan Details</SheetTitle>
          <SheetDescription className="text-left">
            Scanned {formatRelative(scan.created_at)}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-5">
          {/* Target */}
          <div className="space-y-2">
            <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
              Target URL
            </p>
            <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 p-2.5">
              <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
              <a
                href={scan.target_url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 truncate font-mono text-xs hover:text-primary hover:underline"
              >
                {scan.target_url}
              </a>
              <CopyButton value={scan.target_url} />
              <a
                href={scan.target_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Open in new tab"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <Separator />

          {/* Score */}
          <div className="space-y-2">
            <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
              Safety Score
            </p>
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "text-3xl font-bold tabular-nums",
                  gradeColor,
                )}
              >
                {scan.safety_score}
              </span>
              <span className="text-sm text-muted-foreground">/ 100</span>
            </div>
          </div>

          {/* Verdict */}
          {scan.phishing_verdict && (
            <>
              <Separator />
              <div className="space-y-2">
                <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Phishing Verdict
                </p>
                <div className="flex items-center gap-2">
                  {(() => {
                    const config = VERDICT_CONFIG[scan.phishing_verdict];
                    const Icon = config.icon;
                    return (
                      <Badge
                        variant={
                          scan.phishing_verdict === "PHISHING"
                            ? "malicious"
                            : scan.phishing_verdict === "SUSPICIOUS"
                              ? "suspicious"
                              : "safe"
                        }
                      >
                        <Icon className="h-3 w-3" />
                        {config.label}
                      </Badge>
                    );
                  })()}
                  {scan.phishing_confidence !== null && (
                    <span className="text-xs text-muted-foreground">
                      {(scan.phishing_confidence * 100).toFixed(1)}% confidence
                    </span>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Findings summary */}
          {summary && (
            <>
              <Separator />
              <div className="space-y-3">
                <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Findings Breakdown
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <SummaryStat
                    label="Critical"
                    count={summary.critical_count}
                    color="text-critical"
                    bg="bg-critical-bg"
                  />
                  <SummaryStat
                    label="High"
                    count={summary.high_count}
                    color="text-high"
                    bg="bg-high-bg"
                  />
                  <SummaryStat
                    label="Medium"
                    count={summary.medium_count}
                    color="text-medium"
                    bg="bg-medium-bg"
                  />
                  <SummaryStat
                    label="Low"
                    count={summary.low_count}
                    color="text-low"
                    bg="bg-low-bg"
                  />
                </div>

                {summary.total_findings > 0 && (
                  <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 p-2.5 text-xs">
                    <ShieldAlert className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      Total findings:
                    </span>
                    <span className="font-semibold tabular-nums">
                      {summary.total_findings}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Timing */}
          <Separator />
          <div className="space-y-3">
            <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
              Timing
            </p>
            <div className="space-y-1.5 text-sm">
              <TimingRow
                label="Started"
                value={formatDateTime(scan.created_at)}
              />
              {scan.completed_at && (
                <TimingRow
                  label="Completed"
                  value={formatDateTime(scan.completed_at)}
                />
              )}
              {summary?.duration_ms && (
                <TimingRow
                  label="Duration"
                  value={formatDuration(summary.duration_ms)}
                  icon={Clock}
                />
              )}
            </div>
          </div>

          {/* Status message if failed */}
          {scan.status === "FAILED" && scan.error_message && (
            <>
              <Separator />
              <div className="rounded-md border border-critical-border bg-critical-bg p-3 text-xs text-critical">
                {scan.error_message}
              </div>
            </>
          )}

          {/* Actions */}
          <Separator />
          <div className="flex flex-col gap-2 pb-4">
            <Button asChild className="w-full">
              <Link to={ROUTES.auditResults(scan.id)}>
                View Full Report
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SummaryStat({
  label,
  count,
  color,
  bg,
}: {
  label: string;
  count: number;
  color: string;
  bg: string;
}) {
  return (
    <div className={cn("rounded-md p-2.5", bg)}>
      <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("mt-0.5 text-lg font-bold tabular-nums", color)}>
        {count}
      </p>
    </div>
  );
}

function TimingRow({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        {Icon && <Icon className="h-3 w-3" />}
        {label}
      </span>
      <span className="text-xs font-medium tabular-nums">{value}</span>
    </div>
  );
}