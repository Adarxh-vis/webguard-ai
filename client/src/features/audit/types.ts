export type {
  Scan,
  ScanDetail,
  Finding,
  CreateScanRequest,
  CreateScanResponse,
  ScanStatusResponse,
  ScanListResponse,
  ScanFilters,
} from "@/lib/schemas/scan.schema";

import type { FindingSeverity, ScanStatus } from "@/types/common";
export type { FindingSeverity, ScanStatus };

export interface AuditStageState {
  key: string;
  label: string;
  status: "pending" | "active" | "done" | "failed";
  message?: string;
  started_at?: string;
  completed_at?: string;
}

export interface LiveScanProgress {
  scan_id: string;
  status: ScanStatus;
  progress: number;
  current_stage: string | null;
  stages: AuditStageState[];
  message: string | null;
}

export interface LiveLogEntry {
  timestamp: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
}

export type AuditMode = "standard" | "comprehensive";