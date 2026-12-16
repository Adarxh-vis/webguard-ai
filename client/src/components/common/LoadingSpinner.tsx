import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils/cn";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  label?: string;
}

const SIZE_MAP = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
  xl: "h-12 w-12",
} as const;

export function LoadingSpinner({
  size = "md",
  className,
  label,
}: LoadingSpinnerProps) {
  return (
    <div
      className={cn("inline-flex items-center gap-2", className)}
      role="status"
      aria-live="polite"
    >
      <Loader2
        className={cn("animate-spin text-muted-foreground", SIZE_MAP[size])}
      />
      {label && <span className="text-sm text-muted-foreground">{label}</span>}
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function FullPageLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center">
      <LoadingSpinner size="lg" label={label} />
    </div>
  );
}

export function InlineLoader({ label }: { label?: string }) {
  return <LoadingSpinner size="sm" label={label} />;
}

export function ButtonLoader() {
  return <Loader2 className="h-4 w-4 animate-spin" />;
}