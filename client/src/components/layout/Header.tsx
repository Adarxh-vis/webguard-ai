import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Menu,
  Bell,
  User,
  LogOut,
  Settings as SettingsIcon,
  Search,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { ROUTES } from "@/config/constants";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import { formatRelative } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface NotificationItem {
  id: string;
  severity: string;
  title: string;
  message: string;
  href: string;
  created_at: string;
}

interface NotificationsResponse {
  items: NotificationItem[];
  unread_count: number;
}

interface HeaderProps {
  onMenuClick: () => void;
  onOpenCommandPalette?: () => void;
  user?: {
    name: string;
    email: string;
    initials: string;
  };
  onLogout?: () => void;
}

export function Header({
  onMenuClick,
  onOpenCommandPalette,
  user,
  onLogout,
}: HeaderProps) {
  const navigate = useNavigate();
  const [readIds, setReadIds] = useState<string[]>([]);

  const { data: notifData } = useQuery<NotificationsResponse>({
    queryKey: queryKeys.dashboard.notifications(),
    queryFn: () => http.get<NotificationsResponse>(ENDPOINTS.dashboard.notifications),
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const items = notifData?.items ?? [];
  const unreadItems = items.filter(
    (item) =>
      !readIds.includes(item.id) &&
      (item.severity === "critical" || item.severity === "high" || item.severity === "warning"),
  );
  const badgeCount = unreadItems.length;

  const markAllRead = () => {
    setReadIds(items.map((i) => i.id));
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-lg sm:px-6",
      )}
    >
      {/* Mobile menu trigger */}
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onMenuClick}
        className="lg:hidden"
        aria-label="Open menu"
      >
        <Menu />
      </Button>

      {/* Command Palette Trigger */}
      {onOpenCommandPalette && (
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="liquid-glass liquid-glass-hover hidden sm:flex h-10 w-80 md:w-96 items-center gap-2.5 rounded-full px-4 text-sm text-muted-foreground hover:text-foreground"
        >
          <Search className="h-4 w-4 text-primary" />
          <span className="flex-1 truncate text-left">
            Quick jump or search...
          </span>
          <kbd className="rounded-full border border-border/80 bg-background/80 px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground/80">
            Ctrl K
          </kbd>
        </button>
      )}

      <div className="flex-1" />

      {/* Mobile Command Palette Button */}
      {onOpenCommandPalette && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenCommandPalette}
          className="sm:hidden text-muted-foreground"
          aria-label="Search"
        >
          <Search />
        </Button>
      )}

      {/* Notifications Popover */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative text-muted-foreground hover:text-foreground"
            aria-label="Notifications"
          >
            <Bell />
            {badgeCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-critical px-1 text-2xs font-bold text-critical-foreground">
                {badgeCount > 9 ? "9+" : badgeCount}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <DropdownMenuLabel className="flex items-center justify-between">
            <span>Security Alerts</span>
            {items.length > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-2xs font-medium text-primary hover:underline"
              >
                Mark all read
              </button>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {items.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No security notifications yet.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto">
              {items.slice(0, 8).map((n) => {
                const Icon =
                  n.severity === "critical"
                    ? ShieldAlert
                    : n.severity === "high" || n.severity === "warning"
                      ? AlertTriangle
                      : CheckCircle2;
                const iconColor =
                  n.severity === "critical"
                    ? "text-critical"
                    : n.severity === "high" || n.severity === "warning"
                      ? "text-suspicious"
                      : "text-safe";

                return (
                  <DropdownMenuItem
                    key={n.id}
                    onClick={() => {
                      setReadIds((prev) => (prev.includes(n.id) ? prev : [...prev, n.id]));
                      navigate(n.href);
                    }}
                    className="flex items-start gap-2.5 py-2.5 cursor-pointer"
                  >
                    <Icon className={cn("h-4 w-4 shrink-0 mt-0.5", iconColor)} />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {n.title}
                      </p>
                      <p className="line-clamp-2 text-2xs text-muted-foreground">
                        {n.message}
                      </p>
                      <p className="text-[10px] text-muted-foreground/75">
                        {formatRelative(n.created_at)}
                      </p>
                    </div>
                  </DropdownMenuItem>
                );
              })}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Theme toggle */}
      <ThemeToggle />

      {/* User menu */}
      {user && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              aria-label="User menu"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {user.initials}
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to={ROUTES.settings}>
                <User />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={ROUTES.settings}>
                <SettingsIcon />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={onLogout}>
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </header>
  );
}
