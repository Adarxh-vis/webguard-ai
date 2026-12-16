export const APP = {
  name: "WebGuard AI",
  tagline: "Unified Security & Threat Intelligence",
  description:
    "Detect phishing URLs and audit web applications for vulnerabilities in one unified platform.",
  version: "0.1.0",
  url: "https://webguard.ai",
  supportEmail: "support@webguard.ai",
} as const;

export const ROUTES = {
  home: "/",
  welcome: "/welcome",
  pricing: "/pricing",
  checkout: "/checkout",
  phishing: "/phishing",
  audit: "/audit",
  auditResults: (scanId: string) => `/audit/${scanId}`,
  compareScans: "/audit/compare",
  targets: "/targets",
  history: "/history",
  settings: "/settings",
  admin: "/admin",
  adminLogin: "/admin/login",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
} as const;

export const API_PREFIX = "/api/v1";

export const QUERY_DEFAULTS = {
  staleTime: 30_000,
  gcTime: 5 * 60_000,
  retryCount: 2,
  refetchOnWindowFocus: false,
} as const;

export const WS_RECONNECT = {
  maxAttempts: 5,
  baseDelay: 1_000,
  maxDelay: 30_000,
} as const;

export const PAGINATION = {
  defaultPage: 1,
  defaultLimit: 10,
  limitOptions: [10, 25, 50, 100] as const,
  maxLimit: 100,
} as const;

export const SCAN_STATUSES = [
  "QUEUED",
  "RUNNING",
  "COMPLETED",
  "FAILED",
] as const;

export const SCAN_TYPES = ["PHISHING", "AUDIT", "COMPREHENSIVE"] as const;

export const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const;

export const VERDICTS = ["LEGITIMATE", "SUSPICIOUS", "PHISHING"] as const;

export const AUDIT_MODES = ["standard", "comprehensive"] as const;

export const AUDIT_STAGES = [
  { key: "handshake", label: "Handshake & DNS", weight: 10 },
  { key: "headers", label: "Header Audit", weight: 20 },
  { key: "ssl", label: "SSL/TLS Configuration", weight: 15 },
  { key: "cookies", label: "Cookie Analysis", weight: 15 },
  { key: "crawler", label: "Crawler Execution", weight: 15 },
  { key: "canary", label: "Canary Reflection Check", weight: 15 },
  { key: "report", label: "Report Compilation", weight: 10 },
] as const;

export const SEVERITY_WEIGHTS: Record<string, number> = {
  CRITICAL: 25,
  HIGH: 12,
  MEDIUM: 5,
  LOW: 2,
  INFO: 0,
};

export const GRADE_THRESHOLDS = [
  { grade: "A+", min: 95, color: "safe" },
  { grade: "A", min: 90, color: "safe" },
  { grade: "B", min: 80, color: "safe" },
  { grade: "C", min: 70, color: "medium" },
  { grade: "D", min: 60, color: "high" },
  { grade: "F", min: 0, color: "critical" },
] as const;

export const RISK_THRESHOLDS = {
  safe: 30,
  suspicious: 60,
} as const;

export const THEME = {
  storageKey: "webguard-theme",
  values: ["light", "dark", "system"] as const,
  default: "system",
} as const;

export const AUTH = {
  tokenKey: "webguard-token",
  refreshKey: "webguard-refresh",
  userKey: "webguard-user",
  tokenExpiryBuffer: 60_000,
} as const;

export const TOAST_DURATION = {
  short: 2000,
  default: 4000,
  long: 6000,
} as const;

export const FILE_TYPES = {
  json: "application/json",
  pdf: "application/pdf",
} as const;

export const MOCK_DELAYS = {
  fast: 300,
  normal: 800,
  slow: 1500,
} as const;