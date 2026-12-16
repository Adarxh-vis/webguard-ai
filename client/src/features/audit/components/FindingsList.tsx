import { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { SeverityFilter } from "./SeverityFilter";
import { FindingCard } from "./FindingCard";
import { countBySeverity, sortBySeverity } from "@/lib/utils/severity";
import type { Finding, FindingSeverity } from "@/lib/schemas/finding.schema";

interface FindingsListProps {
  findings: Finding[];
  className?: string;
}

export function FindingsList({ findings, className }: FindingsListProps) {
  const [filter, setFilter] = useState<FindingSeverity | "ALL">("ALL");

  const counts = useMemo(() => countBySeverity(findings), [findings]);

  const filtered = useMemo(() => {
    const base = filter === "ALL" ? findings : findings.filter((f) => f.severity === filter);
    return sortBySeverity(base);
  }, [findings, filter]);

  if (findings.length === 0) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="No vulnerabilities detected"
        description="This target passed all security checks. Excellent configuration!"
        className={className}
      />
    );
  }

  return (
    <div className={className}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SeverityFilter
          selected={filter}
          onChange={setFilter}
          counts={counts}
        />
        <span className="text-xs text-muted-foreground">
          Showing{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {filtered.length}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {findings.length}
          </span>
        </span>
      </div>

      <div className="space-y-3">
        {filtered.map((finding) => (
          <FindingCard key={finding.id} finding={finding} />
        ))}
      </div>
    </div>
  );
}