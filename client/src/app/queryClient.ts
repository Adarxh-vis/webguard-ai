import { QueryClient } from "@tanstack/react-query";

import { QUERY_DEFAULTS } from "@/config/constants";
import { isApiError } from "@/lib/api/errors";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: QUERY_DEFAULTS.staleTime,
      gcTime: QUERY_DEFAULTS.gcTime,
      refetchOnWindowFocus: QUERY_DEFAULTS.refetchOnWindowFocus,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (isApiError(error)) {
          if (error.isUnauthorized || error.isForbidden || error.isNotFound) {
            return false;
          }
          if (error.status !== null && error.status >= 400 && error.status < 500) {
            return false;
          }
        }
        return failureCount < QUERY_DEFAULTS.retryCount;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30_000),
    },
    mutations: {
      retry: 0,
    },
  },
});