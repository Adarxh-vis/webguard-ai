import { useState } from "react";
import { Copy, Download, FileJson, FileText, Layers, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/common/PageHeader";
import { CopyButton } from "@/components/common/CopyButton";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getErrorMessage } from "@/lib/api/errors";
import { usePhishingAnalysis } from "../hooks/usePhishingAnalysis";
import { useRecentPhishingScans } from "../hooks/useRecentPhishingScans";
import { UrlInputForm } from "../components/UrlInputForm";
import { VerdictBanner } from "../components/VerdictBanner";
import { RiskMeter } from "../components/RiskMeter";
import { FeatureGrid } from "../components/FeatureGrid";
import { HeuristicFlags } from "../components/HeuristicFlags";
import { BrandAlertBanner } from "../components/BrandAlertBanner";
import { UrlAnatomyCard } from "../components/UrlAnatomyCard";
import { RedirectChainCard } from "../components/RedirectChainCard";
import { SecurityPlaybook } from "../components/SecurityPlaybook";
import {
  phishingBulkResponseSchema,
  type PhishingAnalysisResponse,
  type PhishingBulkResponse,
} from "@/lib/schemas/phishing.schema";
import { normalizeUrl, urlSchema } from "@/lib/utils/validators";
import { formatRelative, truncateMiddle } from "@/lib/utils/format";
import { VERDICT_CONFIG } from "@/lib/utils/severity";
import { cn } from "@/lib/utils/cn";

