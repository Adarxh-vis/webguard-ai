import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";

import { getRiskColor, getRiskLabel } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";

interface RiskMeterProps {
  score: number;
  size?: number;
  className?: string;
}

const COLOR_MAP: Record<string, string> = {
  "text-safe": "#16a34a",
  "text-suspicious": "#eab308",
  "text-malicious": "#dc2626",
};

export function RiskMeter({ score, size = 200, className }: RiskMeterProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const colorClass = getRiskColor(clamped);
  const color = COLOR_MAP[colorClass] ?? "#64748b";
  const label = getRiskLabel(clamped);

  const data = [{ name: "risk", value: clamped, fill: color }];

  return (
    <div
      className={cn("relative flex flex-col items-center", className)}
      style={{ width: size, height: size }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          data={data}
          innerRadius="70%"
          outerRadius="100%"
          startAngle={90}
          endAngle={-270}
          barSize={14}
        >
          <PolarAngleAxis
            type="number"
            domain={[0, 100]}
            angleAxisId={0}
            tick={false}
          />
          <RadialBar
            dataKey="value"
            cornerRadius={999}
            background={{ fill: "hsl(var(--muted))" }}
            className="drop-shadow-sm"
          />
        </RadialBarChart>
      </ResponsiveContainer>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn("text-4xl font-bold tabular-nums", colorClass)}>
          {Math.round(clamped)}
        </span>
        <span className="mt-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
          Risk Score
        </span>
        <span className={cn("mt-2 text-xs font-medium", colorClass)}>{label}</span>
      </div>
    </div>
  );
}