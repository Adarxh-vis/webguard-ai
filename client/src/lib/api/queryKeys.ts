import type {
  ScanFilters,
  ScanType,
  FindingSeverity,
} from "@/types/common";

export const queryKeys = {
  all: ["webguard"] as const,

  health: () => [...queryKeys.all, "health"] as const,

  auth: {
    all: () => [...queryKeys.all, "auth"] as const,
    me: () => [...queryKeys.auth.all(), "me"] as const,
  },

  dashboard: {
    all: () => [...queryKeys.all, "dashboard"] as const,
    metrics: () => [...queryKeys.dashboard.all(), "metrics"] as const,
    threatDistribution: () =>
      [...queryKeys.dashboard.all(), "threat-distribution"] as const,
    severityBreakdown: () =>
      [...queryKeys.dashboard.all(), "severity-breakdown"] as const,
    trend: (days: number) =>
      [...queryKeys.dashboard.all(), "trend", days] as const,
    notifications: () =>
      [...queryKeys.dashboard.all(), "notifications"] as const,
  },

  phishing: {
    all: () => [...queryKeys.all, "phishing"] as const,
    recent: (limit?: number) =>
      [...queryKeys.phishing.all(), "recent", limit ?? 10] as const,
    detail: (id: string) =>
      [...queryKeys.phishing.all(), "detail", id] as const,
  },

  scans: {
    all: () => [...queryKeys.all, "scans"] as const,
    lists: () => [...queryKeys.scans.all(), "list"] as const,
    list: (filters: ScanFilters) =>
      [...queryKeys.scans.lists(), filters] as const,
    details: () => [...queryKeys.scans.all(), "detail"] as const,
    detail: (id: string) =>
      [...queryKeys.scans.details(), id] as const,
    status: (id: string) =>
      [...queryKeys.scans.detail(id), "status"] as const,
    results: (id: string) =>
      [...queryKeys.scans.detail(id), "results"] as const,
    byType: (type: ScanType) =>
      [...queryKeys.scans.all(), "by-type", type] as const,
    bySeverity: (severity: FindingSeverity) =>
      [...queryKeys.scans.all(), "by-severity", severity] as const,
    targets: () => [...queryKeys.scans.all(), "targets"] as const,
    compare: (baseId: string, targetId: string) =>
      [...queryKeys.scans.all(), "compare", baseId, targetId] as const,
  },

  history: {
    all: () => [...queryKeys.all, "history"] as const,
    list: (filters: ScanFilters) =>
      [...queryKeys.history.all(), filters] as const,
  },

  settings: {
    all: () => [...queryKeys.all, "settings"] as const,
    profile: () => [...queryKeys.settings.all(), "profile"] as const,
    apiKeys: () => [...queryKeys.settings.all(), "api-keys"] as const,
    preferences: () => [...queryKeys.settings.all(), "preferences"] as const,
    webhooks: () => [...queryKeys.settings.all(), "webhooks"] as const,
  },
} as const;

export type QueryKeys = typeof queryKeys;