import { z } from "zod";

export const phishingVerdictSchema = z.enum([
  "LEGITIMATE",
  "SUSPICIOUS",
  "PHISHING",
]);

export const phishingFeaturesSchema = z.object({
  url_length: z.number().int().nonnegative(),
  hostname_length: z.number().int().nonnegative(),
  path_length: z.number().int().nonnegative(),
  num_dots: z.number().int().nonnegative(),
  num_hyphens: z.number().int().nonnegative(),
  num_underscores: z.number().int().nonnegative(),
  num_slashes: z.number().int().nonnegative(),
  num_digits_in_host: z.number().int().nonnegative(),
  has_at_symbol: z.boolean(),
  has_double_slash_redirect: z.boolean(),
  has_ip_host: z.boolean(),
  is_https: z.boolean(),
  tld_in_subdomain: z.boolean(),
  punycode_detected: z.boolean(),
  url_entropy: z.number().nonnegative(),
  domain_age_days: z.number().int(),
  domain_registration_length_days: z.number().int(),
  has_mx_record: z.boolean(),
  ssl_valid: z.boolean(),
  ssl_days_to_expiry: z.number().int(),
  ssl_self_signed: z.boolean(),
  vt_malicious_count: z.number().int().nonnegative().optional().default(0),
  urlhaus_listed: z.boolean().optional().default(false),
});

export const heuristicFlagSchema = z.object({
  code: z.string(),
  label: z.string(),
  description: z.string(),
  severity: z.enum(["info", "low", "medium", "high", "critical"]),
});

export const phishingAnalysisRequestSchema = z.object({
  url: z.string().url(),
});

export const redirectHopSchema = z.object({
  hop: z.number().int(),
  url: z.string(),
  status_code: z.number().int().nullable().optional(),
  location: z.string().nullable().optional(),
});

export const phishingAnalysisResponseSchema = z.object({
  scan_id: z.string().uuid().optional().nullable(),
  url: z.string(),
  score: z.number().min(0).max(100),
  verdict: phishingVerdictSchema,
  confidence: z.number().min(0).max(1),
  features: phishingFeaturesSchema,
  flags: z.array(heuristicFlagSchema),
  model_version: z.string(),
  analyzed_at: z.string().refine((val) => !isNaN(Date.parse(val)), "Invalid datetime"),
  impersonated_brand: z.string().nullable().optional(),
  dns_intel: z.record(z.any()).nullable().optional(),
  url_anatomy: z.record(z.any()).nullable().optional(),
  redirect_chain: z.array(redirectHopSchema).nullable().optional(),
});

export const phishingBulkItemSchema = z.object({
  url: z.string(),
  score: z.number().min(0).max(100),
  verdict: phishingVerdictSchema,
  confidence: z.number().min(0).max(1),
  impersonated_brand: z.string().nullable().optional(),
  flags_count: z.number().int().nonnegative(),
  scan_id: z.string().uuid().nullable().optional(),
});

export const phishingBulkResponseSchema = z.object({
  items: z.array(phishingBulkItemSchema),
  total: z.number().int().nonnegative(),
  legitimate: z.number().int().nonnegative(),
  suspicious: z.number().int().nonnegative(),
  phishing: z.number().int().nonnegative(),
});

export const phishingRecentItemSchema = z.object({
  id: z.string().uuid(),
  url: z.string().url(),
  verdict: phishingVerdictSchema,
  score: z.number().min(0).max(100),
  analyzed_at: z.string().refine((val) => !isNaN(Date.parse(val)), "Invalid datetime"),
});

export const phishingRecentResponseSchema = z.object({
  items: z.array(phishingRecentItemSchema),
  total: z.number().int().nonnegative(),
});

export type PhishingVerdict = z.infer<typeof phishingVerdictSchema>;
export type PhishingFeatures = z.infer<typeof phishingFeaturesSchema>;
export type HeuristicFlag = z.infer<typeof heuristicFlagSchema>;
export type PhishingAnalysisRequest = z.infer<typeof phishingAnalysisRequestSchema>;
export type PhishingAnalysisResponse = z.infer<typeof phishingAnalysisResponseSchema>;
export type PhishingRecentItem = z.infer<typeof phishingRecentItemSchema>;
export type PhishingRecentResponse = z.infer<typeof phishingRecentResponseSchema>;
export type RedirectHop = z.infer<typeof redirectHopSchema>;
export type PhishingBulkItem = z.infer<typeof phishingBulkItemSchema>;
export type PhishingBulkResponse = z.infer<typeof phishingBulkResponseSchema>;