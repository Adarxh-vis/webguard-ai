import { z } from "zod";

import { SEVERITIES } from "@/config/constants";

export const severitySchema = z.enum(SEVERITIES);

export const findingCategorySchema = z.enum([
  "MISSING_SECURITY_HEADER",
  "WEAK_SECURITY_HEADER",
  "INSECURE_COOKIE",
  "CORS_MISCONFIGURATION",
  "SSL_TLS_ISSUE",
  "INFO_DISCLOSURE",
  "INPUT_VALIDATION",
  "CSRF_PROTECTION",
  "AUTHENTICATION",
  "SESSION_MANAGEMENT",
  "MISCELLANEOUS",
]);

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

export const findingFilterSchema = z.object({
  severity: severitySchema.optional(),
  category: z.string().optional(),
  search: z.string().optional(),
});

export const findingCountsSchema = z.object({
  CRITICAL: z.number().int().nonnegative(),
  HIGH: z.number().int().nonnegative(),
  MEDIUM: z.number().int().nonnegative(),
  LOW: z.number().int().nonnegative(),
  INFO: z.number().int().nonnegative(),
});

export const scoreBreakdownSchema = z.object({
  total_score: z.number().int().min(0).max(100),
  grade: z.string(),
  findings_count: z.number().int().nonnegative(),
  penalty_applied: z.number().int().nonnegative(),
  breakdown_by_severity: findingCountsSchema,
});

export type Finding = z.infer<typeof findingSchema>;
export type FindingSeverity = z.infer<typeof severitySchema>;
export type FindingCategory = z.infer<typeof findingCategorySchema>;
export type FindingFilter = z.infer<typeof findingFilterSchema>;
export type FindingCounts = z.infer<typeof findingCountsSchema>;
export type ScoreBreakdown = z.infer<typeof scoreBreakdownSchema>;