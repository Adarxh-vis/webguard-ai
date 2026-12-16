export type ScanStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";

export type ScanType = "PHISHING" | "AUDIT" | "COMPREHENSIVE";

export type FindingSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export type PhishingVerdict = "LEGITIMATE" | "SUSPICIOUS" | "PHISHING";

export type AuditMode = "standard" | "comprehensive";

export type Theme = "light" | "dark" | "system";

export type SortOrder = "asc" | "desc";

export interface ScanFilters {
  page?: number;
  page_size?: number;
  scan_type?: ScanType;
  status?: ScanStatus;
  search?: string;
  sort?: "created_at" | "safety_score";
  order?: SortOrder;
  date_from?: string;
  date_to?: string;
}

export interface AuditStage {
  key: string;
  label: string;
  weight: number;
}

export interface StageState {
  key: string;
  label: string;
  status: "pending" | "active" | "done" | "failed";
  started_at?: string;
  completed_at?: string;
  message?: string;
}

export interface ScanProgress {
  scan_id: string;
  status: ScanStatus;
  progress: number;
  current_stage: string | null;
  stages: StageState[];
  message: string | null;
}

export interface LogLine {
  timestamp: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
}

export interface WsMessage<T = unknown> {
  type: "progress" | "log" | "complete" | "failed" | "ping" | "pong";
  scan_id: string;
  data: T;
  timestamp: string;
}

export interface SelectOption<T = string> {
  label: string;
  value: T;
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
}

export interface TableColumn<T> {
  key: string;
  header: string;
  accessor?: (row: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
  width?: string;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface Metric {
  label: string;
  value: number | string;
  delta?: number;
  deltaLabel?: string;
  trend?: "up" | "down" | "neutral";
  icon?: React.ComponentType<{ className?: string }>;
  intent?: "default" | "success" | "warning" | "danger";
}