import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SEVERITY_CONFIG } from "@/lib/utils/severity";
import type { FindingSeverity } from "@/types/common";

export interface SeverityBarDatum {
  severity: FindingSeverity;
  count: number;
}

interface SeverityBreakdownBarProps {
  data: SeverityBarDatum[];
  loading?: boolean;
  title?: string;
  description?: string;
  className?: string;
}

const SEVERITY_ORDER: FindingSeverity[] = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
];

export function SeverityBreakdownBar({
  data,
  loading = false,
  title = "Severity Breakdown",
  description,
  className,
}: SeverityBreakdownBarProps) {
  if (loading) {
    return (
      <Card className={className}>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-56 w-full" />
        </CardContent>
      </Card>
    );
  }

  const normalized = SEVERITY_ORDER.map((sev) => {
    const found = data.find((d) => d.severity === sev);
    return {
      severity: sev,
      count: found?.count ?? 0,
      color: SEVERITY_CONFIG[sev].color,
      label: SEVERITY_CONFIG[sev].label,
    };
  });

  const hasData = normalized.some((d) => d.count > 0);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            No findings to display
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={normalized}
                layout="vertical"
                margin={{ top: 4, right: 24, bottom: 4, left: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  width={70}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0]?.payload as (typeof normalized)[number];
                    return (
                      <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                        <p className="font-semibold text-foreground">
                          {item.label}
                        </p>
                        <p className="text-muted-foreground">
                          {item.count} finding{item.count === 1 ? "" : "s"}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                  {normalized.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}