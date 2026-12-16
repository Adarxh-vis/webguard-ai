import { useState } from "react";
import { ShieldAlert, CheckCircle2, AlertTriangle, ScrollText } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/common/SearchInput";
import type { AdminAuditLogItem } from "../types";
import { formatDateTime } from "@/lib/utils/format";

interface AdminAuditLogsTabProps {
  logs: AdminAuditLogItem[];
}

export function AdminAuditLogsTab({ logs }: AdminAuditLogsTabProps) {
  const [search, setSearch] = useState("");

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.event_type.toLowerCase().includes(q) ||
      (l.user_email || "").toLowerCase().includes(q) ||
      (l.ip_address || "").toLowerCase().includes(q)
    );
  });

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-primary" />
            Security Audit Log ({filtered.length})
          </CardTitle>
          <CardDescription className="text-xs">
            Immutable record of authentication attempts, password resets, API key operations, and admin changes.
          </CardDescription>
        </div>
        <div className="w-full sm:w-64">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter by event, email, or IP..."
          />
        </div>
      </CardHeader>

      <CardContent>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No matching audit log events recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-2xs uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Actor</th>
                  <th className="py-2 pr-4">IP Address</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => {
                  const Icon =
                    item.status === "FAILURE"
                      ? ShieldAlert
                      : item.status === "WARNING"
                        ? AlertTriangle
                        : CheckCircle2;
                  const badgeVar =
                    item.status === "FAILURE"
                      ? "critical"
                      : item.status === "WARNING"
                        ? "suspicious"
                        : "safe";
                  return (
                    <tr key={item.id} className="hover:bg-muted/30">
                      <td className="py-2.5 pr-4 whitespace-nowrap text-muted-foreground">
                        {formatDateTime(item.created_at)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-foreground">
                        {item.event_type}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant={badgeVar} size="sm">
                          <Icon className="h-3 w-3" />
                          {item.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 font-mono">
                        {item.user_email ?? "anonymous"}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                        {item.ip_address ?? "—"}
                      </td>
                      <td className="py-2.5 font-mono text-2xs text-muted-foreground max-w-xs truncate">
                        {item.details ? JSON.stringify(item.details) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
