import { z } from "zod";

const isoDatetime = z.string().refine((val) => !isNaN(Date.parse(val)), {
  message: "Invalid datetime",
});

export const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  avatar_url: z.string().url().nullable(),
  role: z.enum(["user", "admin"]).default("user"),
  created_at: isoDatetime,
});

export const loginRequestSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
  remember: z.boolean().optional().default(false),
});

export const registerRequestSchema = z
  .object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters")
      .max(64, "Name is too long"),
    email: z.string().min(1, "Email is required").email("Enter a valid email"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/[0-9]/, "Must contain a number"),
    confirm_password: z.string().min(1, "Please confirm your password"),
    accept_terms: z.literal(true, {
      errorMap: () => ({ message: "You must accept the terms to continue" }),
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const authResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  token_type: z.literal("bearer").default("bearer"),
  expires_in: z.number().int().positive(),
  user: userSchema,
});

export const refreshRequestSchema = z.object({
  refresh_token: z.string().min(1),
});

export const updateProfileRequestSchema = z.object({
  name: z.string().min(2).max(64).optional(),
  avatar_url: z.string().url().nullable().optional(),
});

export const changePasswordRequestSchema = z
  .object({
    current_password: z.string().min(1),
    new_password: z
      .string()
      .min(8)
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/[0-9]/, "Must contain a number"),
    confirm_password: z.string().min(1),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export const apiKeySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  prefix: z.string(),
  created_at: isoDatetime,
  last_used_at: isoDatetime.nullable(),
  expires_at: isoDatetime.nullable(),
});

export const createApiKeyRequestSchema = z.object({
  name: z.string().min(1).max(64),
  expires_in_days: z.number().int().positive().nullable().optional(),
});

export const createApiKeyResponseSchema = z.object({
  api_key: apiKeySchema,
  key: z.string(),
});

export type User = z.infer<typeof userSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
export type RefreshRequest = z.infer<typeof refreshRequestSchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;
export type ApiKey = z.infer<typeof apiKeySchema>;
export type CreateApiKeyRequest = z.infer<typeof createApiKeyRequestSchema>;
export type CreateApiKeyResponse = z.infer<typeof createApiKeyResponseSchema>;