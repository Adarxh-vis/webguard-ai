import { AlertCircle, AlertTriangle, Info, ShieldAlert } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import type { HeuristicFlag } from "@/lib/schemas/phishing.schema";

interface HeuristicFlagsProps {
  flags: HeuristicFlag[];
  className?: string;
}

const SEVERITY_STYLES: Record<
  HeuristicFlag["severity"],
  { icon: typeof Info; bg: string; text: string; border: string }
> = {
  critical: {
    icon: ShieldAlert,
    bg: "bg-critical-bg",
    text: "text-critical",
    border: "border-critical-border",
  },
  high: {
    icon: AlertTriangle,
    bg: "bg-high-bg",
    text: "text-high",
    border: "border-high-border",
  },
  medium: {
    icon: AlertTriangle,
    bg: "bg-medium-bg",
    text: "text-medium",
    border: "border-medium-border",
  },
  low: {
    icon: AlertCircle,
    bg: "bg-low-bg",
    text: "text-low",
    border: "border-low-border",
  },
  info: {
    icon: Info,
    bg: "bg-info-bg",
    text: "text-info",
    border: "border-info-border",
  },
};

export function HeuristicFlags({ flags, className }: HeuristicFlagsProps) {
  if (!flags.length) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Heuristic Flags</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-safe-border bg-safe-bg p-3 text-sm text-safe">
            No suspicious patterns detected in this URL.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Heuristic Flags
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            {flags.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {flags.map((flag, i) => {
          const styles = SEVERITY_STYLES[flag.severity] ?? SEVERITY_STYLES.info;
          const Icon = styles.icon;

          return (
            <div
              key={`${flag.code}-${i}`}
              className={cn(
                "flex items-start gap-3 rounded-md border p-3",
                styles.border,
                styles.bg,
              )}
            >
              <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", styles.text)} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{flag.label}</p>
                <p className="mt-0.5 text-xs text-foreground/70">
                  {flag.description}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wide",
                  styles.bg,
                  styles.text,
                )}
              >
                {flag.severity}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}