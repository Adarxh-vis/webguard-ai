import { VERDICT_CONFIG } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";
import type { PhishingVerdict } from "@/types/common";

interface VerdictBannerProps {
  verdict: PhishingVerdict;
  score: number;
  flagCount?: number;
  className?: string;
}

const VERDICT_VARIANTS: Record<
  PhishingVerdict,
  { bg: string; border: string; text: string }
> = {
  LEGITIMATE: {
    bg: "bg-safe-bg",
    border: "border-safe-border",
    text: "text-safe",
  },
  SUSPICIOUS: {
    bg: "bg-suspicious-bg",
    border: "border-suspicious-border",
    text: "text-suspicious",
  },
  PHISHING: {
    bg: "bg-malicious-bg",
    border: "border-malicious-border",
    text: "text-malicious",
  },
};

export function VerdictBanner({
  verdict,
  score,
  flagCount = 0,
  className,
}: VerdictBannerProps) {
  const config = VERDICT_CONFIG[verdict];
  const variant = VERDICT_VARIANTS[verdict];
  const Icon = config.icon;

  const description = (() => {
    if (verdict === "PHISHING") {
      return flagCount > 0
        ? `This URL shows ${flagCount} strong phishing indicator${flagCount === 1 ? "" : "s"}. Do not enter credentials.`
        : "This URL has been classified as phishing. Do not enter credentials.";
    }
    if (verdict === "SUSPICIOUS") {
      return flagCount > 0
        ? `This URL shows ${flagCount} suspicious indicator${flagCount === 1 ? "" : "s"}. Proceed with caution.`
        : "This URL has some suspicious characteristics. Proceed with caution.";
    }
    return "No phishing indicators were detected. This URL appears safe.";
  })();

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:gap-4",
        variant.bg,
        variant.border,
        className,
      )}
    >
      <div
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-background/60",
          variant.text,
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={cn("text-base font-bold uppercase tracking-wide", variant.text)}>
            {config.label}
          </h3>
          <span className="rounded-full bg-background/60 px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
            Risk Score: {score}/100
          </span>
        </div>
        <p className="mt-1 text-sm text-foreground/80">{description}</p>
      </div>
    </div>
  );
}