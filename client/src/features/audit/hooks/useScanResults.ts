import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import {
  scanDetailSchema,
  type ScanDetail,
} from "@/lib/schemas/scan.schema";

interface UseScanResultsOptions {
  scanId: string | null;
  enabled?: boolean;
}

export function useScanResults({ scanId, enabled = true }: UseScanResultsOptions) {
  return useQuery<ScanDetail>({
    queryKey: scanId
      ? queryKeys.scans.results(scanId)
      : ["scans", "results", "none"],
    enabled: !!scanId && enabled,
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.scans.results(scanId!));
      const result = scanDetailSchema.safeParse(data);
      if (!result.success) {
        console.warn("Scan detail schema parsing warning:", result.error.format());
        return data as ScanDetail;
      }
      return result.data;
    },
    staleTime: 60_000,
  });
}