import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/config/constants";
import { cn } from "@/lib/utils/cn";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  fullPage?: boolean;
  className?: string;
  showHomeLink?: boolean;
}

export function ErrorState({
  title = "Something went wrong",
  message = "An unexpected error occurred. Please try again.",
  onRetry,
  fullPage = false,
  className,
  showHomeLink = false,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-lg border border-critical-border bg-critical-bg px-6 py-10 text-center",
        fullPage && "min-h-[60vh] border-0 bg-transparent",
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-critical/10">
        <AlertTriangle className="h-6 w-6 text-critical" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          {message}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <Button size="sm" onClick={onRetry} leftIcon={<RefreshCw />}>
            Try Again
          </Button>
        )}
        {showHomeLink && (
          <Button
            size="sm"
            variant="outline"
            asChild
            leftIcon={<Home />}
          >
            <Link to={ROUTES.home}>Go Home</Link>
          </Button>
        )}
      </div>
    </div>
  );
}