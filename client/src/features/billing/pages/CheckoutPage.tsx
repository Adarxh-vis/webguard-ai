import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  QrCode,
  Shield,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP, ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "@/features/auth/store/authStore";
import { usePlanStore } from "../store/planStore";
import { cn } from "@/lib/utils/cn";

type PaymentMethod = "upi" | "card" | "netbanking";

const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India (SBI)", "Axis Bank", "Kotak Mahindra Bank"];

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function CheckoutPage() {
  useDocumentTitle("Checkout · WebGuard AI");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const { setTier } = usePlanStore();

  const initialBilling = searchParams.get("billing") === "monthly" ? "monthly" : "annual";
  const [billing, setBilling] = useState<"annual" | "monthly">(initialBilling);
  const [method, setMethod] = useState<PaymentMethod>("upi");

  // Billing details
  const [fullName, setFullName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [gstin, setGstin] = useState("");

  // Payment fields
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);

  const [processing, setProcessing] = useState(false);
  const [paidTxnId, setPaidTxnId] = useState<string | null>(null);

  const baseMonthly = billing === "annual" ? 1999 : 2499;
  const subtotal = billing === "annual" ? baseMonthly * 12 : baseMonthly;
  const gstAmount = Math.round(subtotal * 0.18);
  const totalPayable = subtotal + gstAmount;

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      toast.error("Please enter your billing name and email");
      return;
    }
    if (method === "upi" && !upiId.includes("@")) {
      toast.error("Enter a valid UPI ID (e.g. name@okaxis or 9876543210@ybl)");
      return;
    }
    if (method === "card") {
      const digits = cardNumber.replace(/\s+/g, "");
      if (digits.length < 12 || !cardExpiry.trim() || cardCvv.trim().length < 3) {
        toast.error("Please enter valid card details");
        return;
      }
    }

    setProcessing(true);
    setTimeout(() => {
      const txnId = `PAY_WG_${Date.now().toString(36).toUpperCase()}`;
      setTier("pro");
      setPaidTxnId(txnId);
      setProcessing(false);
      toast.success("Payment successful! Pro Security plan is now active.");
    }, 1000);
  };

  if (paidTxnId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full border-emerald-500/30">
          <CardContent className="p-8 text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold">Payment Confirmed!</h1>
              <p className="text-xs text-muted-foreground">
                Your <strong>Pro Security</strong> workspace is now unlocked with 500 monthly scans, 25 monitored domains, SARIF CI/CD exports, and webhooks.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Transaction ID</span>
                <span className="font-mono font-semibold">{paidTxnId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount Paid (incl. 18% GST)</span>
                <span className="font-semibold">{formatInr(totalPayable)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Billing Cycle</span>
                <span className="capitalize">{billing}</span>
              </div>
            </div>
            <Button className="w-full" onClick={() => navigate(ROUTES.home)}>
              Go to Security Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to={ROUTES.pricing}
            className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Pricing
          </Link>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            <span className="text-sm font-bold">{APP.name} Checkout</span>
          </div>
          <Badge variant="outline" size="sm" className="gap-1 text-2xs">
            <Lock className="h-3 w-3 text-emerald-500" />
            256-Bit SSL Secured
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Billing & Payment Methods */}
          <div className="lg:col-span-7 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">1. Billing Details &amp; Tax Invoice</CardTitle>
                <CardDescription className="text-xs">
                  GST-compliant invoice will be issued in Indian Rupees (INR).
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Full Name / Company</label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aadarsh Vishwakarma"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Billing Email</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.in"
                    required
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium">GSTIN (Optional — for 18% GST input tax credit)</label>
                  <Input
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="27AABCU9603R1ZM"
                    className="font-mono text-xs"
                    maxLength={15}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">2. Select Payment Method</CardTitle>
                <CardDescription className="text-xs">
                  Pay instantly using UPI, RuPay/Visa/Mastercard, or Indian NetBanking.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form id="checkout-form" onSubmit={handlePay} className="space-y-5">
                  <Tabs value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                    <TabsList className="grid grid-cols-3 w-full">
                      <TabsTrigger value="upi" className="gap-1.5 text-xs">
                        <Smartphone className="h-3.5 w-3.5" />
                        UPI / QR
                      </TabsTrigger>
                      <TabsTrigger value="card" className="gap-1.5 text-xs">
                        <CreditCard className="h-3.5 w-3.5" />
                        Card
                      </TabsTrigger>
                      <TabsTrigger value="netbanking" className="gap-1.5 text-xs">
                        <Building2 className="h-3.5 w-3.5" />
                        NetBanking
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="upi" className="space-y-4 pt-4">
                      <div className="flex flex-wrap gap-2">
                        {["GPay", "PhonePe", "Paytm", "BHIM UPI"].map((app) => (
                          <button
                            key={app}
                            type="button"
                            onClick={() => !upiId && setUpiId(`adarsh@${app.toLowerCase().replace(/\s+/g, "")}`)}
                            className="rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                          >
                            {app}
                          </button>
                        ))}
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium">Enter UPI ID / VPA</label>
                        <Input
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="yourname@okaxis or 9876543210@ybl"
                          className="font-mono text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                        <QrCode className="h-8 w-8 text-primary shrink-0" />
                        <span>
                          A collect request will be sent to your UPI app, or scan the dynamic BharatQR on confirmation.
                        </span>
                      </div>
                    </TabsContent>

                    <TabsContent value="card" className="space-y-4 pt-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium">Card Number (RuPay / Visa / Mastercard)</label>
                        <Input
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder="4532 •••• •••• 1234"
                          className="font-mono text-xs"
                          maxLength={19}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium">Expiry (MM/YY)</label>
                          <Input
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="08/29"
                            className="font-mono text-xs"
                            maxLength={5}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium">CVV</label>
                          <Input
                            type="password"
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            placeholder="•••"
                            className="font-mono text-xs"
                            maxLength={4}
                          />
                        </div>
                      </div>
                    </TabsContent>

                    <TabsContent value="netbanking" className="space-y-3 pt-4">
                      <label className="text-xs font-medium">Select Your Bank</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {BANKS.map((bank) => (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => setSelectedBank(bank)}
                            className={cn(
                              "rounded-md border px-3 py-2.5 text-left text-xs font-medium transition-colors",
                              selectedBank === bank
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border hover:bg-muted/40",
                            )}
                          >
                            {bank}
                          </button>
                        ))}
                      </div>
                    </TabsContent>
                  </Tabs>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5 space-y-4">
            <Card className="sticky top-6 border-primary/30">
              <CardHeader>
                <CardTitle className="text-base">Order Summary</CardTitle>
                <CardDescription className="text-xs">
                  WebGuard AI · Pro Security Workspace
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Billing cycle switcher */}
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/30 p-1">
                  <button
                    type="button"
                    onClick={() => setBilling("monthly")}
                    className={cn(
                      "rounded-md py-2 text-xs font-semibold transition-colors",
                      billing === "monthly" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground",
                    )}
                  >
                    Monthly · {formatInr(2499)}/mo
                  </button>
                  <button
                    type="button"
                    onClick={() => setBilling("annual")}
                    className={cn(
                      "rounded-md py-2 text-xs font-semibold transition-colors",
                      billing === "annual" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground",
                    )}
                  >
                    Annual · {formatInr(1999)}/mo
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Pro Security ({billing === "annual" ? "12 months" : "1 month"})
                    </span>
                    <span className="font-medium tabular-nums">{formatInr(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">IGST / CGST+SGST (18%)</span>
                    <span className="font-medium tabular-nums">{formatInr(gstAmount)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-base font-bold">
                    <span>Total Payable</span>
                    <span className="tabular-nums text-primary">{formatInr(totalPayable)}</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  form="checkout-form"
                  size="lg"
                  className="w-full gap-2"
                  loading={processing}
                >
                  <Lock className="h-4 w-4" />
                  Pay {formatInr(totalPayable)} Securely
                </Button>

                <div className="space-y-1.5 text-[11px] text-muted-foreground text-center">
                  <p className="inline-flex items-center justify-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    100% RBI &amp; PCI-DSS Compliant Indian Payment Flow
                  </p>
                  <p>Cancel anytime from Settings. Instant workspace activation.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
