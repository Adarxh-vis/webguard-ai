import { Check, Circle, Loader2, X } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils/cn";
import type { AuditStageState } from "../types";

interface ScanProgressStepperProps {
  stages: AuditStageState[];
  progress: number;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
  className?: string;
}

export function ScanProgressStepper({
  stages,
  progress,
  status,
  className,
}: ScanProgressStepperProps) {
  const progressVariant =
    status === "FAILED"
      ? "danger"
      : status === "COMPLETED"
        ? "success"
        : "default";

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Progress
        </span>
        <span className="text-xs font-semibold tabular-nums">{progress}%</span>
      </div>

      <Progress
        value={progress}
        variant={progressVariant}
        indeterminate={status === "RUNNING" && progress === 0}
      />

      <ol className="space-y-1">
        {stages.map((stage) => (
          <li
            key={stage.key}
            className={cn(
              "flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors",
              stage.status === "active" && "bg-primary/5",
              stage.status === "failed" && "bg-critical-bg",
            )}
          >
            <StageIcon status={stage.status} />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate text-sm font-medium",
                  stage.status === "pending" && "text-muted-foreground",
                  stage.status === "active" && "text-foreground",
                  stage.status === "done" && "text-muted-foreground",
                  stage.status === "failed" && "text-critical",
                )}
              >
                {stage.label}
              </p>
              {stage.message && (
                <p className="truncate text-xs text-muted-foreground">
                  {stage.message}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StageIcon({ status }: { status: AuditStageState["status"] }) {
  if (status === "done") {
    return (
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-safe-bg text-safe">
        <Check className="h-3 w-3" strokeWidth={3} />
      </div>
    );
  }

  if (status === "active") {
    return (
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Loader2 className="h-3 w-3 animate-spin" strokeWidth={3} />
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-critical-bg text-critical">
        <X className="h-3 w-3" strokeWidth={3} />
      </div>
    );
  }

  return (
    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
      <Circle className="h-2 w-2 fill-current" />
    </div>
  );
}