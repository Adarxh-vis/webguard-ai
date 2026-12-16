import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import { toast } from "sonner";

import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { authResponseSchema, type AuthResponse, type LoginRequest } from "@/lib/schemas/auth.schema";
import { getErrorMessage } from "@/lib/api/errors";
import { useAuthStore } from "../store/authStore";

type LoginMutationOptions = UseMutationOptions<AuthResponse, unknown, LoginRequest>;

export function useLogin(options?: LoginMutationOptions) {
  const setAuth = useAuthStore((s) => s.setAuth);
  const { onSuccess, onError, ...restOptions } = options ?? {};

  return useMutation<AuthResponse, unknown, LoginRequest>({
    ...restOptions,
    mutationFn: async (payload) => {
      const data = await http.post<unknown>(ENDPOINTS.auth.login, payload);
      return authResponseSchema.parse(data);
    },
    onSuccess: (data, variables, context) => {
      setAuth(data.user, data.access_token);
      toast.success(`Welcome back, ${data.user.name}!`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (onSuccess as any)?.(data, variables, context);
    },
    onError: (error, variables, context) => {
      toast.error(getErrorMessage(error));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (onError as any)?.(error, variables, context);
    },
  });
}