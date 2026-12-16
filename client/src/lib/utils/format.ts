import { format, formatDistanceToNow, isValid, parseISO } from "date-fns";

/**
 * Extract initials from a user's name (e.g. "Adarsh Sharma" -> "AS")
 */
export function initials(name?: string | null): string {
  if (!name || !name.trim()) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!first) return "U";
  if (parts.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }
  return ((first[0] ?? "") + (last?.[0] ?? "")).toUpperCase() || "U";
}

/**
 * Safe date parser handling ISO strings, timestamps, and Date objects.
 */
function parseDate(date?: string | number | Date | null): Date | null {
  if (!date) return null;
  if (date instanceof Date) return isValid(date) ? date : null;
  if (typeof date === "number") {
    const d = new Date(date);
    return isValid(d) ? d : null;
  }
  try {
    const d = parseISO(date);
    if (isValid(d)) return d;
    const fallback = new Date(date);
    return isValid(fallback) ? fallback : null;
  } catch {
    return null;
  }
}

/**
 * Format a time for live logs (e.g. "14:25:30")
 */
export function formatTime(date?: string | number | Date | null): string {
  const d = parseDate(date);
  if (!d) return "--:--:--";
  return format(d, "HH:mm:ss");
}

/**
 * Format date & time (e.g. "Oct 30, 2026 · 14:25")
 */
export function formatDateTime(date?: string | number | Date | null): string {
  const d = parseDate(date);
  if (!d) return "—";
  return format(d, "MMM d, yyyy · HH:mm");
}

/**
 * Format relative time (e.g. "5 minutes ago", "just now")
 */
export function formatRelative(date?: string | number | Date | null): string {
  const d = parseDate(date);
  if (!d) return "—";
  try {
    return formatDistanceToNow(d, { addSuffix: true });
  } catch {
    return "recently";
  }
}

/**
 * Format duration given in milliseconds (or seconds) into human-readable string.
 */
export function formatDuration(durationMs?: number | null): string {
  if (durationMs == null || isNaN(durationMs) || durationMs < 0) return "—";
  if (durationMs < 1000) {
    return `${Math.round(durationMs)}ms`;
  }
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes === 0) {
    return `${(durationMs / 1000).toFixed(1)}s`;
  }
  if (minutes < 60) {
    return `${minutes}m ${seconds}s`;
  }
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

/**
 * Clean and truncate URL for display.
 */
export function formatUrl(url?: string | null, maxLength = 50): string {
  if (!url) return "";
  let clean = url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (maxLength && clean.length > maxLength) {
    clean = clean.slice(0, maxLength - 3) + "...";
  }
  return clean;
}

/**
 * Truncate middle of string with ellipsis (e.g. "https://exam...sub/page")
 */
export function truncateMiddle(str?: string | null, maxLength = 50): string {
  if (!str) return "";
  if (str.length <= maxLength) return str;
  const charsToShow = maxLength - 3;
  const frontChars = Math.ceil(charsToShow / 2);
  const backChars = Math.floor(charsToShow / 2);
  return `${str.slice(0, frontChars)}...${str.slice(-backChars)}`;
}

/**
 * Format numbers compactly (e.g. 1500 -> "1.5K")
 */
export function formatCompact(n?: number | null): string {
  if (n == null || isNaN(n)) return "0";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
}

export interface SecurityGrade {
  grade: string;
  label: string;
  color: "safe" | "medium" | "high" | "critical";
}

/**
 * Format safety score (0-100) into security grade and sentiment.
 */
export function formatGrade(score?: number | null): SecurityGrade {
  if (score == null || isNaN(score)) {
    return { grade: "—", label: "Unscored", color: "medium" };
  }
  if (score >= 90) {
    return { grade: "A+", label: "Excellent", color: "safe" };
  }
  if (score >= 80) {
    return { grade: "A", label: "Good", color: "safe" };
  }
  if (score >= 70) {
    return { grade: "B", label: "Moderate Risk", color: "medium" };
  }
  if (score >= 60) {
    return { grade: "C", label: "Fair / Elevated", color: "medium" };
  }
  if (score >= 50) {
    return { grade: "D", label: "Poor / High Risk", color: "high" };
  }
  return { grade: "F", label: "Critical Vulnerabilities", color: "critical" };
}

/**
 * Format domain age in days to human readable string (e.g. "3 months", "2.1 years")
 */
export function formatDomainAge(days?: number | null): string {
  if (days == null || isNaN(days) || days < 0) return "Unknown";
  if (days === 0) return "Today";
  if (days === 1) return "1 day";
  if (days < 30) return `${days} days`;
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `${months} month${months === 1 ? "" : "s"}`;
  }
  const years = (days / 365).toFixed(1);
  return `${years} years`;
}
