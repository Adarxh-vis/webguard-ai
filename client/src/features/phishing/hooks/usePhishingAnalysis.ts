import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import { toast } from "sonner";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getErrorMessage } from "@/lib/api/errors";
import {
  phishingAnalysisResponseSchema,
  type PhishingAnalysisRequest,
  type PhishingAnalysisResponse,
} from "@/lib/schemas/phishing.schema";

type AnalyzeMutationOptions = UseMutationOptions<
  PhishingAnalysisResponse,
  unknown,
  PhishingAnalysisRequest
>;

export function usePhishingAnalysis(options?: AnalyzeMutationOptions) {
  return useMutation<PhishingAnalysisResponse, unknown, PhishingAnalysisRequest>({
    mutationFn: async (payload) => {
      const data = await http.post<unknown>(ENDPOINTS.phishing.analyze, payload);
      return phishingAnalysisResponseSchema.parse(data);
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
    ...options,
  });
}