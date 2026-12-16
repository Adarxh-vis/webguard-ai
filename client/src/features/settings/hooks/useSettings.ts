import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { queryKeys } from "@/lib/api/queryKeys";
import { getErrorMessage } from "@/lib/api/errors";
import {
  apiKeySchema,
  createApiKeyResponseSchema,
  userSchema,
  type ApiKey,
  type CreateApiKeyRequest,
  type CreateApiKeyResponse,
  type UpdateProfileRequest,
  type User,
} from "@/lib/schemas/auth.schema";
import { useAuthStore } from "@/features/auth/store/authStore";
import { z } from "zod";

export function useProfile() {
  return useQuery<User>({
    queryKey: queryKeys.settings.profile(),
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.settings.profile);
      return userSchema.parse(data);
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation<User, unknown, UpdateProfileRequest>({
    mutationFn: async (payload) => {
      const data = await http.patch<unknown>(ENDPOINTS.settings.profile, payload);
      return userSchema.parse(data);
    },
    onSuccess: (user) => {
      setUser(user);
      queryClient.setQueryData(queryKeys.settings.profile(), user);
      toast.success("Profile updated");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useChangePassword() {
  return useMutation<
    void,
    unknown,
    { current_password: string; new_password: string }
  >({
    mutationFn: async (payload) => {
      await http.post(ENDPOINTS.settings.profile + "/password", payload);
    },
    onSuccess: () => toast.success("Password changed successfully"),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useApiKeys() {
  return useQuery<ApiKey[]>({
    queryKey: queryKeys.settings.apiKeys(),
    queryFn: async () => {
      const data = await http.get<unknown>(ENDPOINTS.settings.apiKeys);
      return z.array(apiKeySchema).parse(data);
    },
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();

  return useMutation<CreateApiKeyResponse, unknown, CreateApiKeyRequest>({
    mutationFn: async (payload) => {
      const data = await http.post<unknown>(ENDPOINTS.settings.apiKeys, payload);
      return createApiKeyResponseSchema.parse(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.apiKeys() });
      toast.success("API key created");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, string>({
    mutationFn: async (id) => {
      await http.delete(ENDPOINTS.settings.apiKey(id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.apiKeys() });
      toast.success("API key revoked");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}