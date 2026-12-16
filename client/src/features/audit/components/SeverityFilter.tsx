import { SEVERITY_CONFIG } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import type { FindingSeverity } from "@/types/common";
import type { FindingCounts } from "@/lib/schemas/finding.schema";

interface SeverityFilterProps {
  selected: FindingSeverity | "ALL";
  onChange: (severity: FindingSeverity | "ALL") => void;
  counts: FindingCounts;
  className?: string;
}

const SEVERITY_ORDER: FindingSeverity[] = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
];

export function SeverityFilter({
  selected,
  onChange,
  counts,
  className,
}: SeverityFilterProps) {
  const total = SEVERITY_ORDER.reduce((sum, sev) => sum + counts[sev], 0);

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <FilterChip
        label="All"
        count={total}
        active={selected === "ALL"}
        onClick={() => onChange("ALL")}
      />

      {SEVERITY_ORDER.map((severity) => {
        const config = SEVERITY_CONFIG[severity];
        const count = counts[severity];
        const active = selected === severity;

        return (
          <FilterChip
            key={severity}
            label={config.label}
            count={count}
            active={active}
            onClick={() => onChange(severity)}
            className={cn(
              active && `${config.border} ${config.bg} ${config.text}`,
            )}
            disabled={count === 0}
          />
        );
      })}
    </div>
  );
}

function FilterChip({
  label,
  count,
  active,
  onClick,
  className,
  disabled,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-40",
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
        className,
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-2xs font-bold tabular-nums",
          active ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        {count}
      </span>
    </button>
  );
}