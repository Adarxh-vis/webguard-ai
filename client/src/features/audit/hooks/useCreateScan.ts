import { useMutation, useQueryClient, type UseMutationOptions } from "@tanstack/react-query";
import { toast } from "sonner";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import { getErrorMessage } from "@/lib/api/errors";
import {
  createScanResponseSchema,
  type CreateScanRequest,
  type CreateScanResponse,
} from "@/lib/schemas/scan.schema";

type CreateScanOptions = UseMutationOptions<
  CreateScanResponse,
  unknown,
  CreateScanRequest
>;

export function useCreateScan(options?: CreateScanOptions) {
  const queryClient = useQueryClient();

  return useMutation<CreateScanResponse, unknown, CreateScanRequest>({
    mutationFn: async (payload) => {
      const data = await http.post<unknown>(ENDPOINTS.scans.create, payload);
      return createScanResponseSchema.parse(data);
    },
    onSuccess: (data) => {
      toast.success("Scan queued successfully");
      queryClient.invalidateQueries({ queryKey: queryKeys.scans.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.metrics() });
      return data;
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
    ...options,
  });
}