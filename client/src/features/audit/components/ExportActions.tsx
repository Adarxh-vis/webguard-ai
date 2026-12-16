import { useState } from "react";
import { Code2, Download, FileJson, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { env } from "@/config/env";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { http } from "@/lib/api/client";
import { getErrorMessage } from "@/lib/api/errors";

interface ExportActionsProps {
  scanId: string;
  className?: string;
}

export function ExportActions({ scanId, className }: ExportActionsProps) {
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [loadingJson, setLoadingJson] = useState(false);
  const [loadingSarif, setLoadingSarif] = useState(false);

  const handleExportPdf = async () => {
    if (!env.features.pdfExport) {
      toast.error("PDF export is disabled");
      return;
    }

    setLoadingPdf(true);
    try {
      const blob = await http.blob(ENDPOINTS.scans.exportPdf(scanId));
      downloadBlob(blob, `webguard-audit-${scanId.slice(0, 8)}.pdf`);
      toast.success("PDF report downloaded");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleExportJson = async () => {
    setLoadingJson(true);
    try {
      const blob = await http.blob(ENDPOINTS.scans.exportJson(scanId));
      downloadBlob(blob, `webguard-audit-${scanId.slice(0, 8)}.json`);
      toast.success("JSON report downloaded");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingJson(false);
    }
  };

  const handleExportSarif = async () => {
    setLoadingSarif(true);
    try {
      const blob = await http.blob(ENDPOINTS.scans.exportSarif(scanId));
      downloadBlob(blob, `webguard-audit-${scanId.slice(0, 8)}.sarif`);
      toast.success("SARIF 2.1.0 report downloaded");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingSarif(false);
    }
  };

  const isLoading = loadingPdf || loadingJson || loadingSarif;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={isLoading}
          className={className}
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="mr-2 h-3.5 w-3.5" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={handleExportPdf} disabled={loadingPdf}>
          <FileText />
          <span>Download PDF</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportJson} disabled={loadingJson}>
          <FileJson />
          <span>Download JSON</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportSarif} disabled={loadingSarif}>
          <Code2 />
          <span>Download SARIF (CI/CD)</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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