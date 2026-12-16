import { http, HttpResponse, delay } from "msw";

import { API_PREFIX } from "@/config/constants";
import { MOCK_DELAYS } from "@/config/constants";

const API = (path: string) => `${API_PREFIX}${path}`;

// ─────────────────────────────────────────────
// Fixtures
// ─────────────────────────────────────────────

const MOCK_USER = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "demo@webguard.ai",
  name: "Demo User",
  avatar_url: null,
  role: "user" as const,
  created_at: new Date("2024-01-15T10:00:00Z").toISOString(),
};

function buildScan(id: string, overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id,
    target_id: 1,
    target_url: "https://example.com",
    domain: "example.com",
    scan_type: "AUDIT",
    status: "COMPLETED",
    safety_score: 82,
    phishing_verdict: null,
    phishing_confidence: null,
    summary: {
      total_findings: 4,
      critical_count: 1,
      high_count: 1,
      medium_count: 1,
      low_count: 1,
      info_count: 0,
      duration_ms: 3420,
    },
    error_message: null,
    created_at: new Date("2024-10-15T12:00:00Z").toISOString(),
    started_at: new Date("2024-10-15T12:00:01Z").toISOString(),
    completed_at: new Date("2024-10-15T12:00:04Z").toISOString(),
    ...overrides,
  };
}

function buildFinding(id: number, severity: string) {
  return {
    id,
    scan_id: "22222222-2222-4222-8222-222222222222",
    title:
      severity === "CRITICAL"
        ? "Missing Content-Security-Policy header"
        : severity === "HIGH"
          ? "Cookie without Secure flag"
          : severity === "MEDIUM"
            ? "Missing X-Frame-Options header"
            : "Server header discloses technology",
    severity,
    category: "MISSING_SECURITY_HEADER",
    cwe_id: severity === "CRITICAL" ? "CWE-1021" : "CWE-693",
    affected_item:
      severity === "CRITICAL"
        ? "Header: Content-Security-Policy"
        : "Header: X-Frame-Options",
    description:
      "The application does not set this security header, exposing it to common attacks.",
    remediation:
      severity === "CRITICAL"
        ? "Content-Security-Policy: default-src 'self'; script-src 'self'"
        : "Add the header to all responses at the reverse-proxy level.",
    raw_evidence: null,
    created_at: new Date("2024-10-15T12:00:03Z").toISOString(),
  };
}

// ─────────────────────────────────────────────
// Handlers
// ─────────────────────────────────────────────

