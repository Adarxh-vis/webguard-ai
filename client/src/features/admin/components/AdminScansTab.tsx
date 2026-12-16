import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Scan,
  Search,
  ExternalLink,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Fish,
  Globe,
  Filter,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AdminScanItem } from "../types";
import { adminApi } from "../api";
import { ROUTES } from "@/config/constants";

interface AdminScansTabProps {
  scans: AdminScanItem[];
  onRefresh: () => void;
}

export function AdminScansTab({ scans, onRefresh }: AdminScansTabProps) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [deleteScan, setDeleteScan] = useState<AdminScanItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredScans = scans.filter((s) => {
    const q = search.toLowerCase();
    const matchesQuery =
      s.target_url.toLowerCase().includes(q) ||
      (s.user_email && s.user_email.toLowerCase().includes(q)) ||
      (s.user_name && s.user_name.toLowerCase().includes(q));

    const matchesType = typeFilter === "ALL" || s.scan_type === typeFilter;
    const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;

    return matchesQuery && matchesType && matchesStatus;
  });

  const handleDeleteScan = async () => {
    if (!deleteScan) return;
    try {
      setDeleting(true);
      const res = await adminApi.deleteScan(deleteScan.id);
      toast.success(res.message);
      setDeleteScan(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to delete scan");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search scans by URL or owner email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Type:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1 text-xs"
            >
              <option value="ALL">All Types</option>
              <option value="AUDIT">Vulnerability Audit</option>
              <option value="PHISHING">Phishing Inspection</option>
              <option value="COMPREHENSIVE">Comprehensive</option>
            </select>
          </div>

          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span>Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="RUNNING">Running / Queued</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scans Table */}
      <Card className="border-border/60 bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Global Scans Telemetry</CardTitle>
          <CardDescription className="text-xs">
            Monitor and govern all analysis workloads executed platform-wide
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-border/50 bg-muted/30 text-2xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Target URL</th>
                  <th className="px-4 py-3 font-semibold">Engine</th>
                  <th className="px-4 py-3 font-semibold">Result / Verdict</th>
                  <th className="px-4 py-3 font-semibold">Initiated By</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredScans.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                      No security scans match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredScans.map((scan) => {
                    const isAudit = scan.scan_type === "AUDIT" || scan.scan_type === "COMPREHENSIVE";
                    return (
                      <tr key={scan.id} className="hover:bg-muted/20">
                        {/* URL */}
                        <td className="px-4 py-3 max-w-[260px]">
                          <div className="flex items-center gap-2">
                            <Globe className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate font-mono text-2xs text-foreground" title={scan.target_url}>
                              {scan.target_url}
                            </span>
                          </div>
                        </td>

                        {/* Engine */}
                        <td className="px-4 py-3">
                          {isAudit ? (
                            <Badge variant="outline" className="border-primary/30 text-primary gap-1">
                              <ShieldCheck className="h-3 w-3" /> AUDIT
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-purple-500/30 text-purple-400 gap-1">
                              <Fish className="h-3 w-3" /> PHISHING
                            </Badge>
                          )}
                        </td>

                        {/* Verdict / Score */}
                        <td className="px-4 py-3">
                          {scan.status === "COMPLETED" ? (
                            isAudit ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono text-xs font-bold ${
                                    (scan.score ?? 0) >= 80
                                      ? "text-emerald-400"
                                      : (scan.score ?? 0) >= 50
                                      ? "text-amber-400"
                                      : "text-rose-500"
                                  }`}
                                >
                                  {scan.score ?? "—"}/100
                                </span>
                                <span className="text-2xs text-muted-foreground">
                                  ({scan.findings_count} findings)
                                </span>
                              </div>
                            ) : (
                              <Badge
                                variant="outline"
                                className={`text-2xs ${
                                  scan.verdict === "LEGITIMATE"
                                    ? "border-emerald-500/30 text-emerald-400"
                                    : scan.verdict === "SUSPICIOUS"
                                    ? "border-amber-500/30 text-amber-400"
                                    : "border-rose-500/30 text-rose-500"
                                }`}
                              >
                                {scan.verdict ?? "COMPLETED"}
                              </Badge>
                            )
                          ) : scan.status === "RUNNING" || scan.status === "QUEUED" ? (
                            <Badge variant="secondary" className="animate-pulse text-2xs">
                              {scan.status}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-rose-500/30 text-rose-400 text-2xs">
                              FAILED
                            </Badge>
                          )}
                        </td>

                        {/* User */}
                        <td className="px-4 py-3">
                          <div className="text-xs text-foreground font-medium">
                            {scan.user_name || "System"}
                          </div>
                          <div className="text-2xs text-muted-foreground truncate max-w-[140px]">
                            {scan.user_email || "Anonymous / Automated"}
                          </div>
                        </td>

                        {/* Duration */}
                        <td className="px-4 py-3 text-muted-foreground font-mono text-2xs">
                          {scan.duration_ms ? `${(scan.duration_ms / 1000).toFixed(1)}s` : "—"}
                        </td>

                        {/* Timestamp */}
                        <td className="px-4 py-3 text-muted-foreground text-2xs">
                          {new Date(scan.created_at).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {isAudit && scan.status === "COMPLETED" && (
                              <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-primary hover:text-primary"
                                title="Inspect Results"
                              >
                                <Link to={ROUTES.auditResults(scan.id)}>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteScan(scan)}
                              className="h-7 w-7 text-muted-foreground hover:text-rose-500"
                              title="Delete Scan"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deleteScan} onOpenChange={(open) => !open && setDeleteScan(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-rose-500">
              Purge Scan Record
            </DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to permanently delete scan for <strong>{deleteScan?.target_url}</strong>?
              All findings, raw engine artifacts, and generated reports will be unrecoverable.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 mt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteScan(null)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteScan}
              disabled={deleting}
              className="text-xs"
            >
              {deleting ? "Purging..." : "Confirm Purge"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
