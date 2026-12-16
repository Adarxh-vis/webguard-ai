import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Code2,
  Fish,
  GitCompare,
  Globe,
  Globe2,
  Lock,
  ScanSearch,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Webhook,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { APP, ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  calculateEntropy,
  extractDomain,
  hasAtSymbol,
  hasDoubleSlashRedirect,
  isIpAddress,
  isPunycode,
  isSuspiciousTld,
  normalizeUrl,
  urlSchema,
} from "@/lib/utils/validators";
import { cn } from "@/lib/utils/cn";

interface PreviewFinding {
  severity: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  detail: string;
}

interface PreviewResult {
  url: string;
  domain: string;
  score: number;
  grade: string;
  verdict: "SAFE" | "SUSPICIOUS" | "HIGH RISK";
  findings: PreviewFinding[];
}

function runInstantPreview(rawUrl: string): PreviewResult {
  const normalized = normalizeUrl(rawUrl);
  const domain = extractDomain(normalized);
  const findings: PreviewFinding[] = [];
  let score = 92;

  if (!normalized.startsWith("https://")) {
    score -= 22;
    findings.push({
      severity: "HIGH",
      title: "Unencrypted HTTP Transport",
      detail: "Target lacks HTTPS/TLS enforcement by default.",
    });
  }
  if (isIpAddress(domain)) {
    score -= 28;
    findings.push({
      severity: "HIGH",
      title: "Raw IP Hostname Detected",
      detail: "Direct IP URLs bypass domain reputation & certificate identity checks.",
    });
  }
  if (isPunycode(domain)) {
    score -= 25;
    findings.push({
      severity: "HIGH",
      title: "Punycode / Homograph Domain (xn--)",
      detail: "Internationalized domain encoding often used in brand spoofing.",
    });
  }
  if (isSuspiciousTld(domain)) {
    score -= 18;
    findings.push({
      severity: "MEDIUM",
      title: "High-Risk Top-Level Domain",
      detail: `Domain '${domain}' uses a TLD frequently associated with disposable phishing kits.`,
    });
  }
  if (hasAtSymbol(normalized) || hasDoubleSlashRedirect(normalized)) {
    score -= 20;
    findings.push({
      severity: "HIGH",
      title: "Obfuscated URL Redirect / @ Credential Pattern",
      detail: "URL contains deceptive user-info or double-slash path redirection.",
    });
  }
  if (calculateEntropy(normalized) > 4.2) {
    score -= 10;
    findings.push({
      severity: "LOW",
      title: "Elevated URL Entropy",
      detail: "High randomness in path/query tokens detected.",
    });
  }

  if (findings.length === 0) {
    findings.push({
      severity: "LOW",
      title: "Full Server Header, SPF/DMARC & CSP Probe Available",
      detail: "Sign up free to execute deep server-side TLS, cookie, and DNS security checks.",
    });
  }

  score = Math.max(12, Math.min(98, score));
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 65 ? "C" : score >= 45 ? "D" : "F";
  const verdict = score >= 75 ? "SAFE" : score >= 50 ? "SUSPICIOUS" : "HIGH RISK";

  return { url: normalized, domain, score, grade, verdict, findings };
}

