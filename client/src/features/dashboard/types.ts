import { z } from "zod";

import { SEVERITIES, SCAN_STATUSES, SCAN_TYPES } from "@/config/constants";

export const dashboardMetricsSchema = z.object({
  total_scans: z.number().int().nonnegative(),
  total_scans_delta: z.number().nullable().optional(),
  threats_detected: z.number().int().nonnegative(),
  threats_detected_delta: z.number().nullable().optional(),
  average_grade: z.string(),
  average_score: z.number().min(0).max(100),
  average_score_delta: z.number().nullable().optional(),
  critical_findings: z.number().int().nonnegative(),
  critical_findings_delta: z.number().nullable().optional(),
});

export const threatDistributionSchema = z.object({
  legitimate: z.number().int().nonnegative(),
  suspicious: z.number().int().nonnegative(),
  phishing: z.number().int().nonnegative(),
});

export const severityBreakdownSchema = z.object({
  CRITICAL: z.number().int().nonnegative(),
  HIGH: z.number().int().nonnegative(),
  MEDIUM: z.number().int().nonnegative(),
  LOW: z.number().int().nonnegative(),
  INFO: z.number().int().nonnegative(),
});

export const trendPointSchema = z.object({
  date: z.string(),
  scans: z.number().int().nonnegative(),
  threats: z.number().int().nonnegative(),
});

export const trendResponseSchema = z.object({
  points: z.array(trendPointSchema),
});

export const recentScanSchema = z.object({
  id: z.string().uuid(),
  target_url: z.string(),
  domain: z.string(),
  scan_type: z.enum(SCAN_TYPES),
  status: z.enum(SCAN_STATUSES),
  safety_score: z.number().min(0).max(100),
  verdict: z.enum(["LEGITIMATE", "SUSPICIOUS", "PHISHING"]).nullable(),
  created_at: z.string(),
});

export const recentScansResponseSchema = z.object({
  items: z.array(recentScanSchema),
  total: z.number().int().nonnegative(),
});

export type DashboardMetrics = z.infer<typeof dashboardMetricsSchema>;
export type ThreatDistribution = z.infer<typeof threatDistributionSchema>;
export type SeverityBreakdown = z.infer<typeof severityBreakdownSchema>;
export type TrendPoint = z.infer<typeof trendPointSchema>;
export type TrendResponse = z.infer<typeof trendResponseSchema>;
export type RecentScan = z.infer<typeof recentScanSchema>;
export type RecentScansResponse = z.infer<typeof recentScansResponseSchema>;

export const SEVERITY_ORDER = SEVERITIES;