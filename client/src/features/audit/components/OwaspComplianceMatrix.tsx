import { CheckCircle2, AlertTriangle, XCircle, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Finding } from "@/lib/schemas/finding.schema";

interface OwaspComplianceMatrixProps {
  findings: Finding[];
  className?: string;
}

interface OwaspItem {
  id: string;
  code: string;
  title: string;
  matches: (f: Finding) => boolean;
}

const OWASP_CATEGORIES: OwaspItem[] = [
  {
    id: "a01",
    code: "A01:2021",
    title: "Broken Access Control (CORS & Endpoints)",
    matches: (f) =>
      f.category.includes("CORS") ||
      f.title.toLowerCase().includes("cors") ||
      (f.cwe_id || "").includes("CWE-942") ||
      (f.cwe_id || "").includes("CWE-200"),
  },
  {
    id: "a02",
    code: "A02:2021",
    title: "Cryptographic Failures (SSL/TLS & HSTS)",
    matches: (f) =>
      f.category.includes("SSL") ||
      f.title.toLowerCase().includes("hsts") ||
      f.title.toLowerCase().includes("ssl") ||
      f.title.toLowerCase().includes("transport-security") ||
      (f.cwe_id || "").includes("CWE-319") ||
      (f.cwe_id || "").includes("CWE-295"),
  },
  {
    id: "a03",
    code: "A03:2021",
    title: "Injection & Script Execution (CSP & Canary)",
    matches: (f) =>
      f.title.toLowerCase().includes("content-security-policy") ||
      f.category.includes("INPUT_VALIDATION") ||
      (f.cwe_id || "").includes("CWE-79") ||
      (f.cwe_id || "").includes("CWE-1021"),
  },
  {
    id: "a05",
    code: "A05:2021",
    title: "Security Misconfiguration (Headers & Leaks)",
    matches: (f) =>
      f.category.includes("HEADER") ||
      f.category.includes("INFO_DISCLOSURE") ||
      f.title.toLowerCase().includes("frame-options") ||
      f.title.toLowerCase().includes("nosniff") ||
      (f.cwe_id || "").includes("CWE-693") ||
      (f.cwe_id || "").includes("CWE-538"),
  },
  {
    id: "a07",
    code: "A07:2021",
    title: "Identification & Auth Failures (Cookie Flags)",
    matches: (f) =>
      f.category.includes("COOKIE") ||
      f.category.includes("AUTHENTICATION") ||
      f.category.includes("SESSION") ||
      (f.cwe_id || "").includes("CWE-614") ||
      (f.cwe_id || "").includes("CWE-1004"),
  },
];

export function OwaspComplianceMatrix({ findings, className }: OwaspComplianceMatrixProps) {
  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            OWASP Top 10 Compliance Matrix
          </CardTitle>
          <span className="text-2xs text-muted-foreground">
            Standard Application Security Verification
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {OWASP_CATEGORIES.map((cat) => {
            const matchingFindings = findings.filter(cat.matches);
            const count = matchingFindings.length;
            const hasCritical = matchingFindings.some(
              (f) => f.severity === "CRITICAL" || f.severity === "HIGH",
            );
            const status =
              count === 0
                ? "PASS"
                : hasCritical
                  ? "FAIL"
                  : "WARNING";

            return (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-lg border border-border bg-muted/30 p-3 space-y-2 hover:bg-muted/50 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-mono text-2xs font-bold text-primary">
                      {cat.code}
                    </span>
                    {status === "PASS" && (
                      <Badge variant="outline" size="sm" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-2xs">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Compliant
                      </Badge>
                    )}
                    {status === "WARNING" && (
                      <Badge variant="outline" size="sm" className="bg-amber-500/10 text-amber-300 border-amber-500/20 text-2xs">
                        <AlertTriangle className="mr-1 h-3 w-3" />
                        {count} Advisory
                      </Badge>
                    )}
                    {status === "FAIL" && (
                      <Badge variant="outline" size="sm" className="bg-red-500/10 text-red-400 border-red-500/20 text-2xs">
                        <XCircle className="mr-1 h-3 w-3" />
                        {count} Non-Compliant
                      </Badge>
                    )}
                  </div>
                  <h4 className="text-xs font-medium text-foreground line-clamp-2">
                    {cat.title}
                  </h4>
                </div>
                <div className="text-2xs text-muted-foreground pt-1 border-t border-border/50">
                  {count === 0 ? "0 issues detected" : `${count} associated finding${count === 1 ? "" : "s"}`}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