export function LandingPage() {
  useDocumentTitle(`${APP.name} · Unified Security & Threat Intelligence`);
  const navigate = useNavigate();

  const [inputUrl, setInputUrl] = useState("https://example.com");
  const [scanning, setScanning] = useState(false);
  const [scanPct, setScanPct] = useState(0);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleInstantScan = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = inputUrl.trim();
    if (!trimmed) {
      setError("Enter a domain or URL to preview");
      return;
    }
    const normalized = normalizeUrl(trimmed);
    const check = urlSchema.safeParse(normalized);
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Enter a valid HTTP/HTTPS URL");
      return;
    }

    setScanning(true);
    setPreview(null);
    setScanPct(20);
    setTimeout(() => setScanPct(60), 250);
    setTimeout(() => setScanPct(90), 500);
    setTimeout(() => {
      setScanPct(100);
      setPreview(runInstantPreview(normalized));
      setScanning(false);
    }, 750);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky Marketing Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to={ROUTES.home} className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">{APP.name}</p>
              <p className="text-[10px] text-muted-foreground hidden sm:block">
                AppSec &amp; Threat Intelligence
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Capabilities
            </a>
            <a href="#comparison" className="hover:text-foreground transition-colors">
              Why WebGuard
            </a>
            <Link to={ROUTES.pricing} className="hover:text-foreground transition-colors">
              Pricing
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild>
              <Link to={ROUTES.login}>Sign in</Link>
            </Button>
            <Button size="sm" asChild className="gap-1.5">
              <Link to={ROUTES.register}>
                Start Free <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section with Interactive Mini-Scanner */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-96 w-[720px] rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20 relative z-10">
          <div className="mx-auto max-w-3xl text-center space-y-5">
            <Badge variant="outline" className="gap-1.5 px-3 py-1 text-xs border-primary/30 bg-primary/5 text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Automated DAST · DNS Recon · ML Phishing Inspector
            </Badge>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Stop web vulnerabilities &amp; phishing links{" "}
              <span className="text-primary">before attackers exploit them</span>
            </h1>

            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
              Scan any web application for OWASP Top 10 misconfigurations, SSL/TLS flaws, SPF/DMARC gaps, and credential-harvesting URLs in seconds.
            </p>

            {/* Interactive Hero Scanner Widget */}
            <Card className="mt-8 border-primary/30 bg-card/90 shadow-xl shadow-primary/5 text-left">
              <CardContent className="p-4 sm:p-6 space-y-4">
                <form onSubmit={handleInstantScan} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1">
                    <Input
                      type="text"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="https://your-app.com or suspicious link..."
                      leftIcon={<Globe />}
                      inputSize="lg"
                      className="font-mono text-sm"
                    />
                  </div>
                  <Button type="submit" size="lg" loading={scanning} className="sm:min-w-[160px] gap-2">
                    <ScanSearch className="h-4 w-4" />
                    Scan Free Now
                  </Button>
                </form>

                {error && <p className="text-xs text-critical">{error}</p>}

                {/* Quick sample pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-2xs">
                  <span className="text-muted-foreground font-medium">Try sample:</span>
                  {[
                    "https://example.com",
                    "http://testphp.vulnweb.com",
                    "http://paypal-verify.account-update.tk/login",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setInputUrl(sample)}
                      className="rounded border border-border bg-muted/50 px-2 py-0.5 font-mono hover:bg-muted transition-colors"
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                {scanning && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Running instant lexical, TLS &amp; threat surface diagnostic...</span>
                      <span className="font-mono">{scanPct}%</span>
                    </div>
                    <Progress value={scanPct} />
                  </div>
                )}

                {preview && !scanning && (
                  <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                      <div className="min-w-0">
                        <p className="text-2xs uppercase tracking-wider text-muted-foreground font-semibold">
                          Instant Surface Preview · {preview.domain}
                        </p>
                        <p className="truncate font-mono text-xs text-foreground">{preview.url}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <Badge
                          variant={
                            preview.verdict === "HIGH RISK"
                              ? "critical"
                              : preview.verdict === "SUSPICIOUS"
                                ? "suspicious"
                                : "safe"
                          }
                        >
                          {preview.verdict}
                        </Badge>
                        <div className="text-right">
                          <span className="text-2xl font-extrabold tabular-nums">{preview.grade}</span>
                          <span className="text-xs text-muted-foreground ml-1">({preview.score}/100)</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {preview.findings.map((f, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2.5 rounded-md border border-border bg-background/70 px-3 py-2 text-xs"
                        >
                          <Badge
                            variant={f.severity === "HIGH" ? "high" : f.severity === "MEDIUM" ? "medium" : "info"}
                            size="sm"
                          >
                            {f.severity}
                          </Badge>
                          <div>
                            <p className="font-semibold text-foreground">{f.title}</p>
                            <p className="text-muted-foreground">{f.detail}</p>
                          </div>
                        </div>
                      ))}

                      {/* Gated teaser row (blurred unlock prompt) */}
                      <div className="relative overflow-hidden rounded-md border border-primary/30 bg-primary/5 p-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs">
                            <Lock className="h-4 w-4 text-primary shrink-0" />
                            <span>
                              <strong>Unlock full deep server audit:</strong> Security Headers, SPF/DMARC/CAA DNS, Outdated JS CVEs, &amp; PDF/SARIF Export
                            </span>
                          </div>
                          <Button size="sm" onClick={() => navigate(ROUTES.register)} className="shrink-0 gap-1.5">
                            Sign Up Free <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Compliance & Trust Badges */}
            <div className="pt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> OWASP Top 10 Aligned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-primary" /> Non-Destructive Probes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> SOC 2 &amp; ISO 27001 Ready
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-4 w-4 text-primary" /> SARIF 2.1.0 CI/CD Native
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Grid Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-8">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Everything security teams need in one workspace
          </h2>
          <p className="text-sm text-muted-foreground">
            Built by combining patterns from the industry's top AppSec, EASM, and threat-intelligence platforms.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <BentoCard
            icon={ScanSearch}
            title="OWASP Vulnerability Auditor"
            description="Inspect CSP, HSTS, CORS, insecure cookies, TLS certificates, mixed content, and Subresource Integrity in real time via WebSockets."
          />
          <BentoCard
            icon={Fish}
            title="ML Phishing & Redirect Tracer"
            description="Analyze single or bulk URLs (up to 20 at once), detect brand impersonation, and trace every HTTP 301/302 redirect hop safely."
          />
          <BentoCard
            icon={Globe2}
            title="DNS, Email & Tech Stack Recon"
            description="Audit SPF, DMARC, and CAA DNS records alongside technology fingerprinting for outdated jQuery/Bootstrap CVEs and exposed APIs."
          />
          <BentoCard
            icon={GitCompare}
            title="Scan Comparison Diffs"
            description="Compare any two audits side-by-side to prove remediation progress (Fixed vs. New Regressions) and track score deltas."
          />
          <BentoCard
            icon={Activity}
            title="Monitored Targets Inventory"
            description="Group scans by domain with executive A+ to F grades, open critical finding counts, and one-click re-scans."
          />
          <BentoCard
            icon={Webhook}
            title="CI/CD SARIF & Signed Webhooks"
            description="Export SARIF 2.1.0 directly into GitHub Code Scanning and dispatch HMAC-signed alerts to Slack, Discord, or SIEMs."
          />
        </div>
      </section>

      {/* Before vs After Comparison */}
      <section id="comparison" className="border-t border-border/60 bg-muted/20">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold tracking-tight">Why teams switch to {APP.name}</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-rose-500/20 bg-card/80">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-sm">
                  <ShieldAlert className="h-4 w-4" /> Without WebGuard AI
                </div>
                <ul className="space-y-2.5 text-xs text-muted-foreground">
                  <li className="flex items-start gap-2"><XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" /> Scattered spreadsheets &amp; annual manual pentest PDFs that go stale immediately</li>
                  <li className="flex items-start gap-2"><XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" /> Employees clicking lookalike phishing domains with no redirect visibility</li>
                  <li className="flex items-start gap-2"><XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" /> Zero visibility into missing DMARC/SPF records or outdated frontend libs</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-emerald-500/30 bg-card/80">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                  <ShieldCheck className="h-4 w-4" /> With WebGuard AI
                </div>
                <ul className="space-y-2.5 text-xs text-foreground">
                  <li className="flex items-start gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" /> Real-time WebSocket audits with copy-paste Nginx, Apache, Express &amp; FastAPI fixes</li>
                  <li className="flex items-start gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" /> Instant single &amp; bulk phishing triage with full redirect chain tracing</li>
                  <li className="flex items-start gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" /> Continuous domain inventory, SARIF CI/CD gates, and Slack/Discord alerts</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <div className="text-center pt-4 flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild className="gap-2">
              <Link to={ROUTES.register}>
                Create Free Security Workspace <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to={ROUTES.pricing}>Compare Plans &amp; Pricing</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        {APP.name} · Unified Security &amp; Threat Intelligence · {new Date().getFullYear()}
      </footer>
    </div>
  );
}

function BentoCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Card className="hover:border-primary/40 transition-colors">
      <CardContent className="p-5 space-y-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}
