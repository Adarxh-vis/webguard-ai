import { ArrowRight, GitFork, Globe } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { RedirectHop } from "@/lib/schemas/phishing.schema";
import { cn } from "@/lib/utils/cn";

interface RedirectChainCardProps {
  hops?: RedirectHop[] | null;
}

export function RedirectChainCard({ hops }: RedirectChainCardProps) {
  if (!hops || hops.length === 0) return null;

  const hasRedirects = hops.length > 1;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <GitFork className="h-4 w-4 text-primary" />
            HTTP Redirect Chain Trace
          </CardTitle>
          <Badge variant={hasRedirects ? "suspicious" : "outline"} size="sm">
            {hops.length} {hops.length === 1 ? "Hop (Direct)" : "Hops"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {hops.map((hop, idx) => {
            const isRedirect =
              hop.status_code !== null &&
              hop.status_code !== undefined &&
              hop.status_code >= 300 &&
              hop.status_code < 400;

            return (
              <div
                key={`${hop.hop}-${hop.url}`}
                className={cn(
                  "flex items-center gap-3 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs",
                  idx === hops.length - 1 && "border-primary/30 bg-primary/5",
                )}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-2xs font-semibold">
                  {hop.hop}
                </span>
                <Globe className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="min-w-0 flex-1 truncate font-mono text-foreground">
                  {hop.url}
                </span>
                {hop.status_code ? (
                  <Badge
                    variant={isRedirect ? "suspicious" : hop.status_code < 400 ? "safe" : "outline"}
                    size="sm"
                    className="font-mono"
                  >
                    HTTP {hop.status_code}
                  </Badge>
                ) : (
                  <Badge variant="outline" size="sm">
                    Unreachable
                  </Badge>
                )}
                {idx < hops.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
