import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Lock,
  ScanLine,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { cn } from "@/lib/utils/cn";
import { useCreateScan } from "../hooks/useCreateScan";
import { useScanProgressSocket } from "../hooks/useScanProgressSocket";
import { TargetConfigForm } from "../components/TargetConfigForm";
import { ScanProgressStepper } from "../components/ScanProgressStepper";
import { LiveLogStream } from "../components/LiveLogStream";
import type { AuditMode, LiveScanProgress } from "../types";

type View = "config" | "scanning";

const CAPABILITIES = [
  {
    icon: Lock,
    title: "SSL & TLS",
    description: "Certificate validity, issuer trust, expiry checks",
  },
  {
    icon: Shield,
    title: "Security Headers",
    description: "CSP, HSTS, X-Frame-Options, Referrer-Policy",
  },
  {
    icon: Activity,
    title: "Cookies & CORS",
    description: "Secure, HttpOnly, SameSite flags & wildcard origins",
  },
  {
    icon: ScanLine,
    title: "Reflection Probes",
    description: "Non-destructive canary injection for XSS detection",
  },
] as const;

export function AuditPage() {
  useDocumentTitle("Vulnerability Auditor");
  const navigate = useNavigate();

  const [view, setView] = useState<View>("config");
  const [scanId, setScanId] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const createScan = useCreateScan({
    onSuccess: (data) => {
      setScanId(data.scan_id);
      setView("scanning");
    },
  });

  const { progress, logs, connected, error } = useScanProgressSocket({
    scanId,
    enabled: view === "scanning",
    onComplete: () => {
      setTimeout(() => {
        if (scanId) navigate(ROUTES.auditResults(scanId));
      }, 800);
    },
  });

  const stages = progress?.stages ?? [];
  const pct = progress?.progress ?? 0;
  const status = progress?.status ?? "QUEUED";

  // Elapsed timer while scanning
  useEffect(() => {
    if (view !== "scanning" || status === "COMPLETED" || status === "FAILED") return;
    const interval = setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => clearInterval(interval);
  }, [view, status]);

  const handleStart = (targetUrl: string, mode: AuditMode) => {
    setTarget(targetUrl);
    setElapsed(0);
    createScan.mutate({
      target_url: targetUrl,
      scan_type: "AUDIT",
      mode,
      authorized: true,
    });
  };

  const handleReset = () => {
    setView("config");
    setScanId(null);
    setTarget(null);
    setElapsed(0);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vulnerability Auditor"
        description="Scan web applications for OWASP-aligned misconfigurations and security weaknesses."
        actions={
          view === "scanning" && (
            <Button variant="outline" size="sm" onClick={handleReset}>
              New Scan
            </Button>
          )
        }
      />

      {view === "config" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Left: Form */}
          <div className="lg:col-span-3">
            <TargetConfigForm
              onSubmit={handleStart}
              loading={createScan.isPending}
            />
          </div>

          {/* Right: Info panel */}
          <div className="space-y-4 lg:col-span-2">
            <Card className="overflow-hidden">
              <div className="relative bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-2xs font-semibold uppercase tracking-wider text-primary">
                    What we check
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Non-destructive, safe-for-production audits aligned with the
                  OWASP Top 10.
                </p>
              </div>

              <CardContent className="space-y-3 p-5">
                {CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.title}
                      className="flex items-start gap-3 rounded-md border border-border bg-background p-3 transition-colors hover:border-primary/40"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{cap.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {cap.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-suspicious" />
                  <p className="text-sm font-semibold">Pro tip</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Test against OWASP Juice Shop or your staging environment for
                  the most relevant results. Standard profile is safe for any
                  authorized target.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  asChild
                >
                  <a
                    href="https://owasp.org/www-project-juice-shop/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Learn more
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {view === "scanning" && (
        <div className="space-y-6">
          {/* Scanning Hero */}
          <Card className="relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-pattern opacity-40" />
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />

            <CardContent className="relative p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                    <div className="absolute inset-0 animate-pulse-ring rounded-full bg-primary/30" />
                    <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
                      <ScanLine className="h-6 w-6" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold">
                        {status === "COMPLETED"
                          ? "Scan Complete"
                          : status === "FAILED"
                            ? "Scan Failed"
                            : "Scanning in progress"}
                      </h2>
                      <ConnectionIndicator connected={connected} />
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-xs text-muted-foreground">
                      <Globe className="h-3 w-3 shrink-0" />
                      {target}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Elapsed
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums">
                      {formatElapsed(elapsed)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Progress
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums text-primary">
                      {pct}%
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stepper + Live Log */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardContent className="p-5">
                <ScanProgressStepper
                  stages={stages}
                  progress={pct}
                  status={status}
                />
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardContent className="p-5">
                <LiveLogStream
                  logs={logs}
                  maxHeight="24rem"
                  className="border-0 bg-transparent"
                />

                {error && (
                  <p className="mt-3 rounded-md border border-suspicious-border bg-suspicious-bg p-2 text-xs text-suspicious">
                    {error}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Completed banner */}
          {status === "COMPLETED" && scanId && (
            <Card className="border-safe-border bg-safe-bg/40">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-safe" />
                  <p className="text-sm font-medium">
                    Scan completed successfully. Redirecting to results...
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => navigate(ROUTES.auditResults(scanId))}
                >
                  View Results
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Failed banner */}
          {status === "FAILED" && (
            <Card className="border-critical-border bg-critical-bg/40">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-critical" />
                  <div>
                    <p className="text-sm font-semibold text-critical">
                      Scan Failed: {progress?.message || "Target could not be reached or request timed out."}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      The target server did not respond or timed out. Please check the website URL and try again.
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={handleReset}>
                  New Scan
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function ConnectionIndicator({ connected }: { connected: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs font-medium",
        connected
          ? "border-safe-border bg-safe-bg text-safe"
          : "border-border bg-muted text-muted-foreground",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          connected ? "animate-pulse bg-safe" : "bg-muted-foreground",
        )}
      />
      {connected ? "Live" : "Polling"}
    </span>
  );
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}