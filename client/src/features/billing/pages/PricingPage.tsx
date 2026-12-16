import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Check,
  Crown,
  Minus,
  Shield,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP, ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/features/auth/store/authStore";
import { usePlanStore, type PlanTier } from "../store/planStore";
import { cn } from "@/lib/utils/cn";

const COMPARISON_ROWS: Array<{
  feature: string;
  starter: string | boolean;
  pro: string | boolean;
  enterprise: string | boolean;
}> = [
  { feature: "Monthly Vulnerability & Phishing Scans", starter: "10 / mo", pro: "500 / mo", enterprise: "Unlimited" },
  { feature: "Monitored Target Domains", starter: "Up to 2", pro: "Up to 25", enterprise: "Unlimited" },
  { feature: "OWASP Headers, SSL/TLS & Cookie Audits", starter: true, pro: true, enterprise: true },
  { feature: "DNS Email Security (SPF, DMARC, CAA)", starter: true, pro: true, enterprise: true },
  { feature: "Comprehensive Mode (Canary & API Exposure)", starter: false, pro: true, enterprise: true },
  { feature: "Bulk Phishing Scanner & Redirect Tracer", starter: "5 URLs", pro: "20 URLs", enterprise: "100+ URLs" },
  { feature: "Scan Comparison Diffs (Fixed vs New)", starter: false, pro: true, enterprise: true },
  { feature: "SARIF 2.1.0 CI/CD & GitHub Actions Gate", starter: false, pro: true, enterprise: true },
  { feature: "Slack / Discord Signed Webhooks", starter: false, pro: true, enterprise: true },
  { feature: "Immutable Security Audit Logs & RBAC", starter: false, pro: false, enterprise: true },
  { feature: "Dedicated Celery Queues & Custom SLA", starter: false, pro: false, enterprise: true },
];