export function PhishingPage() {
  useDocumentTitle("Phishing Inspector");

  const [result, setResult] = useState<PhishingAnalysisResponse | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [scanTab, setScanTab] = useState<"single" | "bulk">("single");
  const [bulkInput, setBulkInput] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResult, setBulkResult] = useState<PhishingBulkResponse | null>(null);

  const analysis = usePhishingAnalysis({
    onSuccess: (data) => setResult(data),
  });

  const { data: recent, refetch: refetchRecent } = useRecentPhishingScans(6);

  const handleAnalyze = (url: string) => {
    analysis.mutate({ url });
  };

  const handleBulkAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.error("Paste at least one URL (one per line)");
      return;
    }
    if (lines.length > 20) {
      toast.error("Maximum 20 URLs per batch");
      return;
    }

    const normalized: string[] = [];
    for (const line of lines) {
      const candidate = normalizeUrl(line);
      const parsed = urlSchema.safeParse(candidate);
      if (!parsed.success) {
        toast.error(`Invalid URL: ${line}`);
        return;
      }
      normalized.push(candidate);
    }

    setBulkLoading(true);
    try {
      const raw = await http.post<unknown>(ENDPOINTS.phishing.bulk, { urls: normalized });
      const parsed = phishingBulkResponseSchema.parse(raw);
      setBulkResult(parsed);
      refetchRecent();
      toast.success(`Analyzed ${parsed.total} URLs`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBulkLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    analysis.reset();
  };

  const handleDownloadPdf = async (scanId?: string | null) => {
    const id = scanId || result?.scan_id;
    if (!id) {
      toast.error("Scan ID not available for PDF export");
      return;
    }
    setDownloadingPdf(true);
    try {
      const blob = await http.blob(ENDPOINTS.scans.exportPdf(id));
      downloadBlob(blob, `webguard-phishing-${id.slice(0, 8)}.pdf`);
      toast.success("PDF report downloaded");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `phishing-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Phishing Inspector"
        description="Analyze any URL for phishing indicators using our ML engine and heuristic rules."
        actions={
          result && (
            <>
              <Button variant="outline" size="sm" onClick={handleReset}>
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Clear
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" disabled={downloadingPdf}>
                    {downloadingPdf ? (
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="mr-2 h-3.5 w-3.5" />
                    )}
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => handleDownloadPdf()}
                    disabled={downloadingPdf || !result.scan_id}
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Download PDF</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleDownloadJson}>
                    <FileJson className="mr-2 h-4 w-4" />
                    <span>Download JSON</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )
        }
      />

      <Tabs value={scanTab} onValueChange={(v) => setScanTab(v as "single" | "bulk")} className="space-y-4">
        <TabsList>
          <TabsTrigger value="single" className="gap-1.5 text-xs">
            <Search className="h-3.5 w-3.5" />
            Single URL Inspector
          </TabsTrigger>
          <TabsTrigger value="bulk" className="gap-1.5 text-xs">
            <Layers className="h-3.5 w-3.5" />
            Bulk Batch Scanner (Up to 20 URLs)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <UrlInputForm
                onSubmit={handleAnalyze}
                loading={analysis.isPending}
                initialValue={result?.url ?? ""}
              />
            </CardContent>
          </Card>

          {result && (
            <div className="space-y-4">
              <VerdictBanner
                verdict={result.verdict}
                score={result.score}
                flagCount={result.flags.length}
              />

              {result.impersonated_brand && (
                <BrandAlertBanner brand={result.impersonated_brand} />
              )}

              {/* VirusTotal-style Tabbed Forensic Drill-Down */}
              <Tabs defaultValue="detection" className="space-y-4">
                <TabsList variant="underline">
                  <TabsTrigger variant="underline" value="detection">
                    Detection &amp; Risk ({result.flags.length})
                  </TabsTrigger>
                  <TabsTrigger variant="underline" value="details">
                    URL Anatomy &amp; DNS
                  </TabsTrigger>
                  <TabsTrigger variant="underline" value="redirects">
                    Redirect Chain ({result.redirect_chain?.length ?? 1})
                  </TabsTrigger>
                  <TabsTrigger variant="underline" value="playbook">
                    Response Playbook
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="detection" className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-1">
                      <CardHeader>
                        <CardTitle>Risk Assessment</CardTitle>
                      </CardHeader>
                      <CardContent className="flex flex-col items-center gap-4">
                        <RiskMeter score={result.score} size={200} />

                        <Separator />

                        <div className="w-full space-y-2 text-xs">
                          <StatRow label="Confidence" value={`${(result.confidence * 100).toFixed(1)}%`} />
                          <StatRow label="Model" value={result.model_version} />
                          <StatRow
                            label="Analyzed"
                            value={formatRelative(result.analyzed_at)}
                          />
                        </div>

                        <div className="w-full space-y-2 pt-2">
                          <div className="flex items-center justify-between gap-2 rounded-md bg-muted/50 p-2">
                            <span className="truncate font-mono text-xs">
                              {truncateMiddle(result.url, 45)}
                            </span>
                            <CopyButton value={result.url} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <div className="space-y-4 lg:col-span-2">
                      <HeuristicFlags flags={result.flags} />
                      <Card>
                        <CardHeader>
                          <CardTitle>URL Feature Signals</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <FeatureGrid features={result.features} />
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="details" className="space-y-4">
                  {result.url_anatomy ? (
                    <UrlAnatomyCard
                      anatomy={result.url_anatomy}
                      dnsIntel={result.dns_intel}
                    />
                  ) : (
                    <Card>
                      <CardContent className="p-6 text-xs text-muted-foreground">
                        Detailed URL anatomy telemetry was not returned for this target.
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="redirects" className="space-y-4">
                  <RedirectChainCard hops={result.redirect_chain} />
                </TabsContent>

                <TabsContent value="playbook" className="space-y-4">
                  <SecurityPlaybook
                    verdict={result.verdict}
                    url={result.url}
                    brand={result.impersonated_brand}
                  />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </TabsContent>

        <TabsContent value="bulk" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bulk URL Threat Triage</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleBulkAnalyze} className="space-y-3">
                <textarea
                  rows={5}
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder={"https://github.com\nhttp://paypal-security-verify.account-update.tk/login\nhttp://bit.ly/account-update-3849"}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  disabled={bulkLoading}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    Enter one URL per line (maximum 20 URLs per batch).
                  </span>
                  <Button type="submit" loading={bulkLoading} size="sm">
                    Run Batch Analysis
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {bulkResult && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-base">
                  Batch Results ({bulkResult.total})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="safe" size="sm">{bulkResult.legitimate} Safe</Badge>
                  <Badge variant="suspicious" size="sm">{bulkResult.suspicious} Suspicious</Badge>
                  <Badge variant="malicious" size="sm">{bulkResult.phishing} Phishing</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {bulkResult.items.map((item, idx) => {
                    const config = VERDICT_CONFIG[item.verdict];
                    return (
                      <li key={idx} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="truncate font-mono text-foreground">{item.url}</p>
                          <p className="text-2xs text-muted-foreground">
                            {item.flags_count} heuristic flag(s)
                            {item.impersonated_brand ? ` · Brand: ${item.impersonated_brand}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge
                            variant={
                              item.verdict === "PHISHING"
                                ? "malicious"
                                : item.verdict === "SUSPICIOUS"
                                  ? "suspicious"
                                  : "safe"
                            }
                            size="sm"
                          >
                            {config.label}
                          </Badge>
                          <span className={cn("font-semibold tabular-nums", config.text)}>
                            {item.score}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {!result && !analysis.isPending && recent && recent.items.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Recent Analyses</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => refetchRecent()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Refresh
            </Button>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {recent.items.map((item) => {
                const config = VERDICT_CONFIG[item.verdict];
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-xs">
                        {truncateMiddle(item.url, 60)}
                      </p>
                      <p className="text-2xs text-muted-foreground">
                        {formatRelative(item.analyzed_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          item.verdict === "PHISHING"
                            ? "malicious"
                            : item.verdict === "SUSPICIOUS"
                              ? "suspicious"
                              : "safe"
                        }
                        size="sm"
                      >
                        {config.label}
                      </Badge>
                      <span
                        className={cn(
                          "text-xs font-semibold tabular-nums",
                          config.text,
                        )}
                      >
                        {item.score}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        title="Download PDF Report"
                        onClick={() => handleDownloadPdf(item.id)}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}