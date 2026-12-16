import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import type { HealthResponse } from "@/types/api";

type HealthStatus = "ok" | "degraded" | "down" | "unknown";

interface HealthState {
  status: HealthStatus;
  label: string;
  data: HealthResponse | null;
  isLoading: boolean;
}

const HEALTH_STALE_MS = 30_000;
const HEALTH_REFETCH_MS = 30_000;

export function useHealthCheck(): HealthState {
  const query = useQuery<HealthResponse>({
    queryKey: ["health"],
    queryFn: () => http.get<HealthResponse>(ENDPOINTS.health),
    staleTime: HEALTH_STALE_MS,
    refetchInterval: HEALTH_REFETCH_MS,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  if (query.isLoading && !query.data) {
    return { status: "unknown", label: "Checking…", data: null, isLoading: true };
  }

  if (query.isError || !query.data) {
    return { status: "down", label: "Unreachable", data: null, isLoading: false };
  }

  const services = query.data.services;
  const allOk =
    services.database === "ok" &&
    services.redis === "ok" &&
    services.worker === "ok";

  const anyDown =
    services.database === "down" ||
    services.redis === "down" ||
    services.worker === "down";

  if (allOk) {
    return { status: "ok", label: "Operational", data: query.data, isLoading: false };
  }

  if (anyDown) {
    return { status: "down", label: "Degraded", data: query.data, isLoading: false };
  }

  return { status: "degraded", label: "Partial", data: query.data, isLoading: false };
}