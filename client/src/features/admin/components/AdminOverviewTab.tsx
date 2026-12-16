import {
  Users,
  ShieldCheck,
  ShieldAlert,
  Server,
  Activity,
  Database,
  Cpu,
  Trash2,
  RefreshCw,
  Zap,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AdminStats } from "../types";
import { adminApi } from "../api";
import { useState } from "react";

interface AdminOverviewTabProps {
  stats: AdminStats;
  onRefresh: () => void;
}

export function AdminOverviewTab({ stats, onRefresh }: AdminOverviewTabProps) {
  const [clearing, setClearing] = useState(false);

  const handleClearCache = async () => {
    try {
      setClearing(true);
      const res = await adminApi.clearCache();
      toast.success(res.message || "Cache successfully purged");
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to purge cache");
    } finally {
      setClearing(false);
    }
  };

  const sys = stats.system_status;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="liquid-glass glow-border flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <div className="btn-gradient-hero flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Master Administrative Console
            </h3>
            <p className="text-xs text-muted-foreground">
              Real-time cluster telemetry, global user records, and platform governance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="hero"
            size="sm"
            onClick={onRefresh}
            className="h-9 gap-1.5 rounded-full px-5 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Telemetry
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearCache}
            disabled={clearing}
            className="h-8 gap-1.5 border-amber-500/30 text-xs text-amber-500 hover:bg-amber-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {clearing ? "Purging..." : "Purge Redis Cache"}
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Users */}
        <Card className="border-border/60 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Accounts
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight">{stats.total_users}</div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-medium text-emerald-500">{stats.active_users} active</span>
              <span>·</span>
              <span className="font-medium text-primary">{stats.admin_users} administrators</span>
            </p>
          </CardContent>
        </Card>

        {/* Total Scans */}
        <Card className="border-border/60 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Platform Scans
            </CardTitle>
            <Activity className="h-4 w-4 text-cyan-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight">{stats.total_scans}</div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-medium text-cyan-400">{stats.audit_scans} audits</span>
              <span>·</span>
              <span className="font-medium text-purple-400">{stats.phishing_scans} phishing</span>
            </p>
          </CardContent>
        </Card>

        {/* Scan Status */}
        <Card className="border-border/60 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Execution Health
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-400">
              {stats.completed_scans}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="text-muted-foreground">{stats.running_scans} running</span>
              <span>·</span>
              <span className="text-rose-400">{stats.failed_scans} failed</span>
            </p>
          </CardContent>
        </Card>

        {/* Global Findings */}
        <Card className="border-border/60 bg-card/60 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Threat Vulnerabilities
            </CardTitle>
            <ShieldAlert className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-rose-500">
              {stats.critical_findings + stats.high_findings}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="font-medium text-rose-500">{stats.critical_findings} Critical</span>
              <span>·</span>
              <span className="font-medium text-amber-500">{stats.high_findings} High</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Cluster & Infrastructure Telemetry */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Core Services Status */}
        <Card className="border-border/60 bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Server className="h-4 w-4 text-primary" />
              Infrastructure & Services Status
            </CardTitle>
            <CardDescription className="text-xs">
              Live heartbeat status across data storage and distributed task workers
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Database */}
            <div className="flex items-center justify-between rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="flex items-center gap-2.5">
                <Database className="h-4 w-4 text-cyan-400" />
                <div>
                  <div className="text-xs font-medium">PostgreSQL Database</div>
                  <div className="text-2xs text-muted-foreground">Primary persistence engine</div>
                </div>
              </div>
              <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> Connected
              </Badge>
            </div>

            {/* Redis */}
            <div className="flex items-center justify-between rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="flex items-center gap-2.5">
                <Zap className="h-4 w-4 text-amber-400" />
                <div>
                  <div className="text-xs font-medium">Redis In-Memory Cache</div>
                  <div className="text-2xs text-muted-foreground">
                    DB Size: {sys.redis_keys_count} stored keys
                  </div>
                </div>
              </div>
              {sys.redis_connected ? (
                <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Operational
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 border-rose-500/30 text-rose-400">
                  <XCircle className="h-3 w-3" /> Disconnected
                </Badge>
              )}
            </div>

            {/* Celery Worker */}
            <div className="flex items-center justify-between rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-4 w-4 text-purple-400" />
                <div>
                  <div className="text-xs font-medium">Celery Task Worker Engine</div>
                  <div className="text-2xs text-muted-foreground">
                    Active nodes: {sys.active_celery_workers.length ? sys.active_celery_workers.join(", ") : "Single solo node"}
                  </div>
                </div>
              </div>
              {sys.celery_connected ? (
                <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 border-rose-500/30 text-rose-400">
                  <XCircle className="h-3 w-3" /> Offline
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Runtime Environment Specs */}
        <Card className="border-border/60 bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Cpu className="h-4 w-4 text-primary" />
              Runtime & Deployment Specifications
            </CardTitle>
            <CardDescription className="text-xs">
              Host architecture, software framework, and queues
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-border/50 bg-background/50 p-2.5">
                <div className="text-2xs uppercase text-muted-foreground">Software Version</div>
                <div className="mt-0.5 font-semibold text-foreground">v{sys.version}</div>
              </div>
              <div className="rounded-lg border border-border/50 bg-background/50 p-2.5">
                <div className="text-2xs uppercase text-muted-foreground">Environment</div>
                <div className="mt-0.5 font-semibold capitalize text-foreground">{sys.environment}</div>
              </div>
              <div className="rounded-lg border border-border/50 bg-background/50 p-2.5">
                <div className="text-2xs uppercase text-muted-foreground">Python Runtime</div>
                <div className="mt-0.5 font-semibold text-foreground">{sys.python_version}</div>
              </div>
              <div className="rounded-lg border border-border/50 bg-background/50 p-2.5">
                <div className="text-2xs uppercase text-muted-foreground">Demo Mode</div>
                <div className="mt-0.5 font-semibold text-foreground">{sys.demo_mode ? "Enabled" : "Disabled"}</div>
              </div>
            </div>

            <div className="rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="text-2xs uppercase text-muted-foreground">Active Task Queues</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {sys.active_queues.map((q) => (
                  <Badge key={q} variant="secondary" className="font-mono text-2xs">
                    {q}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="text-2xs uppercase text-muted-foreground">Operating System Platform</div>
              <div className="mt-0.5 truncate font-mono text-2xs text-muted-foreground">
                {sys.platform}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
