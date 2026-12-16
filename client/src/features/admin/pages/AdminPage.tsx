import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Users,
  Scan,
  Cpu,
  RefreshCw,
  AlertTriangle,
  ScrollText,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/features/auth/store/authStore";
import { adminApi } from "../api";
import type { AdminAuditLogItem, AdminScanItem, AdminStats, AdminUserItem } from "../types";
import { AdminOverviewTab } from "../components/AdminOverviewTab";
import { AdminUsersTab } from "../components/AdminUsersTab";
import { AdminScansTab } from "../components/AdminScansTab";
import { AdminSystemTab } from "../components/AdminSystemTab";
import { AdminAuditLogsTab } from "../components/AdminAuditLogsTab";

type AdminTab = "overview" | "users" | "scans" | "audit-logs" | "system";

export function AdminPage() {
  useDocumentTitle("Admin Console");
  const currentUser = useAuthStore((s) => s.user);

  const [tab, setTab] = useState<AdminTab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [scans, setScans] = useState<AdminScanItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [statsData, usersData, scansData, logsData] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers(),
        adminApi.getScans({ limit: 100 }),
        adminApi.getAuditLogs(100),
      ]);
      setStats(statsData);
      setUsers(usersData);
      setScans(scansData);
      setAuditLogs(logsData);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || "Failed to load administrative telemetry";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="animate-fade-up space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Admin Console
            </h1>
            <Badge className="pill px-2.5 py-0.5 text-2xs font-semibold uppercase tracking-wide">
              Full Access
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Complete platform management: user permissions, global scan inspections, and infrastructure health.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="glow"
            size="lg"
            onClick={loadData}
            disabled={loading}
            className="h-10 gap-2 rounded-full px-5 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="flex items-center gap-3 p-4 text-xs text-rose-400">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div className="flex-1">
              <span className="font-semibold">Access Restriction: </span>
              {error}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={loadData}
              className="border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Navigation Tabs */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as AdminTab)} className="space-y-6">
        <TabsList variant="underline">
          <TabsTrigger variant="underline" value="overview" className="gap-2 text-xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            Cluster Overview
          </TabsTrigger>
          <TabsTrigger variant="underline" value="users" className="gap-2 text-xs">
            <Users className="h-3.5 w-3.5" />
            User Management ({users.length})
          </TabsTrigger>
          <TabsTrigger variant="underline" value="scans" className="gap-2 text-xs">
            <Scan className="h-3.5 w-3.5" />
            Global Scans ({scans.length})
          </TabsTrigger>
          <TabsTrigger variant="underline" value="audit-logs" className="gap-2 text-xs">
            <ScrollText className="h-3.5 w-3.5" />
            Security Audit Logs ({auditLogs.length})
          </TabsTrigger>
          <TabsTrigger variant="underline" value="system" className="gap-2 text-xs">
            <Cpu className="h-3.5 w-3.5" />
            Engine Subsystems
          </TabsTrigger>
        </TabsList>

        {loading && !stats ? (
          <div className="flex h-64 items-center justify-center">
            <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
              <RefreshCw className="h-6 w-6 animate-spin text-primary" />
              <span>Fetching cluster administration data...</span>
            </div>
          </div>
        ) : stats ? (
          <>
            <TabsContent value="overview">
              <AdminOverviewTab stats={stats} onRefresh={loadData} />
            </TabsContent>

            <TabsContent value="users">
              <AdminUsersTab
                users={users}
                onRefresh={loadData}
                currentUserId={currentUser?.id}
              />
            </TabsContent>

            <TabsContent value="scans">
              <AdminScansTab scans={scans} onRefresh={loadData} />
            </TabsContent>

            <TabsContent value="audit-logs">
              <AdminAuditLogsTab logs={auditLogs} />
            </TabsContent>

            <TabsContent value="system">
              <AdminSystemTab system={stats.system_status} />
            </TabsContent>
          </>
        ) : null}
      </Tabs>
    </div>
  );
}
