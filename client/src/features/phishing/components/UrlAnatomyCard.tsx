import { AlertCircle, Code, Globe, HelpCircle, Network } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface UrlAnatomyProps {
  anatomy?: {
    scheme?: string;
    subdomain?: string | null;
    domain?: string | null;
    suffix?: string | null;
    registered_domain?: string | null;
    path?: string;
    query?: string | null;
    suspicious_components?: string[];
  } | null;
  dnsIntel?: {
    resolved_ips?: string[];
    has_dns_resolution?: boolean;
    ip_count?: number;
  } | null;
}

export function UrlAnatomyCard({ anatomy, dnsIntel }: UrlAnatomyProps) {
  if (!anatomy) return null;

  const suspicious = new Set(anatomy.suspicious_components || []);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Network className="h-4 w-4 text-primary" />
            URL Anatomy & Structure
          </CardTitle>
          <span className="text-2xs text-muted-foreground font-mono">
            {anatomy.scheme}://{anatomy.registered_domain}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Interactive Segment Visualizer */}
        <div className="flex flex-wrap items-center gap-1 rounded-md bg-muted/60 p-2.5 font-mono text-xs overflow-x-auto border border-border">
          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-400 font-semibold" title="Scheme / Protocol">
            {anatomy.scheme}://
          </span>
          {anatomy.subdomain && (
            <span
              className={`rounded px-1.5 py-0.5 ${
                suspicious.has("subdomain")
                  ? "bg-red-500/20 text-red-400 font-bold underline"
                  : "bg-purple-500/10 text-purple-400"
              }`}
              title="Subdomain"
            >
              {anatomy.subdomain}.
            </span>
          )}
          <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-blue-300 font-bold" title="Main Domain">
            {anatomy.domain}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 ${
              suspicious.has("suffix")
                ? "bg-amber-500/20 text-amber-300 font-bold"
                : "bg-slate-500/20 text-slate-300"
            }`}
            title="Top-Level Domain (TLD)"
          >
            .{anatomy.suffix}
          </span>
          {anatomy.path && anatomy.path !== "/" && (
            <span
              className={`rounded px-1.5 py-0.5 ${
                suspicious.has("path")
                  ? "bg-amber-500/15 text-amber-300"
                  : "text-muted-foreground"
              }`}
              title="Path"
            >
              {anatomy.path}
            </span>
          )}
          {anatomy.query && (
            <span
              className={`rounded px-1.5 py-0.5 max-w-xs truncate ${
                suspicious.has("query")
                  ? "bg-red-500/15 text-red-300 font-bold"
                  : "text-muted-foreground"
              }`}
              title="Query Parameters"
            >
              ?{anatomy.query}
            </span>
          )}
        </div>

        {/* Detailed Breakdown Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
          <div className="flex items-center justify-between rounded border border-border/60 bg-muted/20 px-3 py-2">
            <span className="text-muted-foreground">Registered Domain</span>
            <span className="font-mono font-medium text-foreground">
              {anatomy.registered_domain || "—"}
            </span>
          </div>

          <div className="flex items-center justify-between rounded border border-border/60 bg-muted/20 px-3 py-2">
            <span className="text-muted-foreground">Subdomain Masking</span>
            <span className="font-mono font-medium">
              {anatomy.subdomain ? (
                suspicious.has("subdomain") ? (
                  <Badge variant="destructive" size="sm">Suspicious</Badge>
                ) : (
                  <span className="text-foreground">{anatomy.subdomain}</span>
                )
              ) : (
                <span className="text-muted-foreground">None</span>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between rounded border border-border/60 bg-muted/20 px-3 py-2">
            <span className="text-muted-foreground">TLD Reputation</span>
            <span className="font-mono font-medium">
              {suspicious.has("suffix") ? (
                <Badge variant="warning" size="sm">High Abuse TLD (.{anatomy.suffix})</Badge>
              ) : (
                <span className="text-foreground">Standard (.{anatomy.suffix})</span>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between rounded border border-border/60 bg-muted/20 px-3 py-2">
            <span className="text-muted-foreground">DNS IP Resolution</span>
            <span className="font-mono text-xs">
              {dnsIntel?.resolved_ips && dnsIntel.resolved_ips.length > 0 ? (
                <span className="text-emerald-400 font-medium">
                  {dnsIntel.resolved_ips.join(", ")}
                </span>
              ) : (
                <span className="text-amber-400">No active A-record</span>
              )}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
