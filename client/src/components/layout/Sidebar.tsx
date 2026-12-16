import { NavLink, Link } from "react-router-dom";
import { Shield, ShieldCheck, ShieldAlert, Activity, Crown, Zap } from "lucide-react";

import { APP, ROUTES } from "@/config/constants";
import { navSections } from "@/config/navigation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { PLAN_LIMITS, usePlanStore } from "@/features/billing/store/planStore";
import { useDashboardMetrics } from "@/features/dashboard/hooks/useDashboardMetrics";
import { useHealthCheck } from "@/lib/api/useHealthCheck";
import { cn } from "@/lib/utils/cn";

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const health = useHealthCheck();
  const user = useAuthStore((s) => s.user);
  const { tier, openPaywall } = usePlanStore();
  const { data: metrics } = useDashboardMetrics();
  const isAdmin = user?.role === "admin";
  const planInfo = PLAN_LIMITS[tier];
  const usedScans = metrics?.total_scans ?? 0;
  const quotaPct = Math.min(100, Math.round((usedScans / planInfo.scansPerMonth) * 100));

  const visibleSections = navSections
    .filter((section) => !section.adminOnly || isAdmin)
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.adminOnly || isAdmin),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <aside
      className={cn(
        "flex h-full w-64 flex-col border-r border-sidebar-border/60 bg-sidebar-background/80 text-sidebar-foreground backdrop-blur-xl",
      )}
    >
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Shield className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight">
            {APP.name}
          </p>
          <p className="truncate text-2xs text-muted-foreground">
            {APP.tagline}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {visibleSections.map((section, si) => (
          <div key={si} className={cn(si > 0 && "mt-6")}>
            {section.title && (
              <p className="mb-2 px-3 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                {section.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <NavLink
                      to={item.href}
                      end={item.exact}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-sidebar-accent text-sidebar-accent-foreground"
                            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0 transition-colors",
                              isActive && "text-primary",
                            )}
                          />
                          <span className="truncate">{item.title}</span>
                          {item.badge && (
                            <span className="ml-auto rounded-full bg-primary/10 px-1.5 py-0.5 text-2xs font-medium text-primary">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Plan Quota & Upgrade */}
      <div className="shrink-0 border-t border-sidebar-border px-4 pt-3 pb-2 space-y-2">
        <div className="rounded-md border border-sidebar-border bg-sidebar-accent/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between text-2xs">
            <span className="font-semibold text-foreground flex items-center gap-1">
              <Crown className="h-3 w-3 text-primary" />
              {planInfo.name}
            </span>
            <Link
              to={ROUTES.pricing}
              onClick={onNavigate}
              className="text-primary hover:underline font-medium"
            >
              Plans
            </Link>
          </div>
          {tier === "starter" && (
            <>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>Monthly Scans</span>
                  <span className="font-mono">{usedScans} / {planInfo.scansPerMonth}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => openPaywall("Pro Security")}
                className="flex w-full items-center justify-center gap-1.5 rounded bg-primary/15 py-1.5 text-2xs font-semibold text-primary hover:bg-primary/25 transition-colors"
              >
                <Zap className="h-3 w-3" />
                Upgrade to Pro
              </button>
            </>
          )}
        </div>
      </div>

      {/* Backend Health */}
      <div className="shrink-0 px-4 pb-4 pt-1">
        <div className="flex items-center gap-2.5 rounded-md bg-sidebar-accent/50 px-3 py-2.5">
          <StatusDot status={health.status} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
              Backend
            </p>
            <p className="truncate text-xs font-medium capitalize">
              {health.label}
            </p>
          </div>
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      </div>
    </aside>
  );
}

function StatusDot({ status }: { status: "ok" | "degraded" | "down" | "unknown" }) {
  const colors: Record<typeof status, string> = {
    ok: "bg-safe",
    degraded: "bg-suspicious",
    down: "bg-critical",
    unknown: "bg-muted-foreground",
  };
  const Icon =
    status === "ok" ? ShieldCheck : status === "degraded" ? ShieldAlert : ShieldAlert;

  return (
    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-background">
      <Icon
        className={cn(
          "h-3.5 w-3.5",
          status === "ok" && "text-safe",
          status === "degraded" && "text-suspicious",
          (status === "down" || status === "unknown") && "text-muted-foreground",
        )}
      />
      <span
        className={cn(
          "absolute right-0 top-0 h-2 w-2 rounded-full ring-2 ring-sidebar-background",
          colors[status],
          status !== "unknown" && status !== "down" && "animate-pulse",
        )}
      />
    </span>
  );
}