export type {
  PhishingVerdict,
  PhishingFeatures,
  HeuristicFlag,
  PhishingAnalysisRequest,
  PhishingAnalysisResponse,
  PhishingRecentItem,
  PhishingRecentResponse,
} from "@/lib/schemas/phishing.schema";

export interface FeatureDescriptor {
  key: string;
  label: string;
  description: string;
  format?: "number" | "boolean" | "days" | "entropy" | "length";
  positive?: boolean | ((value: unknown) => boolean);
  weight?: "low" | "medium" | "high";
  group: "lexical" | "domain" | "ssl" | "reputation";
}