import {
  ShieldCheck,
  Server,
  Database,
  Cpu,
  Layers,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SystemStatus } from "../types";

interface AdminSystemTabProps {
  system: SystemStatus;
}

export function AdminSystemTab({ system }: AdminSystemTabProps) {
  const auditModules = [
    { name: "HTTP Security Headers", desc: "HSTS, CSP, X-Frame-Options, X-Content-Type, COOP, Referrer-Policy", status: "Active" },
    { name: "Cookie Hardening & Flags", desc: "Secure, HttpOnly, SameSite strict/lax constraints verification", status: "Active" },
    { name: "CORS & Origin Isolation", desc: "Wildcard origin checks, credential leaks, preflight misconfigurations", status: "Active" },
    { name: "SSL/TLS & Certificate Analysis", desc: "Expiry window, self-signed detection, protocol version deprecation", status: "Active" },
    { name: "Information Leakage & Canaries", desc: "Server disclosure tokens, stack trace signatures, backup file discovery", status: "Active" },
    { name: "OWASP Top 10 Compliance Engine", desc: "Automated standard mapping & remediation guidance generator", status: "Active" },
  ];

  const phishingModules = [
    { name: "Lexical & Entropy Engine", desc: "Shannon entropy, abnormal token depth, suspicious character distribution", status: "Active" },
    { name: "Typosquatting & Brand Impersonator", desc: "Levenshtein distance against 100+ global financial & tech targets", status: "Active" },
    { name: "DNS & IP Intelligence", desc: "Fast-flux domain detection, ASN risk scoring, DNS records verification", status: "Active" },
    { name: "URL Anatomy Analyzer", desc: "TLD reputation, subdomain clustering, scheme obfuscation", status: "Active" },
  ];

  return (
    <div className="space-y-6">
      {/* Engine Architecture Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Vulnerability Auditor Pipeline */}
        <Card className="border-border/60 bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Vulnerability Auditor Subsystems
            </CardTitle>
            <CardDescription className="text-xs">
              Installed passive inspection engines and compliance checks
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {auditModules.map((mod) => (
              <div
                key={mod.name}
                className="flex items-start justify-between rounded-lg border border-border/50 bg-background/50 p-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-foreground">{mod.name}</div>
                  <div className="text-2xs text-muted-foreground">{mod.desc}</div>
                </div>
                <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 text-3xs shrink-0">
                  <CheckCircle2 className="h-2.5 w-2.5 mr-1" />
                  {mod.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Phishing Inspector Pipeline */}
        <Card className="border-border/60 bg-card/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Layers className="h-4 w-4 text-purple-400" />
              Phishing Intelligence Subsystems
            </CardTitle>
            <CardDescription className="text-xs">
              Heuristic engines, machine learning feature extractors, and threat catalogs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {phishingModules.map((mod) => (
              <div
                key={mod.name}
                className="flex items-start justify-between rounded-lg border border-border/50 bg-background/50 p-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-foreground">{mod.name}</div>
                  <div className="text-2xs text-muted-foreground">{mod.desc}</div>
                </div>
                <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 text-3xs shrink-0">
                  <CheckCircle2 className="h-2.5 w-2.5 mr-1" />
                  {mod.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Security Governance & Policies */}
      <Card className="border-border/60 bg-card/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="h-4 w-4 text-amber-400" />
            Security Governance & Operational Controls
          </CardTitle>
          <CardDescription className="text-xs">
            Applied security boundaries, rate limiting quotas, and session policies
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="text-2xs uppercase text-muted-foreground">Session Authentication</div>
              <div className="mt-1 font-semibold text-foreground">JWT HS256 + Redis Revocation</div>
              <div className="mt-0.5 text-2xs text-muted-foreground">Access: 1 hour · Refresh: 30 days</div>
            </div>

            <div className="rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="text-2xs uppercase text-muted-foreground">Global Rate Limiting</div>
              <div className="mt-1 font-semibold text-foreground">Token Bucket via Redis</div>
              <div className="mt-0.5 text-2xs text-muted-foreground">60 req/min per client IP</div>
            </div>

            <div className="rounded-lg border border-border/50 bg-background/50 p-3">
              <div className="text-2xs uppercase text-muted-foreground">Audit Isolation</div>
              <div className="mt-1 font-semibold text-foreground">Asynchronous Celery Pool</div>
              <div className="mt-0.5 text-2xs text-muted-foreground">Solo non-blocking worker queue</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
