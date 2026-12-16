import { z } from "zod";

import { SCAN_STATUSES, SCAN_TYPES, SEVERITIES } from "@/config/constants";

export const scanStatusSchema = z.enum(SCAN_STATUSES);
export const scanTypeSchema = z.enum(SCAN_TYPES);
export const severitySchema = z.enum(SEVERITIES);

export const findingSchema = z.object({
  id: z.union([z.string(), z.number()]),
  scan_id: z.string(),
  title: z.string().min(1),
  severity: severitySchema,
  category: z.string().min(1),
  cwe_id: z.string().nullable().optional(),
  affected_item: z.string().min(1),
  description: z.string().min(1),
  remediation: z.string().min(1),
  raw_evidence: z.string().nullable().optional(),
  created_at: z.string().refine((val) => !isNaN(Date.parse(val)), "Invalid datetime"),
});

export const phishingMetricsSchema = z.object({
  scan_id: z.string(),
  domain_age_days: z.number().int(),
  ml_confidence_score: z.number().min(0).max(1),
  is_phishing: z.boolean(),
  flags: z.array(z.string()),
});

export const scanSummarySchema = z.object({
  total_findings: z.number().int().nonnegative(),
  critical_count: z.number().int().nonnegative(),
  high_count: z.number().int().nonnegative(),
  medium_count: z.number().int().nonnegative(),
  low_count: z.number().int().nonnegative(),
  info_count: z.number().int().nonnegative(),
  duration_ms: z.number().int().nonnegative().nullable().optional(),
});

export const scanSchema = z.object({
  id: z.string(),
  target_id: z.union([z.string(), z.number()]).nullable(),
  target_url: z.string(),
  domain: z.string(),
  scan_type: scanTypeSchema,
  status: scanStatusSchema,
  safety_score: z.number().int().min(0).max(100),
  phishing_verdict: z.enum(["LEGITIMATE", "SUSPICIOUS", "PHISHING"]).nullable(),
  phishing_confidence: z.number().min(0).max(1).nullable(),
  summary: scanSummarySchema.nullable(),
  error_message: z.string().nullable(),
  created_at: z.string().refine((val) => !isNaN(Date.parse(val)), "Invalid datetime"),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
});

export const scanDetailSchema = scanSchema.extend({
  findings: z.array(findingSchema),
  phishing_metrics: phishingMetricsSchema.nullable(),
});

export const createScanRequestSchema = z.object({
  target_url: z.string().url(),
  scan_type: scanTypeSchema,
  mode: z.enum(["standard", "comprehensive"]).optional(),
  authorized: z.literal(true, {
    errorMap: () => ({ message: "You must confirm authorization to scan this target" }),
  }),
});

export const createScanResponseSchema = z.object({
  scan_id: z.string().uuid(),
  status: scanStatusSchema,
  message: z.string().optional(),
});

export const scanStatusResponseSchema = z.object({
  scan_id: z.string().uuid(),
  status: scanStatusSchema,
  progress: z.number().int().min(0).max(100),
  current_stage: z.string().nullable(),
  message: z.string().nullable(),
});

export const scanListResponseSchema = z.object({
  items: z.array(scanSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
  total_pages: z.number().int().nonnegative(),
});

export const scanFiltersSchema = z.object({
  page: z.number().int().positive().default(1),
  page_size: z.number().int().positive().max(100).default(10),
  scan_type: scanTypeSchema.optional(),
  status: scanStatusSchema.optional(),
  search: z.string().optional(),
  sort: z.enum(["created_at", "safety_score"]).default("created_at"),
  order: z.enum(["asc", "desc"]).default("desc"),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
});

export const scanComparisonSchema = z.object({
  base_scan: scanSchema,
  target_scan: scanSchema,
  score_delta: z.number().int(),
  fixed_findings: z.array(findingSchema),
  new_findings: z.array(findingSchema),
  unchanged_findings: z.array(findingSchema),
});

export const targetInventoryItemSchema = z.object({
  domain: z.string(),
  latest_url: z.string(),
  latest_scan_id: z.string().uuid(),
  scan_count: z.number().int().nonnegative(),
  latest_score: z.number().int().min(0).max(100),
  latest_grade: z.string(),
  latest_status: scanStatusSchema,
  critical_count: z.number().int().nonnegative(),
  high_count: z.number().int().nonnegative(),
  phishing_flagged: z.boolean(),
  last_scanned_at: z.string(),
});

export const targetInventoryResponseSchema = z.object({
  items: z.array(targetInventoryItemSchema),
  total: z.number().int().nonnegative(),
});

export type Scan = z.infer<typeof scanSchema>;
export type ScanDetail = z.infer<typeof scanDetailSchema>;
export type ScanSummary = z.infer<typeof scanSummarySchema>;
export type Finding = z.infer<typeof findingSchema>;
export type PhishingMetrics = z.infer<typeof phishingMetricsSchema>;
export type ScanStatus = z.infer<typeof scanStatusSchema>;
export type ScanType = z.infer<typeof scanTypeSchema>;
export type CreateScanRequest = z.infer<typeof createScanRequestSchema>;
export type CreateScanResponse = z.infer<typeof createScanResponseSchema>;
export type ScanStatusResponse = z.infer<typeof scanStatusResponseSchema>;
export type ScanListResponse = z.infer<typeof scanListResponseSchema>;
export type ScanFilters = z.infer<typeof scanFiltersSchema>;
export type ScanComparison = z.infer<typeof scanComparisonSchema>;
export type TargetInventoryItem = z.infer<typeof targetInventoryItemSchema>;
export type TargetInventoryResponse = z.infer<typeof targetInventoryResponseSchema>;