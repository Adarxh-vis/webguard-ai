import { Bell, Eye, Monitor, Moon, Palette, Sun } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { THEME } from "@/config/constants";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { cn } from "@/lib/utils/cn";
import type { Theme } from "@/types/common";

interface Preferences {
  emailNotifications: boolean;
  scanCompleteAlerts: boolean;
  weeklyDigest: boolean;
  compactMode: boolean;
}

const DEFAULT_PREFERENCES: Preferences = {
  emailNotifications: true,
  scanCompleteAlerts: true,
  weeklyDigest: false,
  compactMode: false,
};

const PREFERENCES_KEY = "webguard-preferences";

export function PreferencesSection() {
  const [theme, setTheme] = useLocalStorage<Theme>(
    THEME.storageKey,
    THEME.default,
  );
  const [preferences, setPreferences] = useLocalStorage<Preferences>(
    PREFERENCES_KEY,
    DEFAULT_PREFERENCES,
  );

  const updatePreference = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-muted-foreground" />
            Appearance
          </CardTitle>
          <CardDescription>
            Customize how WebGuard AI looks on your device
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-3">
            <p className="text-sm font-medium">Theme</p>
            <div className="grid grid-cols-3 gap-2">
              <ThemeOption
                value="light"
                current={theme}
                onSelect={setTheme}
                icon={Sun}
                label="Light"
              />
              <ThemeOption
                value="dark"
                current={theme}
                onSelect={setTheme}
                icon={Moon}
                label="Dark"
              />
              <ThemeOption
                value="system"
                current={theme}
                onSelect={setTheme}
                icon={Monitor}
                label="System"
              />
            </div>
          </div>

          <Separator />

          <PreferenceRow
            icon={Eye}
            title="Compact mode"
            description="Reduce spacing for denser information display"
            checked={preferences.compactMode}
            onChange={(v) => updatePreference("compactMode", v)}
          />
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            Notifications
          </CardTitle>
          <CardDescription>
            Control which alerts you receive
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <PreferenceRow
            title="Email notifications"
            description="Receive important updates via email"
            checked={preferences.emailNotifications}
            onChange={(v) => updatePreference("emailNotifications", v)}
          />
          <Separator />
          <PreferenceRow
            title="Scan completion alerts"
            description="Notify when long-running scans finish"
            checked={preferences.scanCompleteAlerts}
            onChange={(v) => updatePreference("scanCompleteAlerts", v)}
          />
          <Separator />
          <PreferenceRow
            title="Weekly security digest"
            description="Summary of your scans and threats each Monday"
            checked={preferences.weeklyDigest}
            onChange={(v) => updatePreference("weeklyDigest", v)}
          />
        </CardContent>
      </Card>

      {/* Data & Privacy */}
      <Card>
        <CardHeader>
          <CardTitle>Data & Privacy</CardTitle>
          <CardDescription>
            Manage your scan history and personal data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div>
              <p className="text-sm font-medium">Export all data</p>
              <p className="text-xs text-muted-foreground">
                Download everything as a JSON archive
              </p>
            </div>
            <Button variant="outline" size="sm">
              Export
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md border border-critical-border bg-critical-bg/30 p-3">
            <div>
              <p className="text-sm font-medium text-critical">
                Delete account
              </p>
              <p className="text-xs text-muted-foreground">
                Permanently remove your account and all data
              </p>
            </div>
            <Button variant="destructive" size="sm">
              Delete
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ThemeOption({
  value,
  current,
  onSelect,
  icon: Icon,
  label,
}: {
  value: Theme;
  current: Theme;
  onSelect: (v: Theme) => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  const active = current === value;

  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={cn(
        "flex flex-col items-center gap-2 rounded-md border p-3 transition-colors",
        active
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/40",
      )}
      aria-pressed={active}
    >
      <Icon
        className={cn(
          "h-4 w-4",
          active ? "text-primary" : "text-muted-foreground",
        )}
      />
      <span
        className={cn(
          "text-xs font-medium",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
    </button>
  );
}

function PreferenceRow({
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        {Icon && (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
            <Icon className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}