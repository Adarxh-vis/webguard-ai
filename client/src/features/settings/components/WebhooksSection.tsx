import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Code2, Plus, Send, Trash2, Webhook } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/common/EmptyState";
import { CopyButton } from "@/components/common/CopyButton";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import { getErrorMessage } from "@/lib/api/errors";
import { formatRelative } from "@/lib/utils/format";

interface WebhookItem {
  id: string;
  name: string;
  url: string;
  has_secret: boolean;
  events: string[];
  is_active: boolean;
  last_triggered_at: string | null;
  last_status_code: number | null;
  created_at: string;
}

const GITHUB_ACTIONS_YAML = `name: WebGuard AI Security Gate
on:
  push:
    branches: [main]

jobs:
  security-audit:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger WebGuard Audit
        run: |
          SCAN_ID=$(curl -s -X POST "\${{ secrets.WEBGUARD_URL }}/api/v1/scans" \\
            -H "X-API-Key: \${{ secrets.WEBGUARD_API_KEY }}" \\
            -H "Content-Type: application/json" \\
            -d '{"target_url":"https://your-app.com","scan_type":"AUDIT","mode":"comprehensive","authorized":true}' | jq -r '.scan_id')
          echo "Queued scan: $SCAN_ID"
          curl -s -H "X-API-Key: \${{ secrets.WEBGUARD_API_KEY }}" \\
            "\${{ secrets.WEBGUARD_URL }}/api/v1/scans/$SCAN_ID/export?format=sarif" -o webguard.sarif`;

export function WebhooksSection() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");

  const { data: hooks = [], isLoading } = useQuery<WebhookItem[]>({
    queryKey: queryKeys.settings.webhooks(),
    queryFn: () => http.get<WebhookItem[]>(ENDPOINTS.settings.webhooks),
  });

  const createHook = useMutation({
    mutationFn: () =>
      http.post<WebhookItem>(ENDPOINTS.settings.webhooks, {
        name: name.trim(),
        url: url.trim(),
        secret: secret.trim() || null,
        events: ["critical_finding", "phishing_detected", "scan_completed"],
      }),
    onSuccess: () => {
      toast.success("Webhook endpoint added");
      setCreateOpen(false);
      setName("");
      setUrl("");
      setSecret("");
      qc.invalidateQueries({ queryKey: queryKeys.settings.webhooks() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteHook = useMutation({
    mutationFn: (id: string) => http.delete(ENDPOINTS.settings.webhook(id)),
    onSuccess: () => {
      toast.success("Webhook removed");
      qc.invalidateQueries({ queryKey: queryKeys.settings.webhooks() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const testHook = useMutation({
    mutationFn: (id: string) =>
      http.post<{ success: boolean; status_code?: number; error?: string }>(
        ENDPOINTS.settings.webhookTest(id),
        {},
      ),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(`Test alert delivered (HTTP ${res.status_code})`);
      } else {
        toast.error(`Delivery failed${res.status_code ? ` (HTTP ${res.status_code})` : ""}: ${res.error ?? "Check target URL"}`);
      }
      qc.invalidateQueries({ queryKey: queryKeys.settings.webhooks() });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-muted-foreground" />
              Alert Webhooks (Slack, Discord, SIEM)
            </CardTitle>
            <CardDescription>
              Receive signed JSON notifications when critical vulnerabilities or phishing threats are detected.
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Webhook
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-xs text-muted-foreground py-4">Loading webhooks...</p>
          ) : hooks.length === 0 ? (
            <EmptyState
              icon={BellRing}
              title="No alert webhooks configured"
              description="Connect Slack, Discord, Microsoft Teams, or your SIEM webhook to receive real-time threat alerts."
            />
          ) : (
            <ul className="divide-y divide-border">
              {hooks.map((h) => (
                <li key={h.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{h.name}</span>
                      {h.has_secret && (
                        <Badge variant="outline" size="sm">HMAC Signed</Badge>
                      )}
                      {h.last_status_code !== null && (
                        <Badge
                          variant={h.last_status_code >= 200 && h.last_status_code < 300 ? "safe" : "critical"}
                          size="sm"
                        >
                          Last HTTP {h.last_status_code}
                        </Badge>
                      )}
                    </div>
                    <p className="truncate font-mono text-xs text-muted-foreground">{h.url}</p>
                    {h.last_triggered_at && (
                      <p className="text-2xs text-muted-foreground">
                        Last triggered {formatRelative(h.last_triggered_at)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => testHook.mutate(h.id)}
                      disabled={testHook.isPending}
                    >
                      <Send className="mr-1.5 h-3 w-3" />
                      Test
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-critical"
                      onClick={() => deleteHook.mutate(h.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* CI/CD Integration Snippet */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-muted-foreground" />
              CI/CD Pipeline &amp; GitHub Actions (SARIF)
            </CardTitle>
            <CardDescription>
              Automate WebGuard AI audits in your deployment pipeline using an API Key and SARIF 2.1.0 export.
            </CardDescription>
          </div>
          <CopyButton value={GITHUB_ACTIONS_YAML} />
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/40 p-4 font-mono text-xs text-foreground">
            {GITHUB_ACTIONS_YAML}
          </pre>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Webhook Endpoint</DialogTitle>
            <DialogDescription>
              WebGuard AI sends POST requests with Slack/Discord compatible payloads and optional HMAC-SHA256 signatures.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createHook.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Friendly Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Security Ops Slack"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Payload URL</label>
              <Input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Signing Secret (Optional)</label>
              <Input
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Used for X-WebGuard-Signature HMAC verification"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={createHook.isPending}>
                Save Webhook
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
