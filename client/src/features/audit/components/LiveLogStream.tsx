import { useEffect, useRef } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils/cn";
import { formatTime } from "@/lib/utils/format";
import type { LiveLogEntry } from "../types";

interface LiveLogStreamProps {
  logs: LiveLogEntry[];
  className?: string;
  autoScroll?: boolean;
  maxHeight?: string;
}

const LEVEL_STYLES: Record<
  LiveLogEntry["level"],
  { icon: LucideIcon; color: string }
> = {
  info: { icon: Info, color: "text-info" },
  success: { icon: CheckCircle2, color: "text-safe" },
  warn: { icon: AlertTriangle, color: "text-suspicious" },
  error: { icon: AlertCircle, color: "text-critical" },
};

export function LiveLogStream({
  logs,
  className,
  autoScroll = true,
  maxHeight = "20rem",
}: LiveLogStreamProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll || !containerRef.current) return;
    containerRef.current.scrollTop = containerRef.current.scrollHeight;
  }, [logs, autoScroll]);

  return (
    <div className={cn("rounded-md border border-border bg-muted/30", className)}>
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Live Log
        </span>
        <span className="text-2xs tabular-nums text-muted-foreground">
          {logs.length} {logs.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      <div
        ref={containerRef}
        className="overflow-y-auto p-3 font-mono text-xs"
        style={{ maxHeight }}
      >
        {logs.length === 0 ? (
          <p className="py-2 text-center text-muted-foreground">
            Waiting for events...
          </p>
        ) : (
          <ul className="space-y-1">
            {logs.map((log, i) => {
              const styles = LEVEL_STYLES[log.level] ?? LEVEL_STYLES.info;
              const Icon = styles.icon;
              return (
                <li
                  key={`${log.timestamp}-${i}`}
                  className="flex items-start gap-2 leading-relaxed"
                >
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatTime(log.timestamp)}
                  </span>
                  <Icon
                    className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", styles.color)}
                  />
                  <span className="min-w-0 flex-1 break-words text-foreground/90">
                    {log.message}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}