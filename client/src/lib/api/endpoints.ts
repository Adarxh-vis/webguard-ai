import { API_PREFIX } from "@/config/constants";

export const ENDPOINTS = {
  health: `${API_PREFIX}/health`,

  auth: {
    login: `${API_PREFIX}/auth/login`,
    register: `${API_PREFIX}/auth/register`,
    logout: `${API_PREFIX}/auth/logout`,
    refresh: `${API_PREFIX}/auth/refresh`,
    me: `${API_PREFIX}/auth/me`,
    forgotPassword: `${API_PREFIX}/auth/forgot-password`,
    resetPassword: `${API_PREFIX}/auth/reset-password`,
  },

  phishing: {
    analyze: `${API_PREFIX}/phishing/analyze`,
    bulk: `${API_PREFIX}/phishing/bulk`,
    recent: `${API_PREFIX}/phishing/recent`,
    detail: (id: string) => `${API_PREFIX}/phishing/${id}`,
  },

  scans: {
    create: `${API_PREFIX}/scans`,
    list: `${API_PREFIX}/scans`,
    targets: `${API_PREFIX}/scans/targets`,
    compare: (baseId: string, targetId: string) =>
      `${API_PREFIX}/scans/compare?base_id=${encodeURIComponent(baseId)}&target_id=${encodeURIComponent(targetId)}`,
    bulkDelete: `${API_PREFIX}/scans/bulk-delete`,
    detail: (id: string) => `${API_PREFIX}/scans/${id}`,
    status: (id: string) => `${API_PREFIX}/scans/${id}/status`,
    results: (id: string) => `${API_PREFIX}/scans/${id}/results`,
    cancel: (id: string) => `${API_PREFIX}/scans/${id}/cancel`,
    exportPdf: (id: string) => `${API_PREFIX}/scans/${id}/export?format=pdf`,
    exportJson: (id: string) => `${API_PREFIX}/scans/${id}/export?format=json`,
    exportSarif: (id: string) => `${API_PREFIX}/scans/${id}/export?format=sarif`,
  },

  dashboard: {
    metrics: `${API_PREFIX}/dashboard/metrics`,
    threatDistribution: `${API_PREFIX}/dashboard/threat-distribution`,
    severityBreakdown: `${API_PREFIX}/dashboard/severity-breakdown`,
    trend: `${API_PREFIX}/dashboard/trend`,
    notifications: `${API_PREFIX}/dashboard/notifications`,
  },

  ai: {
    chat: `${API_PREFIX}/ai/chat`,
  },

  settings: {
    profile: `${API_PREFIX}/settings/profile`,
    apiKeys: `${API_PREFIX}/settings/api-keys`,
    apiKey: (id: string) => `${API_PREFIX}/settings/api-keys/${id}`,
    preferences: `${API_PREFIX}/settings/preferences`,
    webhooks: `${API_PREFIX}/settings/webhooks`,
    webhook: (id: string) => `${API_PREFIX}/settings/webhooks/${id}`,
    webhookTest: (id: string) => `${API_PREFIX}/settings/webhooks/${id}/test`,
  },

  admin: {
    stats: `${API_PREFIX}/admin/stats`,
    users: `${API_PREFIX}/admin/users`,
    user: (id: string) => `${API_PREFIX}/admin/users/${id}`,
    resetPassword: (id: string) => `${API_PREFIX}/admin/users/${id}/reset-password`,
    scans: `${API_PREFIX}/admin/scans`,
    scan: (id: string) => `${API_PREFIX}/admin/scans/${id}`,
    clearCache: `${API_PREFIX}/admin/maintenance/clear-cache`,
    auditLogs: `${API_PREFIX}/admin/audit-logs`,
  },
} as const;

export function wsScanProgress(scanId: string): string {
  return `/ws/scans/${scanId}`;
}