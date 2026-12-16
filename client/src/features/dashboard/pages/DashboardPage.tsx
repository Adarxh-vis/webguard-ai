import { Link } from "react-router-dom";
import {
  Plus,
  Fish,
  ScanSearch,
  KeyRound,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/features/auth/store/authStore";
import { MetricsRow } from "../components/MetricsRow";
import { RecentScansTable } from "../components/RecentScansTable";
import { ThreatSummaryCard } from "../components/ThreatSummaryCard";
import { ThreatDistributionDonut } from "../components/charts/ThreatDistributionDonut";
import { SeverityBreakdownBar } from "../components/charts/SeverityBreakdownBar";
import { ScanTrendChart } from "../components/charts/ScanTrendChart";
import {
  useDashboardMetrics,
  useThreatDistribution,
  useSeverityBreakdown,
} from "../hooks/useDashboardMetrics";
import type { SeverityBarDatum } from "../components/charts/SeverityBreakdownBar";
import type { DonutDatum } from "../components/charts/ThreatDistributionDonut";

export function DashboardPage() {
  useDocumentTitle("Dashboard");

  const user = useAuthStore((s) => s.user);
  const { data: metrics, isLoading: loadingMetrics } = useDashboardMetrics();
  const { data: distribution, isLoading: loadingDistribution } =
    useThreatDistribution();
  const { data: severity, isLoading: loadingSeverity } = useSeverityBreakdown();

  const isNewAccount = !loadingMetrics && (metrics?.total_scans ?? 0) === 0;

  const donutData: DonutDatum[] = [
    {
      name: "Legitimate",
      value: distribution?.legitimate ?? 0,
      color: "#16a34a",
    },
    {
      name: "Suspicious",
      value: distribution?.suspicious ?? 0,
      color: "#eab308",
    },
    {
      name: "Phishing",
      value: distribution?.phishing ?? 0,
      color: "#dc2626",
    },
  ];

  const severityData: SeverityBarDatum[] = severity
    ? ([
        { severity: "CRITICAL", count: severity.CRITICAL },
        { severity: "HIGH", count: severity.HIGH },
        { severity: "MEDIUM", count: severity.MEDIUM },
        { severity: "LOW", count: severity.LOW },
        { severity: "INFO", count: severity.INFO },
      ] as SeverityBarDatum[])
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Dashboard"
        description="Overview of your scanning activity, threats detected, and security posture."
        actions={
          <>
            <Button variant="glow" size="lg" className="h-11 rounded-full px-6" asChild>
              <Link to={ROUTES.phishing}>
                <Fish className="h-4 w-4" />
                Phishing Scan
              </Link>
            </Button>
            <Button variant="hero" size="lg" className="h-11 rounded-full px-7" asChild>
              <Link to={ROUTES.audit}>
                <Plus className="h-4 w-4" />
                New Audit
              </Link>
            </Button>
          </>
        }
      />

      {isNewAccount ? (
        /* Fresh Account Onboarding State */
        <div className="space-y-6">
          {/* Welcome Hero Banner */}
          <div className="liquid-glass animate-fade-up relative overflow-hidden rounded-2xl p-6 md:p-8">
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Clean Workspace · Zero Scans Yet
                </div>
                <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">
                  Welcome to WebGuard AI, {user?.name || "Security Analyst"}!
                </h2>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Your security workspace is fresh and clean. There are no prior scans or recorded
                  vulnerabilities. Launch your first vulnerability audit or inspect a URL to start
                  generating real-time security analytics.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button variant="hero" size="hero" asChild className="gap-2">
                  <Link to={ROUTES.audit}>
                    <Plus className="h-4 w-4" />
                    Launch First Audit
                  </Link>
                </Button>
                <Button variant="glow" size="hero" asChild className="gap-2">
                  <Link to={ROUTES.phishing}>
                    <Fish className="h-4 w-4" />
                    Inspect URL
                  </Link>
                </Button>
              </div>
            </div>

            {/* Ambient Background Gradient */}
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
          </div>

          {/* Quick-Start Launchpad */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Get Started with Security Intelligence
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                to={ROUTES.audit}
                className="group rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                    <ScanSearch className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                      Vulnerability Auditor
                    </h4>
                    <p className="mt-1 text-xs text-muted-foreground leading-normal">
                      Scan your web applications and APIs for OWASP Top 10 vulnerabilities, SSL/TLS flaws, and header misconfigurations.
                    </p>
                  </div>
                </div>
                <span className="mt-4 inline-flex items-center text-xs font-semibold text-primary">
                  Start Vulnerability Scan <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>

              <Link
                to={ROUTES.phishing}
                className="group rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                    <Fish className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                      Phishing Inspector
                    </h4>
                    <p className="mt-1 text-xs text-muted-foreground leading-normal">
                      Submit suspicious links or emails to evaluate threat probabilities and domain spoofing with ML heuristic models.
                    </p>
                  </div>
                </div>
                <span className="mt-4 inline-flex items-center text-xs font-semibold text-primary">
                  Inspect Suspicious URL <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>

              <Link
                to={ROUTES.settings}
                className="group rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                      API Keys & Automation
                    </h4>
                    <p className="mt-1 text-xs text-muted-foreground leading-normal">
                      Generate API tokens to automate security scanning and posture checks directly inside your CI/CD pipelines.
                    </p>
                  </div>
                </div>
                <span className="mt-4 inline-flex items-center text-xs font-semibold text-primary">
                  Manage API Keys <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </div>
          </div>

          {/* Workflow Guide Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                How WebGuard AI Works
              </CardTitle>
              <CardDescription className="text-xs">
                Follow these three simple steps to secure your digital infrastructure.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                <div className="rounded-lg border border-border/60 bg-muted/20 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary text-2xs font-extrabold">
                      1
                    </span>
                    Target Configuration
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Provide the URL or domain of your application and select between standard or comprehensive audit modes.
                  </p>
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/20 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary text-2xs font-extrabold">
                      2
                    </span>
                    Distributed Analysis
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Celery worker nodes execute network probes, header inspection, and heuristic threat checks in parallel.
                  </p>
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/20 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary text-2xs font-extrabold">
                      3
                    </span>
                    Remediation & Reports
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Review actionable remediation steps with CVSS scoring, and export executive PDF summaries for your team.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Established User Dashboard with Full Telemetry & Historical Trends */
        <>
          <MetricsRow />

          <ScanTrendChart />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ThreatDistributionDonut
                data={donutData}
                loading={loadingDistribution}
                description="Classification of all analyzed URLs"
                className="h-full"
              />
            </div>
            <div>
              <ThreatSummaryCard />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RecentScansTable />
            </div>
            <div>
              <SeverityBreakdownBar
                data={severityData}
                loading={loadingSeverity}
                description="All-time findings by severity"
                className="h-full"
              />
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <QuickActionCard
              title="Analyze a URL"
              description="Check any link for phishing indicators using our ML engine."
              icon={Fish}
              href={ROUTES.phishing}
              cta="Start analysis"
            />
            <QuickActionCard
              title="Run a vulnerability audit"
              description="Scan your web app for OWASP misconfigurations and security headers."
              icon={ScanSearch}
              href={ROUTES.audit}
              cta="Start audit"
            />
          </div>
        </>
      )}
    </div>
  );
}

function QuickActionCard({
  title,
  description,
  icon: Icon,
  href,
  cta,
}: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  cta: string;
}) {
  return (
    <Link
      to={href}
      className="group rounded-lg border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          <p className="mt-3 text-xs font-medium text-primary group-hover:underline">
            {cta} →
          </p>
        </div>
      </div>
    </Link>
  );
}
