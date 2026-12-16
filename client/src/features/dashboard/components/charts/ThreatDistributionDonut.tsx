import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCompact } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export interface DonutDatum {
  name: string;
  value: number;
  color: string;
}

interface ThreatDistributionDonutProps {
  data: DonutDatum[];
  loading?: boolean;
  title?: string;
  description?: string;
  className?: string;
}

export function ThreatDistributionDonut({
  data,
  loading = false,
  title = "Threat Distribution",
  description,
  className,
}: ThreatDistributionDonutProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  if (loading) {
    return (
      <Card className={className}>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          {description && <Skeleton className="h-3 w-56" />}
        </CardHeader>
        <CardContent>
          <Skeleton className="mx-auto h-56 w-56 rounded-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-52 w-52 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={62}
                  outerRadius={90}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {data.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0]?.payload as DonutDatum;
                    const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : "0";
                    return (
                      <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md">
                        <p className="font-semibold text-foreground">{item.name}</p>
                        <p className="text-muted-foreground">
                          {formatCompact(item.value)} · {pct}%
                        </p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums">
                {formatCompact(total)}
              </span>
              <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total
              </span>
            </div>
          </div>

          <ul className="flex w-full flex-1 flex-col gap-2.5">
            {data.map((item) => {
              const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : "0";
              return (
                <li
                  key={item.name}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn("h-2.5 w-2.5 shrink-0 rounded-full")}
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate text-muted-foreground">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold tabular-nums">
                      {formatCompact(item.value)}
                    </span>
                    <span className="w-10 text-right text-muted-foreground tabular-nums">
                      {pct}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}