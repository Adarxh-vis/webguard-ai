import { Compass, Home, Search, ShieldAlert } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="relative">
        <div className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-primary/20" />
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShieldAlert className="h-8 w-8" />
        </div>
      </div>

      <div className="space-y-2">
        <p className="font-mono text-6xl font-bold tracking-tight text-muted-foreground">
          404
        </p>
        <h1 className="text-2xl font-bold">Page not found</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          We couldn&apos;t find{" "}
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
            {location.pathname}
          </code>
          . It may have been moved, deleted, or never existed.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => navigate(-1)} variant="outline">
          <Compass className="mr-2 h-3.5 w-3.5" />
          Go Back
        </Button>
        <Button asChild>
          <Link to={ROUTES.home}>
            <Home className="mr-2 h-3.5 w-3.5" />
            Dashboard
          </Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link to={ROUTES.phishing}>
            <Search className="mr-2 h-3.5 w-3.5" />
            Analyze a URL
          </Link>
        </Button>
      </div>
    </div>
  );
}