import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import {
  scanListResponseSchema,
  type ScanListResponse,
} from "@/lib/schemas/scan.schema";
import type { ScanFilters } from "@/lib/schemas/scan.schema";
import type { HistoryFilterState } from "../types";

function toApiFilters(state: HistoryFilterState): ScanFilters {
  const filters: ScanFilters = {
    page: state.page,
    page_size: state.pageSize,
    sort: state.sort,
    order: state.order,
  };

  if (state.search.trim()) filters.search = state.search.trim();
  if (state.scanType !== "ALL") filters.scan_type = state.scanType;
  if (state.status !== "ALL") filters.status = state.status;

  if (state.dateRange !== "all") {
    const days = state.dateRange === "7d" ? 7 : state.dateRange === "30d" ? 30 : 90;
    const from = new Date();
    from.setDate(from.getDate() - days);
    filters.date_from = from.toISOString();
  }

  return filters;
}

function buildQueryString(filters: ScanFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    params.append(key, String(value));
  });
  return params.toString();
}

export function useScanHistory(state: HistoryFilterState) {
  const filters = toApiFilters(state);

  return useQuery<ScanListResponse>({
    queryKey: queryKeys.history.list(filters),
    queryFn: async () => {
      const qs = buildQueryString(filters);
      const data = await http.get<unknown>(`${ENDPOINTS.scans.list}?${qs}`);
      return scanListResponseSchema.parse(data);
    },
    staleTime: 20_000,
    placeholderData: (prev) => prev,
  });
}