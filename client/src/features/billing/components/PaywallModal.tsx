import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Crown, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ROUTES } from "@/config/constants";
import { usePlanStore } from "../store/planStore";
import { cn } from "@/lib/utils/cn";

const PRO_HIGHLIGHTS = [
  "Unlimited comprehensive OWASP, DNS & tech-stack audits",
  "Up to 25 monitored target domains with grade tracking",
  "Bulk Phishing Batch Inspector (20+ URLs) & redirect tracing",
  "Side-by-side Scan Comparison diffs & regression alerts",
  "SARIF 2.1.0 CI/CD exports & Slack/Discord signed webhooks",
  "Executive PDF compliance reports with remediation snippets",
];

export function PaywallModal() {
  const navigate = useNavigate();
  const { tier, paywallOpen, paywallFeature, closePaywall } = usePlanStore();
  const [annual, setAnnual] = useState(true);

  const price = annual ? "₹1,999" : "₹2,499";

  const handleProceedToPayment = () => {
    closePaywall();
    navigate(`${ROUTES.checkout}?plan=pro&billing=${annual ? "annual" : "monthly"}`);
  };

  return (
    <Dialog open={paywallOpen} onOpenChange={(open) => !open && closePaywall()}>
      <DialogContent className="max-w-xl p-0 overflow-hidden">
        {/* Top gradient banner */}
        <div className="bg-gradient-to-br from-primary/20 via-purple-500/10 to-background border-b border-border px-6 py-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <Badge className="bg-primary/20 text-primary border-primary/30 gap-1">
              <Crown className="h-3 w-3" />
              WebGuard Pro Security
            </Badge>
            <div className="flex items-center gap-1 rounded-full border border-border bg-background/80 p-0.5 text-2xs">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-medium transition-colors",
                  !annual ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 font-medium transition-colors",
                  annual ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                Annual · Save 20%
              </button>
            </div>
          </div>

          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-xl font-bold">
              {paywallFeature
                ? `Unlock ${paywallFeature} with Pro`
                : "Upgrade to Continuous Security Monitoring"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Eliminate manual security triage with automated attack surface monitoring, CI/CD SARIF gates, and unlimited team reports.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="p-6 space-y-5">
          {/* Price row */}
          <div className="flex items-baseline justify-between rounded-xl border border-primary/25 bg-primary/5 p-4">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold tracking-tight">{price}</span>
                <span className="text-xs text-muted-foreground">/ workspace / month</span>
              </div>
              <p className="text-2xs text-muted-foreground mt-0.5">
                {annual ? "Billed ₹23,988 annually (+18% GST)" : "Billed monthly (+18% GST) · Cancel anytime"}
              </p>
            </div>
            <Badge variant="safe" size="sm" className="gap-1">
              <Sparkles className="h-3 w-3" />
              UPI · Card · NetBanking
            </Badge>
          </div>

          {/* Feature checklist */}
          <ul className="grid grid-cols-1 gap-2.5 text-xs">
            {PRO_HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                  <Check className="h-3 w-3" />
                </span>
                <span className="text-foreground">{item}</span>
              </li>
            ))}
          </ul>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {tier === "pro" ? (
              <Button className="flex-1" disabled>
                <ShieldCheck className="mr-2 h-4 w-4" />
                Pro Plan Already Active
              </Button>
            ) : (
              <Button className="flex-1 gap-2" onClick={handleProceedToPayment}>
                <Zap className="h-4 w-4" />
                Proceed to Checkout ({price}/mo)
              </Button>
            )}
            <Button variant="outline" onClick={closePaywall}>
              Maybe Later
            </Button>
          </div>

          {/* Trust footer */}
          <div className="flex flex-wrap items-center justify-center gap-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3" /> No credit card required for trial
            </span>
            <span>SOC 2 Type II Aligned</span>
            <span>OWASP Top 10 Coverage</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
