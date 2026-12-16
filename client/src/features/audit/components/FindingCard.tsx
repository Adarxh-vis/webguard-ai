import { useState } from "react";
import { ChevronDown, Code, Copy, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SEVERITY_CONFIG } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import { useClipboard } from "@/hooks/useClipboard";
import { getRemediationSnippets } from "@/lib/utils/remediation";
import type { Finding } from "@/lib/schemas/finding.schema";

interface FindingCardProps {
  finding: Finding;
  className?: string;
}

export function FindingCard({ finding, className }: FindingCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [activeSnippetIndex, setActiveSnippetIndex] = useState(0);
  const config = SEVERITY_CONFIG[finding.severity];
  const Icon = config.icon;
  const { copied, copy } = useClipboard();

  const snippets = getRemediationSnippets(finding);
  const currentSnippet = snippets[activeSnippetIndex] ?? snippets[0] ?? {
    language: "text",
    label: "Guidance",
    code: finding.remediation,
  };

  const handleCopyRemediation = () => {
    copy(currentSnippet.code);
  };

  return (
    <Card
      className={cn("overflow-hidden border-l-4", className)}
      style={{ borderLeftColor: config.color }}
    >
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  finding.severity === "CRITICAL"
                    ? "critical"
                    : finding.severity === "HIGH"
                      ? "high"
                      : finding.severity === "MEDIUM"
                        ? "medium"
                        : finding.severity === "LOW"
                          ? "low"
                          : "info"
                }
                size="sm"
                icon={<Icon className="h-3 w-3" />}
              >
                {config.label}
              </Badge>

              {finding.cwe_id && (
                <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground">
                  {finding.cwe_id}
                </span>
              )}

              <span className="text-2xs uppercase tracking-wide text-muted-foreground">
                {finding.category.replace(/_/g, " ")}
              </span>
            </div>

            <h3 className="text-base font-semibold leading-tight">
              {finding.title}
            </h3>

            <p className="truncate font-mono text-xs text-muted-foreground">
              {finding.affected_item}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <p className="text-sm leading-relaxed text-foreground/90">
          {finding.description}
        </p>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                Fix Snippet:
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {snippets.map((snip, idx) => (
                  <button
                    key={snip.label}
                    type="button"
                    onClick={() => setActiveSnippetIndex(idx)}
                    className={cn(
                      "rounded px-2 py-0.5 text-2xs font-medium transition-colors",
                      activeSnippetIndex === idx
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {snip.label}
                  </button>
                ))}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopyRemediation}
              className="h-6 px-2 text-2xs"
            >
              <Copy className="mr-1 h-3 w-3" />
              {copied ? "Copied" : `Copy ${currentSnippet.label}`}
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-muted/60 p-3 font-mono text-xs leading-relaxed text-emerald-300">
            <code>{currentSnippet.code}</code>
          </pre>
        </div>

        {finding.raw_evidence && (
          <div className="space-y-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded((v) => !v)}
              className="h-7 px-2 text-xs"
            >
              <ChevronDown
                className={cn(
                  "mr-1 h-3.5 w-3.5 transition-transform",
                  expanded && "rotate-180",
                )}
              />
              {expanded ? "Hide" : "Show"} Evidence
            </Button>
            {expanded && (
              <pre className="overflow-x-auto rounded-md border border-border bg-muted/50 p-3 font-mono text-xs leading-relaxed">
                <code>{finding.raw_evidence}</code>
              </pre>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}