export const handlers = [
  // Health
  http.get(API("/health"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      status: "ok",
      version: "0.1.0",
      uptime_seconds: 3600,
      services: {
        database: "ok",
        redis: "ok",
        worker: "ok",
      },
    });
  }),

  // Auth — login
  http.post(API("/auth/login"), async ({ request }) => {
    await delay(MOCK_DELAYS.normal);
    const body = (await request.json()) as { email: string; password: string };
    if (!body.email || !body.password) {
      return HttpResponse.json(
        { detail: "Email and password required" },
        { status: 400 },
      );
    }
    return HttpResponse.json({
      access_token: "mock-jwt-token",
      refresh_token: "mock-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      user: MOCK_USER,
    });
  }),

  // Auth — register
  http.post(API("/auth/register"), async () => {
    await delay(MOCK_DELAYS.normal);
    return HttpResponse.json({
      access_token: "mock-jwt-token",
      refresh_token: "mock-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      user: MOCK_USER,
    });
  }),

  // Auth — me
  http.get(API("/auth/me"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json(MOCK_USER);
  }),

  // Phishing — analyze
  http.post(API("/phishing/analyze"), async ({ request }) => {
    await delay(MOCK_DELAYS.normal);
    const { url } = (await request.json()) as { url: string };
    const isSuspicious =
      url.includes("tk") || url.includes("shady") || url.includes("free");

    return HttpResponse.json({
      url,
      score: isSuspicious ? 82 : 12,
      verdict: isSuspicious ? "PHISHING" : "LEGITIMATE",
      confidence: isSuspicious ? 0.92 : 0.08,
      features: {
        url_length: url.length,
        hostname_length: 15,
        path_length: 10,
        num_dots: (url.match(/\./g) || []).length,
        num_hyphens: (url.match(/-/g) || []).length,
        num_underscores: 0,
        num_slashes: 3,
        num_digits_in_host: 0,
        has_at_symbol: url.includes("@"),
        has_double_slash_redirect: false,
        has_ip_host: /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(url),
        is_https: url.startsWith("https"),
        tld_in_subdomain: false,
        punycode_detected: url.includes("xn--"),
        url_entropy: 3.8,
        domain_age_days: isSuspicious ? 12 : 3650,
        domain_registration_length_days: 365,
        has_mx_record: true,
        ssl_valid: !isSuspicious,
        ssl_days_to_expiry: 90,
        ssl_self_signed: false,
        vt_malicious_count: isSuspicious ? 3 : 0,
        urlhaus_listed: isSuspicious,
      },
      flags: isSuspicious
        ? [
            {
              code: "recent_domain",
              label: "Recently registered domain",
              description:
                "This domain was registered less than 30 days ago, a common phishing trait.",
              severity: "high",
            },
            {
              code: "suspicious_tld",
              label: "Suspicious top-level domain",
              description:
                "The .tk TLD is frequently used in phishing campaigns.",
              severity: "medium",
            },
          ]
        : [],
      model_version: "rf_v1",
      analyzed_at: new Date().toISOString(),
    });
  }),

  // Phishing — recent
  http.get(API("/phishing/recent"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      items: [],
      total: 0,
    });
  }),

  // Scans — create
  http.post(API("/scans"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      scan_id: "33333333-3333-4333-8333-333333333333",
      status: "QUEUED",
      message: "Scan queued",
    });
  }),

  // Scans — status
  http.get(API("/scans/:id/status"), async ({ params }) => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      scan_id: params.id,
      status: "RUNNING",
      progress: 45,
      current_stage: "ssl",
      message: null,
    });
  }),

  // Scans — results
  http.get(API("/scans/:id/results"), async ({ params }) => {
    await delay(MOCK_DELAYS.normal);
    return HttpResponse.json({
      ...buildScan(params.id as string),
      findings: [
        buildFinding(1, "CRITICAL"),
        buildFinding(2, "HIGH"),
        buildFinding(3, "MEDIUM"),
        buildFinding(4, "LOW"),
      ],
      phishing_metrics: null,
    });
  }),

  // Scans — list
  http.get(API("/scans"), async () => {
    await delay(MOCK_DELAYS.normal);
    return HttpResponse.json({
      items: [
        buildScan("44444444-4444-4444-8444-444444444441"),
        buildScan("44444444-4444-4444-8444-444444444442", {
          target_url: "https://shady-login.tk",
          domain: "shady-login.tk",
          scan_type: "PHISHING",
          safety_score: 22,
          phishing_verdict: "PHISHING",
          phishing_confidence: 0.94,
        }),
      ],
      total: 2,
      page: 1,
      page_size: 10,
      total_pages: 1,
    });
  }),

  // Dashboard metrics
  http.get(API("/dashboard/metrics"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      total_scans: 1247,
      total_scans_delta: 12,
      threats_detected: 89,
      threats_detected_delta: -5,
      average_grade: "B+",
      average_score: 78,
      average_score_delta: 3,
      critical_findings: 12,
      critical_findings_delta: 2,
    });
  }),

  // Threat distribution
  http.get(API("/dashboard/threat-distribution"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      legitimate: 1050,
      suspicious: 108,
      phishing: 89,
    });
  }),

  // Severity breakdown
  http.get(API("/dashboard/severity-breakdown"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json({
      CRITICAL: 12,
      HIGH: 34,
      MEDIUM: 67,
      LOW: 145,
      INFO: 23,
    });
  }),

  // Trend
  http.get(API("/dashboard/trend"), async () => {
    await delay(MOCK_DELAYS.fast);
    const points = Array.from({ length: 30 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (29 - i));
      return {
        date: date.toISOString().slice(0, 10),
        scans: Math.floor(Math.random() * 40) + 20,
        threats: Math.floor(Math.random() * 8) + 2,
      };
    });
    return HttpResponse.json({ points });
  }),

  // Settings — profile
  http.get(API("/settings/profile"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json(MOCK_USER);
  }),

  http.patch(API("/settings/profile"), async ({ request }) => {
    await delay(MOCK_DELAYS.normal);
    const body = (await request.json()) as { name?: string };
    return HttpResponse.json({ ...MOCK_USER, ...body });
  }),

  // Settings — API keys
  http.get(API("/settings/api-keys"), async () => {
    await delay(MOCK_DELAYS.fast);
    return HttpResponse.json([
      {
        id: "55555555-5555-4555-8555-555555555551",
        name: "Production backend",
        prefix: "wg_live_3f9a",
        created_at: new Date("2024-09-01T10:00:00Z").toISOString(),
        last_used_at: new Date("2024-10-14T08:30:00Z").toISOString(),
        expires_at: null,
      },
    ]);
  }),

  http.post(API("/settings/api-keys"), async ({ request }) => {
    await delay(MOCK_DELAYS.normal);
    const body = (await request.json()) as { name: string };
    return HttpResponse.json({
      api_key: {
        id: "66666666-6666-4666-8666-666666666661",
        name: body.name,
        prefix: "wg_live_abc1",
        created_at: new Date().toISOString(),
        last_used_at: null,
        expires_at: null,
      },
      key: "wg_live_abc1234567890abcdefghijklmnopqrstuvwxyz",
    });
  }),

  http.delete(API("/settings/api-keys/:id"), async () => {
    await delay(MOCK_DELAYS.fast);
    return new HttpResponse(null, { status: 204 });
  }),
];