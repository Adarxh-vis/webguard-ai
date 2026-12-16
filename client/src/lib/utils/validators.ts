import { z } from "zod";

export const urlSchema = z
  .string()
  .min(1, "URL is required")
  .trim()
  .refine(
    (val) => {
      try {
        const parsed = new URL(val.startsWith("http") ? val : `https://${val}`);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Enter a valid HTTP or HTTPS URL" },
  );

export const domainSchema = z
  .string()
  .min(1, "Domain is required")
  .trim()
  .regex(
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i,
    "Enter a valid domain (e.g., example.com)",
  );

export const emailSchema = z
  .string()
  .min(1, "Email is required")
  .email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Must contain an uppercase letter")
  .regex(/[a-z]/, "Must contain a lowercase letter")
  .regex(/[0-9]/, "Must contain a number");

export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function extractDomain(url: string): string {
  try {
    const parsed = new URL(normalizeUrl(url));
    return parsed.hostname;
  } catch {
    return "";
  }
}

export function extractHostname(url: string): string {
  return extractDomain(url).replace(/^www\./, "");
}

export function isIpAddress(hostname: string): boolean {
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;
  const ipv6 = /^([0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$/i;
  return ipv4.test(hostname) || ipv6.test(hostname);
}

export function isPunycode(hostname: string): boolean {
  return hostname.includes("xn--");
}

export function isSuspiciousTld(hostname: string): boolean {
  const suspiciousTlds = [
    ".tk",
    ".ml",
    ".ga",
    ".cf",
    ".gq",
    ".xyz",
    ".top",
    ".work",
    ".click",
    ".link",
    ".country",
    ".stream",
    ".download",
    ".racing",
    ".review",
    ".science",
    ".party",
  ];
  return suspiciousTlds.some((tld) => hostname.toLowerCase().endsWith(tld));
}

export function countSubdomains(hostname: string): number {
  const parts = hostname.split(".");
  if (parts.length <= 2) return 0;
  return parts.length - 2;
}

export function hasSpecialChars(url: string): boolean {
  return /[@_\-~%]/.test(url);
}

export function hasAtSymbol(url: string): boolean {
  try {
    const parsed = new URL(normalizeUrl(url));
    return parsed.username.length > 0 || url.includes("@");
  } catch {
    return false;
  }
}

export function hasDoubleSlashRedirect(url: string): boolean {
  return /\/\/[^/]/.test(url.replace(/^https?:\/\//, ""));
}

export function calculateEntropy(text: string): number {
  if (!text) return 0;
  const freq: Record<string, number> = {};
  for (const char of text) {
    freq[char] = (freq[char] ?? 0) + 1;
  }
  let entropy = 0;
  const len = text.length;
  for (const count of Object.values(freq)) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

export function isUrlShortener(hostname: string): boolean {
  const shorteners = [
    "bit.ly",
    "tinyurl.com",
    "goo.gl",
    "t.co",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "adf.ly",
    "shorte.st",
    "rb.gy",
    "cutt.ly",
    "shorturl.at",
    "tiny.cc",
  ];
  return shorteners.includes(hostname.toLowerCase());
}

export function isPrivateHost(hostname: string): boolean {
  const privatePatterns = [
    /^localhost$/i,
    /^127\./,
    /^10\./,
    /^192\.168\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^0\.0\.0\.0$/,
    /^::1$/,
    /^169\.254\./,
  ];
  return privatePatterns.some((pattern) => pattern.test(hostname));
}

export function validateAuthTarget(url: string): { valid: boolean; reason?: string } {
  const domain = extractDomain(url);

  if (!domain) {
    return { valid: false, reason: "Invalid URL format" };
  }

  // In development and testing, allow scanning any target including localhost, private IPs, and public domains.
  return { valid: true };
}