export function PricingPage() {
  useDocumentTitle("Pricing & Plans");
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { tier, setTier } = usePlanStore();
  const [annual, setAnnual] = useState(true);

  const proPrice = annual ? "₹1,999" : "₹2,499";

  const handleSelectPlan = (selected: PlanTier) => {
    if (!isAuthenticated) {
      navigate(ROUTES.register);
      return;
    }
    if (selected === "enterprise") {
      toast.info("Enterprise inquiry noted — contact security@webguard.ai for custom SLA provisioning.");
      return;
    }
    if (selected === "pro") {
      navigate(`${ROUTES.checkout}?plan=pro&billing=${annual ? "annual" : "monthly"}`);
      return;
    }
    setTier("starter");
    toast.success("Switched workspace to Starter (Free) plan.");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top nav when viewed outside AppShell */}
      {!isAuthenticated ? (
        <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-lg">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
            <Link to={ROUTES.home} className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Shield className="h-4 w-4" />
              </div>
              <span className="font-bold tracking-tight">{APP.name}</span>
            </Link>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" asChild>
                <Link to={ROUTES.login}>Sign in</Link>
              </Button>
              <Button size="sm" asChild>
                <Link to={ROUTES.register}>Start Free</Link>
              </Button>
            </div>
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-lg">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
            <Link to={ROUTES.home} className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground">
              ← Back to Security Dashboard
            </Link>
            <Badge variant="outline" size="sm">
              Active Plan: {tier.toUpperCase()}
            </Badge>
          </div>
        </header>
      )}

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-12">
        {/* Header */}
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <Badge variant="outline" className="gap-1.5 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Transparent Security Pricing
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Protect every domain and link — start free, scale with your team
          </h1>
          <p className="text-sm text-muted-foreground">
            Compare plans designed for solo builders, growing AppSec teams, and enterprise security operations.
          </p>

          {/* Annual / Monthly toggle */}
          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                !annual ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1.5",
                annual ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              Annual
              <Badge variant="safe" size="sm">Save 20%</Badge>
            </button>
          </div>
        </div>

        {/* 3 Plan Cards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Starter */}
          <Card className={cn("flex flex-col justify-between", isAuthenticated && tier === "starter" && "border-primary/50")}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Starter</CardTitle>
                {isAuthenticated && tier === "starter" && (
                  <Badge variant="outline" size="sm">Current Plan</Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                For individual developers evaluating web security &amp; phishing URLs.
              </CardDescription>
              <div className="pt-4">
                <span className="text-4xl font-extrabold">₹0</span>
                <span className="text-xs text-muted-foreground"> / forever</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <ul className="space-y-2.5 text-xs">
                <PlanBullet text="10 scans per month" />
                <PlanBullet text="Up to 2 monitored target domains" />
                <PlanBullet text="Standard header, TLS & DNS audits" />
                <PlanBullet text="Single URL ML phishing inspection" />
                <PlanBullet text="JSON report downloads" />
              </ul>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => handleSelectPlan("starter")}
                disabled={isAuthenticated && tier === "starter"}
              >
                {isAuthenticated && tier === "starter" ? "Active Plan" : "Get Started Free"}
              </Button>
            </CardContent>
          </Card>

          {/* Pro Security */}
          <Card className="relative flex flex-col justify-between border-primary shadow-lg shadow-primary/10">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <Badge className="bg-primary text-primary-foreground shadow-sm gap-1 px-3">
                <Crown className="h-3 w-3" /> Most Popular
              </Badge>
            </div>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Pro Security</CardTitle>
                {isAuthenticated && tier === "pro" && (
                  <Badge variant="safe" size="sm">Current Plan</Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                For AppSec &amp; DevOps teams automating continuous posture &amp; CI/CD gates.
              </CardDescription>
              <div className="pt-4">
                <span className="text-4xl font-extrabold">{proPrice}</span>
                <span className="text-xs text-muted-foreground"> / workspace / mo (+ GST)</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <ul className="space-y-2.5 text-xs">
                <PlanBullet text="500 scans per month" />
                <PlanBullet text="Up to 25 monitored target domains" />
                <PlanBullet text="Comprehensive mode (Canary XSS & API exposure)" />
                <PlanBullet text="Bulk Phishing Scanner (20 URLs) & Redirect Tracer" />
                <PlanBullet text="Scan Comparison Diffs, PDF & SARIF 2.1.0 CI/CD" />
                <PlanBullet text="Slack / Discord HMAC-signed webhooks" />
              </ul>
              <Button
                className="w-full gap-2"
                onClick={() => handleSelectPlan("pro")}
                disabled={isAuthenticated && tier === "pro"}
              >
                <Zap className="h-4 w-4" />
                {isAuthenticated && tier === "pro" ? "Pro Active" : "Proceed to Payment"}
              </Button>
            </CardContent>
          </Card>

          {/* Enterprise */}
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  Enterprise
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                For security operations centers requiring full governance, audit logs, and SLAs.
              </CardDescription>
              <div className="pt-4">
                <span className="text-4xl font-extrabold">Custom</span>
                <span className="text-xs text-muted-foreground"> / annual contract</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <ul className="space-y-2.5 text-xs">
                <PlanBullet text="Unlimited scans & monitored domains" />
                <PlanBullet text="Immutable Security Audit Logs & RBAC" />
                <PlanBullet text="Dedicated Celery worker pools & private runners" />
                <PlanBullet text="SSO / SAML & custom data residency" />
                <PlanBullet text="Executive compliance & 24/7 SLA support" />
              </ul>
              <Button variant="outline" className="w-full gap-2" onClick={() => handleSelectPlan("enterprise")}>
                Contact Security Sales <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Feature Comparison Matrix */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Full Plan Comparison
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="py-3 pr-4 font-semibold">Capability</th>
                    <th className="py-3 px-4 text-center font-semibold">Starter</th>
                    <th className="py-3 px-4 text-center font-semibold text-primary">Pro Security</th>
                    <th className="py-3 pl-4 text-center font-semibold">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-muted/20">
                      <td className="py-3 pr-4 font-medium text-foreground">{row.feature}</td>
                      <td className="py-3 px-4 text-center">{renderCell(row.starter)}</td>
                      <td className="py-3 px-4 text-center">{renderCell(row.pro)}</td>
                      <td className="py-3 pl-4 text-center">{renderCell(row.enterprise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PlanBullet({ text }: { text: string }) {
  return (
    <li className="flex items-start gap-2">
      <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
      <span>{text}</span>
    </li>
  );
}

function renderCell(val: string | boolean) {
  if (val === true) {
    return <Check className="mx-auto h-4 w-4 text-emerald-500" />;
  }
  if (val === false) {
    return <Minus className="mx-auto h-4 w-4 text-muted-foreground/50" />;
  }
  return <span className="font-semibold text-foreground">{val}</span>;
}
