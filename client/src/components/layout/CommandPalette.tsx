import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Fish,
  GitCompare,
  Globe2,
  History,
  LayoutDashboard,
  ScanSearch,
  Search,
  Settings,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/config/constants";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useRecentScans } from "@/features/dashboard/hooks/useDashboardMetrics";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PaletteItem {
  id: string;
  label: string;
  hint: string;
  href: string;
  group: "Navigation" | "Recent Scans";
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === "admin";
  const [query, setQuery] = useState("");
  const { data: recent } = useRecentScans(6);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const navItems: PaletteItem[] = [
      {
        id: "nav-dashboard",
        label: "Security Dashboard",
        hint: "Overview, threat trends, and security posture",
        href: ROUTES.home,
        group: "Navigation",
        icon: LayoutDashboard,
      },
      {
        id: "nav-audit",
        label: "New Vulnerability Audit",
        hint: "Scan web apps for headers, TLS, DNS & OWASP issues",
        href: ROUTES.audit,
        group: "Navigation",
        icon: ScanSearch,
      },
      {
        id: "nav-phishing",
        label: "Phishing Inspector",
        hint: "Analyze single or bulk URLs & trace redirects",
        href: ROUTES.phishing,
        group: "Navigation",
        icon: Fish,
      },
      {
        id: "nav-targets",
        label: "Monitored Targets",
        hint: "Asset inventory and domain grades",
        href: ROUTES.targets,
        group: "Navigation",
        icon: Globe2,
      },
      {
        id: "nav-compare",
        label: "Compare Scans (Diff)",
        hint: "Track fixed vs new findings between two scans",
        href: ROUTES.compareScans,
        group: "Navigation",
        icon: GitCompare,
      },
      {
        id: "nav-history",
        label: "Scan History & Reports",
        hint: "Browse all past audits, phishing checks & exports",
        href: ROUTES.history,
        group: "Navigation",
        icon: History,
      },
      {
        id: "nav-settings",
        label: "Settings, API Keys & Webhooks",
        hint: "Manage profile, alerts, CI/CD keys, and preferences",
        href: ROUTES.settings,
        group: "Navigation",
        icon: Settings,
      },
    ];

    if (isAdmin) {
      navItems.push({
        id: "nav-admin",
        label: "Admin Console",
        hint: "Users, global scans, infrastructure & audit logs",
        href: ROUTES.admin,
        group: "Navigation",
        icon: ShieldCheck,
        badge: "ADMIN",
      });
    }

    const scanItems: PaletteItem[] = (recent?.items ?? []).map((s) => ({
      id: `scan-${s.id}`,
      label: s.domain,
      hint: `${s.scan_type} · Score ${s.safety_score}/100 · ${s.status}`,
      href: s.scan_type === "PHISHING" ? ROUTES.phishing : ROUTES.auditResults(s.id),
      group: "Recent Scans",
      icon: s.scan_type === "PHISHING" ? Fish : ScanSearch,
      badge: `${s.safety_score}`,
    }));

    const all = [...navItems, ...scanItems];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.hint.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q),
    );
  }, [isAdmin, query, recent?.items]);

  const handleSelect = (href: string) => {
    onOpenChange(false);
    navigate(href);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 gap-0 max-w-lg overflow-hidden" hideClose>
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <div className="flex items-center border-b border-border px-3.5 py-2.5 gap-2.5">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, scan domain, or run action..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-2xs font-mono text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No matching pages or recent targets found.
            </p>
          ) : (
            items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.href)}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{item.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.hint}</p>
                  </div>
                  {item.badge && (
                    <Badge variant="outline" size="sm" className="text-2xs">
                      {item.badge}
                    </Badge>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
