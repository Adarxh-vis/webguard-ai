import {
  ShieldAlert,
  AlertTriangle,
  AlertCircle,
  Info,
  ShieldCheck,
  ShieldX,
  type LucideIcon,
} from "lucide-react";

import type { FindingSeverity, PhishingVerdict, ScanStatus } from "@/types/common";

export interface SeverityConfig {
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
  text: string;
  icon: LucideIcon;
  weight: number;
  order: number;
}

export const SEVERITY_CONFIG: Record<FindingSeverity, SeverityConfig> = {
  CRITICAL: {
    label: "Critical",
    shortLabel: "CRIT",
    color: "#dc2626",
    bg: "bg-critical-bg",
    border: "border-critical-border",
    text: "text-critical",
    icon: ShieldAlert,
    weight: 25,
    order: 1,
  },
  HIGH: {
    label: "High",
    shortLabel: "HIGH",
    color: "#ea580c",
    bg: "bg-high-bg",
    border: "border-high-border",
    text: "text-high",
    icon: AlertTriangle,
    weight: 12,
    order: 2,
  },
  MEDIUM: {
    label: "Medium",
    shortLabel: "MED",
    color: "#d97706",
    bg: "bg-medium-bg",
    border: "border-medium-border",
    text: "text-medium",
    icon: AlertCircle,
    weight: 5,
    order: 3,
  },
  LOW: {
    label: "Low",
    shortLabel: "LOW",
    color: "#0284c7",
    bg: "bg-low-bg",
    border: "border-low-border",
    text: "text-low",
    icon: Info,
    weight: 2,
    order: 4,
  },
  INFO: {
    label: "Info",
    shortLabel: "INFO",
    color: "#64748b",
    bg: "bg-info-bg",
    border: "border-info-border",
    text: "text-info",
    icon: Info,
    weight: 0,
    order: 5,
  },
};

export interface VerdictConfig {
  label: string;
  color: string;
  bg: string;
  border: string;
  text: string;
  icon: LucideIcon;
}

export const VERDICT_CONFIG: Record<PhishingVerdict, VerdictConfig> = {
  LEGITIMATE: {
    label: "Legitimate",
    color: "#16a34a",
    bg: "bg-safe-bg",
    border: "border-safe-border",
    text: "text-safe",
    icon: ShieldCheck,
  },
  SUSPICIOUS: {
    label: "Suspicious",
    color: "#eab308",
    bg: "bg-suspicious-bg",
    border: "border-suspicious-border",
    text: "text-suspicious",
    icon: AlertTriangle,
  },
  PHISHING: {
    label: "Phishing",
    color: "#dc2626",
    bg: "bg-malicious-bg",
    border: "border-malicious-border",
    text: "text-malicious",
    icon: ShieldX,
  },
};

export interface StatusConfig {
  label: string;
  color: string;
  bg: string;
  border: string;
  text: string;
  pulse: boolean;
}

export const STATUS_CONFIG: Record<ScanStatus, StatusConfig> = {
  QUEUED: {
    label: "Queued",
    color: "#64748b",
    bg: "bg-info-bg",
    border: "border-info-border",
    text: "text-info",
    pulse: false,
  },
  RUNNING: {
    label: "Running",
    color: "#0284c7",
    bg: "bg-low-bg",
    border: "border-low-border",
    text: "text-low",
    pulse: true,
  },
  COMPLETED: {
    label: "Completed",
    color: "#16a34a",
    bg: "bg-safe-bg",
    border: "border-safe-border",
    text: "text-safe",
    pulse: false,
  },
  FAILED: {
    label: "Failed",
    color: "#dc2626",
    bg: "bg-critical-bg",
    border: "border-critical-border",
    text: "text-critical",
    pulse: false,
  },
};

export function getRiskColor(score: number): string {
  if (score >= 75) return "text-malicious";
  if (score >= 45) return "text-suspicious";
  return "text-safe";
}

export function getRiskBg(score: number): string {
  if (score >= 75) return "bg-malicious-bg";
  if (score >= 45) return "bg-suspicious-bg";
  return "bg-safe-bg";
}

export function getRiskLabel(score: number): string {
  if (score >= 75) return "High Risk";
  if (score >= 45) return "Medium Risk";
  if (score >= 20) return "Low Risk";
  return "Safe";
}

export function getGradeColor(score: number): string {
  if (score >= 80) return "text-safe";
  if (score >= 70) return "text-medium";
  if (score >= 60) return "text-high";
  return "text-critical";
}

export function computeRiskScore(findings: { severity: FindingSeverity }[]): number {
  const penalty = findings.reduce(
    (sum, f) => sum + SEVERITY_CONFIG[f.severity].weight,
    0,
  );
  return Math.max(0, 100 - penalty);
}

export function sortBySeverity<T extends { severity: FindingSeverity }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => SEVERITY_CONFIG[a.severity].order - SEVERITY_CONFIG[b.severity].order,
  );
}

export function groupBySeverity<T extends { severity: FindingSeverity }>(
  items: T[],
): Record<FindingSeverity, T[]> {
  const groups: Record<FindingSeverity, T[]> = {
    CRITICAL: [],
    HIGH: [],
    MEDIUM: [],
    LOW: [],
    INFO: [],
  };
  for (const item of items) {
    groups[item.severity].push(item);
  }
  return groups;
}

export function countBySeverity<T extends { severity: FindingSeverity }>(
  items: T[],
): Record<FindingSeverity, number> {
  const counts: Record<FindingSeverity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    INFO: 0,
  };
  for (const item of items) {
    counts[item.severity]++;
  }
  return counts;
}