import { z } from "zod";

const booleanFromString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === "boolean") return val;
    return val.toLowerCase() === "true" || val === "1";
  });

const envSchema = z.object({
  VITE_API_URL: z.string().url(),
  VITE_WS_URL: z.string().url(),
  VITE_APP_NAME: z.string().min(1),
  VITE_ENABLE_MOCK_API: booleanFromString,
  VITE_SENTRY_DSN: z.string().optional().default(""),
  VITE_ENV: z.enum(["development", "staging", "production"]).default("development"),
  VITE_FEATURE_PDF_EXPORT: booleanFromString,
  VITE_FEATURE_API_KEYS: booleanFromString,
  VITE_FEATURE_REGISTRATION: booleanFromString,
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success) {
  const errors = parsed.error.flatten().fieldErrors;
  const formatted = Object.entries(errors)
    .map(([key, msgs]) => `  • ${key}: ${msgs?.join(", ")}`)
    .join("\n");

  throw new Error(
    `❌ Invalid environment variables:\n${formatted}\n\nCheck your .env file against .env.example.`,
  );
}

export const env = {
  apiUrl: parsed.data.VITE_API_URL,
  wsUrl: parsed.data.VITE_WS_URL,
  appName: parsed.data.VITE_APP_NAME,
  enableMockApi: parsed.data.VITE_ENABLE_MOCK_API,
  sentryDsn: parsed.data.VITE_SENTRY_DSN,
  mode: parsed.data.VITE_ENV,
  isDev: parsed.data.VITE_ENV === "development",
  isProd: parsed.data.VITE_ENV === "production",
  features: {
    pdfExport: parsed.data.VITE_FEATURE_PDF_EXPORT,
    apiKeys: parsed.data.VITE_FEATURE_API_KEYS,
    registration: parsed.data.VITE_FEATURE_REGISTRATION,
  },
} as const;

export type Env = typeof env;