import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import { QUERY_DEFAULTS } from "@/config/constants";
import {
  dashboardMetricsSchema,
  threatDistributionSchema,
  severityBreakdownSchema,
  trendResponseSchema,
  recentScansResponseSchema,
  type DashboardMetrics,
  type ThreatDistribution,
  type SeverityBreakdown,
  type TrendResponse,
  type RecentScansResponse,
} from "../types";

export function useDashboardMetrics() {
  return useQuery<DashboardMetrics>({
    queryKey: queryKeys.dashboard.metrics(),
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.dashboard.metrics);
      return dashboardMetricsSchema.parse(data);
    },
    staleTime: QUERY_DEFAULTS.staleTime,
    refetchInterval: 60_000,
  });
}

export function useThreatDistribution() {
  return useQuery<ThreatDistribution>({
    queryKey: queryKeys.dashboard.threatDistribution(),
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.dashboard.threatDistribution);
      return threatDistributionSchema.parse(data);
    },
    staleTime: QUERY_DEFAULTS.staleTime,
  });
}

export function useSeverityBreakdown() {
  return useQuery<SeverityBreakdown>({
    queryKey: queryKeys.dashboard.severityBreakdown(),
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.dashboard.severityBreakdown);
      return severityBreakdownSchema.parse(data);
    },
    staleTime: QUERY_DEFAULTS.staleTime,
  });
}

export function useScanTrend(days = 30) {
  return useQuery<TrendResponse>({
    queryKey: queryKeys.dashboard.trend(days),
    queryFn: async () => {
      const data = await http.get<unknown>(`${ENDPOINTS.dashboard.trend}?days=${days}`);
      return trendResponseSchema.parse(data);
    },
    staleTime: QUERY_DEFAULTS.staleTime,
  });
}

export function useRecentScans(limit = 10) {
  return useQuery<RecentScansResponse>({
    queryKey: [...queryKeys.scans.lists(), "recent", limit],
    queryFn: async () => {
      const data = await http.get<unknown>(
        `${ENDPOINTS.scans.list}?page=1&page_size=${limit}&sort=created_at&order=desc`,
      );
      return recentScansResponseSchema.parse(data);
    },
    staleTime: 15_000,
  });
}