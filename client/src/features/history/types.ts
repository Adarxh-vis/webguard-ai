export type {
  Scan,
  ScanListResponse,
  ScanFilters,
} from "@/lib/schemas/scan.schema";

import type { ScanStatus, ScanType } from "@/types/common";

export interface HistoryFilterState {
  search: string;
  scanType: ScanType | "ALL";
  status: ScanStatus | "ALL";
  dateRange: "7d" | "30d" | "90d" | "all";
  sort: "created_at" | "safety_score";
  order: "asc" | "desc";
  page: number;
  pageSize: number;
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilterState = {
  search: "",
  scanType: "ALL",
  status: "ALL",
  dateRange: "30d",
  sort: "created_at",
  order: "desc",
  page: 1,
  pageSize: 10,
};

export const DATE_RANGE_OPTIONS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
] as const;

export const SCAN_TYPE_OPTIONS = [
  { value: "ALL", label: "All types" },
  { value: "PHISHING", label: "Phishing" },
  { value: "AUDIT", label: "Audit" },
  { value: "COMPREHENSIVE", label: "Comprehensive" },
] as const;

export const STATUS_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "QUEUED", label: "Queued" },
  { value: "RUNNING", label: "Running" },
  { value: "COMPLETED", label: "Completed" },
  { value: "FAILED", label: "Failed" },
] as const;