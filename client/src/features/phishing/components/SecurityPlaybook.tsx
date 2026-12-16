import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, Flag, KeyRound, ShieldBan, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { PhishingVerdict } from "@/types/common";

interface SecurityPlaybookProps {
  verdict: PhishingVerdict;
  url: string;
  brand?: string | null;
}

export function SecurityPlaybook({ verdict, url, brand }: SecurityPlaybookProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyAlert = () => {
    const text = `🚨 SECURITY ALERT: Phishing link detected!\n\nTarget URL: ${url}\nVerdict: ${verdict}\n${
      brand ? `Targeting Brand: ${brand}\n` : ""
    }Recommendation: Do NOT open this URL or submit credentials.\n\nVerified via WebGuard AI.`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Security warning copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const isDangerous = verdict === "PHISHING" || verdict === "SUSPICIOUS";

  return (
    <Card className="border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            {isDangerous ? (
              <ShieldBan className="h-4 w-4 text-red-400" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            )}
            Incident Response Playbook & Action Checklist
          </CardTitle>
          <Button variant="outline" size="sm" onClick={handleCopyAlert} className="h-7 text-xs">
            <Copy className="mr-1.5 h-3 w-3" />
            {copied ? "Copied Alert!" : "Copy Warning Note"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {isDangerous ? (
            <>
              <div className="flex items-start gap-2.5 rounded-md bg-red-500/10 p-2.5 text-xs text-red-200 border border-red-500/20">
                <KeyRound className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-red-100">Step 1: Immediate Credential Containment</p>
                  <p className="text-red-300/80">
                    If you entered your password or 2FA code on this site, immediately reset your password on the official website and terminate active login sessions.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-md bg-muted/40 p-2.5 text-xs text-muted-foreground border border-border">
                <Flag className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-foreground">Step 2: Report Threat to Security Authorities</p>
                  <p>
                    Report this malicious URL to protect other users worldwide:
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a
                      href={`https://safebrowsing.google.com/safebrowsing/report_phish/?url=${encodeURIComponent(url)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-2xs font-medium text-foreground hover:bg-muted/80"
                    >
                      Google Safe Browsing <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <a
                      href="https://www.apwg.org/reportphishing"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-2xs font-medium text-foreground hover:bg-muted/80"
                    >
                      APWG Anti-Phishing <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-2.5 rounded-md bg-emerald-500/10 p-2.5 text-xs text-emerald-200 border border-emerald-500/20">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-100">Clean Destination Confirmed</p>
                <p className="text-emerald-300/80">
                  No deception or credential theft patterns were detected. Always verify that HTTPS remains locked in your browser address bar.
                </p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
