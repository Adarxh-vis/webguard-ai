import axios, { type AxiosError } from "axios";

export interface ApiError {
  message: string;
  status: number | null;
  code: string;
  details?: Record<string, string[]>;
  isNetworkError: boolean;
  isTimeout: boolean;
  isUnauthorized: boolean;
  isForbidden: boolean;
  isNotFound: boolean;
  isServerError: boolean;
  originalError?: unknown;
}

interface BackendErrorBody {
  detail?: string | { msg: string; loc: string[] }[];
  message?: string;
  error?: string;
  code?: string;
  errors?: Record<string, string[]>;
}

export function normalizeError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    return normalizeAxiosError(error);
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    "code" in error &&
    "status" in error
  ) {
    return error as ApiError;
  }

  if (error && typeof error === "object" && "message" in error && typeof (error as any).message === "string") {
    return {
      message: (error as any).message,
      status: (error as any).status ?? null,
      code: (error as any).code ?? "CLIENT_ERROR",
      isNetworkError: !!(error as any).isNetworkError,
      isTimeout: !!(error as any).isTimeout,
      isUnauthorized: (error as any).status === 401,
      isForbidden: (error as any).status === 403,
      isNotFound: (error as any).status === 404,
      isServerError: typeof (error as any).status === "number" && (error as any).status >= 500,
      originalError: error,
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      status: null,
      code: "CLIENT_ERROR",
      isNetworkError: false,
      isTimeout: false,
      isUnauthorized: false,
      isForbidden: false,
      isNotFound: false,
      isServerError: false,
      originalError: error,
    };
  }

  return {
    message: "An unexpected error occurred",
    status: null,
    code: "UNKNOWN_ERROR",
    isNetworkError: false,
    isTimeout: false,
    isUnauthorized: false,
    isForbidden: false,
    isNotFound: false,
    isServerError: false,
    originalError: error,
  };
}

function normalizeAxiosError(error: AxiosError<BackendErrorBody>): ApiError {
  const status = error.response?.status ?? null;
  const body = error.response?.data;

  const isNetworkError = !error.response && error.code !== "ECONNABORTED";
  const isTimeout = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";

  let message = "An unexpected error occurred";
  let details: Record<string, string[]> | undefined;

  if (isTimeout) {
    message = "Request timed out. The server may be under load.";
  } else if (isNetworkError) {
    message = "Cannot reach the server. Check your connection.";
  } else if (body) {
    if (typeof body.detail === "string") {
      message = body.detail;
    } else if (Array.isArray(body.detail)) {
      message = body.detail.map((d) => d.msg).join(", ");
      details = body.detail.reduce<Record<string, string[]>>((acc, curr) => {
        const field = curr.loc?.[curr.loc.length - 1] ?? "unknown";
        acc[field] = [...(acc[field] ?? []), curr.msg];
        return acc;
      }, {});
    } else if (body.message) {
      message = body.message;
    } else if (body.error) {
      message = body.error;
    } else if (body.errors) {
      details = body.errors;
      message = "Validation failed";
    } else if (status) {
      message = getDefaultMessageForStatus(status);
    }
  } else if (status) {
    message = getDefaultMessageForStatus(status);
  }

  return {
    message,
    status,
    code: body?.code ?? error.code ?? "HTTP_ERROR",
    details,
    isNetworkError,
    isTimeout,
    isUnauthorized: status === 401,
    isForbidden: status === 403,
    isNotFound: status === 404,
    isServerError: status !== null && status >= 500,
    originalError: error,
  };
}

function getDefaultMessageForStatus(status: number): string {
  const messages: Record<number, string> = {
    400: "Invalid request. Please check your input.",
    401: "You are not authenticated. Please log in.",
    403: "You don't have permission to perform this action.",
    404: "The requested resource was not found.",
    409: "A conflict occurred. The resource may already exist.",
    422: "The request was well-formed but contains invalid data.",
    429: "Too many requests. Please slow down.",
    500: "Server error. Please try again later.",
    502: "Bad gateway. The server is unreachable.",
    503: "Service unavailable. Please try again later.",
    504: "Gateway timeout. The server took too long to respond.",
  };
  return messages[status] ?? `Request failed with status ${status}`;
}

export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    "status" in error &&
    "isNetworkError" in error
  );
}

export function getErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred";
}