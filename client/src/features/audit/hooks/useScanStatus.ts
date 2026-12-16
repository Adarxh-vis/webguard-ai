import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import {
  scanStatusResponseSchema,
  type ScanStatusResponse,
} from "@/lib/schemas/scan.schema";

interface UseScanStatusOptions {
  scanId: string | null;
  enabled?: boolean;
  pollWhileRunning?: boolean;
}

const TERMINAL_STATUSES = new Set(["COMPLETED", "FAILED"]);

export function useScanStatus({
  scanId,
  enabled = true,
  pollWhileRunning = true,
}: UseScanStatusOptions) {
  return useQuery<ScanStatusResponse>({
    queryKey: scanId ? queryKeys.scans.status(scanId) : ["scans", "status", "none"],
    enabled: !!scanId && enabled,
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.scans.status(scanId!));
      return scanStatusResponseSchema.parse(data);
    },
    refetchInterval: (query) => {
      if (!pollWhileRunning) return false;
      const status = query.state.data?.status;
      if (!status || TERMINAL_STATUSES.has(status)) return false;
      return 2000;
    },
  });
}