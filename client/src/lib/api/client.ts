import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import { AUTH } from "@/config/constants";
import { env } from "@/config/env";
import { normalizeError, type ApiError } from "./errors";

const STORAGE_TOKEN_KEY = AUTH.tokenKey;

export const apiClient: AxiosInstance = axios.create({
  baseURL: env.apiUrl,
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  withCredentials: false,
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getStoredToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    config.headers["X-Client-Version"] = "0.1.0";
    config.headers["X-Request-Time"] = new Date().toISOString();

    return config;
  },
  (error) => Promise.reject(normalizeError(error)),
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeError(error);

    if (normalized.isUnauthorized) {
      clearStoredToken();
      const isAuthPage =
        window.location.pathname.startsWith("/login") ||
        window.location.pathname.startsWith("/register");
      if (!isAuthPage) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(normalized);
  },
);

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    localStorage.setItem(STORAGE_TOKEN_KEY, token);
  } catch {
    /* noop */
  }
}

export function clearStoredToken(): void {
  try {
    localStorage.removeItem(STORAGE_TOKEN_KEY);
    localStorage.removeItem(AUTH.refreshKey);
    localStorage.removeItem(AUTH.userKey);
    localStorage.removeItem("webguard-auth");
  } catch {
    /* noop */
  }
}

export interface RequestOptions extends AxiosRequestConfig {
  skipAuth?: boolean;
}

async function request<T>(config: RequestOptions): Promise<T> {
  try {
    const response = await apiClient.request<T>(config);
    return response.data;
  } catch (error) {
    throw normalizeError(error) as ApiError;
  }
}

export const http = {
  get: <T>(url: string, config?: RequestOptions) =>
    request<T>({ ...config, method: "GET", url }),

  post: <T>(url: string, data?: unknown, config?: RequestOptions) =>
    request<T>({ ...config, method: "POST", url, data }),

  put: <T>(url: string, data?: unknown, config?: RequestOptions) =>
    request<T>({ ...config, method: "PUT", url, data }),

  patch: <T>(url: string, data?: unknown, config?: RequestOptions) =>
    request<T>({ ...config, method: "PATCH", url, data }),

  delete: <T>(url: string, config?: RequestOptions) =>
    request<T>({ ...config, method: "DELETE", url }),

  blob: async (url: string, config?: RequestOptions): Promise<Blob> => {
    const response = await apiClient.request<Blob>({
      ...config,
      method: "GET",
      url,
      responseType: "blob",
    });
    return response.data;
  },
};