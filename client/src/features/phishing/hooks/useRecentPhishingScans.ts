import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import {
  phishingRecentResponseSchema,
  type PhishingRecentResponse,
} from "@/lib/schemas/phishing.schema";

export function useRecentPhishingScans(limit = 10) {
  return useQuery<PhishingRecentResponse>({
    queryKey: queryKeys.phishing.recent(limit),
    queryFn: async () => {
      const data = await http.get<unknown>(
        `${ENDPOINTS.phishing.recent}?limit=${limit}`,
      );
      return phishingRecentResponseSchema.parse(data);
    },
    staleTime: 15_000,
  });
}