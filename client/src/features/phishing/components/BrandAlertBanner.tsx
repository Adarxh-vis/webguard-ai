import { ShieldAlert, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface BrandAlertBannerProps {
  brand: string;
  className?: string;
}

export function BrandAlertBanner({ brand, className }: BrandAlertBannerProps) {
  return (
    <div
      className={`rounded-lg border border-red-500/40 bg-red-500/10 p-4 shadow-sm ${className || ""}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-full bg-red-500/20 p-2 text-red-400">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-red-200">
              High-Risk Brand Impersonation Detected
            </h4>
            <Badge variant="destructive" size="sm">
              Target: {brand}
            </Badge>
          </div>
          <p className="text-xs text-red-300/90 leading-relaxed">
            This URL appears to be an unauthorized lookalike/typosquat targeting{" "}
            <span className="font-semibold text-white">{brand}</span>. Phishers use misleading domain
            names to harvest account credentials, personal data, and two-factor authentication codes.
          </p>
        </div>
      </div>
    </div>
  );
}
