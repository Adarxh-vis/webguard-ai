import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  GitCompare,
  Globe,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/common/ErrorState";
import { FullPageLoader } from "@/components/common/LoadingSpinner";
import { CopyButton } from "@/components/common/CopyButton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { formatDateTime, formatDuration, formatUrl } from "@/lib/utils/format";
import { countBySeverity } from "@/lib/utils/severity";
import { useScanResults } from "../hooks/useScanResults";
import { SecurityScoreCard } from "../components/SecurityScoreCard";
import { FindingsList } from "../components/FindingsList";
import { ExportActions } from "../components/ExportActions";
import { OwaspComplianceMatrix } from "../components/OwaspComplianceMatrix";

export function AuditResultsPage() {
  const { scanId } = useParams<{ scanId: string }>();
  const navigate = useNavigate();

  const {
    data: scan,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useScanResults({ scanId: scanId ?? null });

  useDocumentTitle(
    scan ? `Audit · ${scan.domain}` : "Audit Results",
  );

  const counts = useMemo(
    () => (scan ? countBySeverity(scan.findings) : null),
    [scan],
  );

  if (!scanId) {
    return (
      <ErrorState
        title="Invalid scan ID"
        message="The scan you're looking for doesn't exist or has been removed."
        showHomeLink
      />
    );
  }

  if (isLoading) {
    return <FullPageLoader label="Loading audit results..." />;
  }

  if (isError || !scan) {
    return (
      <ErrorState
        title="Failed to load results"
        message="We couldn't load this scan's results. It may have been deleted or you may not have access."
        onRetry={() => refetch()}
        showHomeLink
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Results"
        description={`Detailed security findings for ${scan.domain}`}
        breadcrumbs={[
          { label: "Audits", href: ROUTES.audit },
          { label: scan.domain },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isRefetching}
            >
              <RefreshCw
                className={`mr-2 h-3.5 w-3.5 ${isRefetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to={`${ROUTES.compareScans}?target=${scan.id}`}>
                <GitCompare className="mr-2 h-3.5 w-3.5" />
                Compare
              </Link>
            </Button>
            <ExportActions scanId={scan.id} />
          </>
        }
      />

      {/* Target summary */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={scan.status} />
              <Badge variant="outline" size="sm" className="capitalize">
                {scan.scan_type.toLowerCase()}
              </Badge>
              {scan.completed_at && scan.started_at && (
                <Badge variant="outline" size="sm">
                  <Clock className="h-3 w-3" />
                  {formatDuration(
                    new Date(scan.completed_at).getTime() -
                      new Date(scan.started_at).getTime(),
                  )}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
              <a
                href={scan.target_url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate font-mono text-sm font-medium hover:text-primary hover:underline"
              >
                {formatUrl(scan.target_url, 70)}
              </a>
              <CopyButton value={scan.target_url} />
              <a
                href={scan.target_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Open target"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                Scanned{" "}
                <span className="text-foreground">
                  {formatDateTime(scan.created_at)}
                </span>
              </span>
              {scan.completed_at && (
                <span>
                  Completed{" "}
                  <span className="text-foreground">
                    {formatDateTime(scan.completed_at)}
                  </span>
                </span>
              )}
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(ROUTES.audit)}
            className="shrink-0 self-start lg:self-center"
          >
            <ArrowLeft className="mr-2 h-3.5 w-3.5" />
            Back to Audits
          </Button>
        </CardContent>
      </Card>

      {/* Score Card */}
      {counts && (
        <SecurityScoreCard
          score={scan.safety_score}
          findingsCount={scan.findings.length}
          counts={counts}
        />
      )}

      {/* Summary Metrics */}
      {counts && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SummaryTile
            label="Total Findings"
            value={scan.findings.length}
            icon={Zap}
          />
          <SummaryTile
            label="Critical + High"
            value={counts.CRITICAL + counts.HIGH}
            icon={ShieldCheck}
            variant="danger"
          />
          <SummaryTile
            label="Medium"
            value={counts.MEDIUM}
            icon={ShieldCheck}
            variant="warning"
          />
          <SummaryTile
            label="Low + Info"
            value={counts.LOW + counts.INFO}
            icon={ShieldCheck}
            variant="default"
          />
        </div>
      )}

      {/* OWASP Compliance Matrix */}
      <OwaspComplianceMatrix findings={scan.findings} />

      {/* Findings */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Detailed Findings</h2>
            <p className="text-xs text-muted-foreground">
              Each finding includes CWE mapping, evidence, and remediation
              guidance.
            </p>
          </div>
        </div>

        <FindingsList findings={scan.findings} />
      </div>

      {/* Related Actions */}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="text-base">Next steps</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={ROUTES.phishing}>
              Check a suspicious URL
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={ROUTES.audit}>Run another audit</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to={ROUTES.history}>View scan history</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  icon: Icon,
  variant = "default",
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  variant?: "default" | "danger" | "warning";
}) {
  const variantStyles = {
    default: { bg: "bg-muted", text: "text-foreground" },
    danger: { bg: "bg-critical-bg", text: "text-critical" },
    warning: { bg: "bg-suspicious-bg", text: "text-suspicious" },
  };
  const styles = variantStyles[variant];

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
        </div>
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-md ${styles.bg}`}
        >
          <Icon className={`h-4 w-4 ${styles.text}`} />
        </div>
      </div>
    </Card>
  );
}