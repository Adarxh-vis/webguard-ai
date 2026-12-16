import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AdminAuditLogItem,
  AdminScanItem,
  AdminStats,
  AdminUserItem,
  CreateUserData,
  UpdateUserData,
} from "./types";

export const adminApi = {
  getStats: async (): Promise<AdminStats> => {
    return http.get<AdminStats>(ENDPOINTS.admin.stats);
  },

  getUsers: async (search?: string): Promise<AdminUserItem[]> => {
    const params = search ? { search } : undefined;
    return http.get<AdminUserItem[]>(ENDPOINTS.admin.users, { params });
  },

  createUser: async (data: CreateUserData): Promise<AdminUserItem> => {
    return http.post<AdminUserItem>(ENDPOINTS.admin.users, data);
  },

  updateUser: async (id: string, data: UpdateUserData): Promise<AdminUserItem> => {
    return http.patch<AdminUserItem>(ENDPOINTS.admin.user(id), data);
  },

  resetPassword: async (id: string, newPassword: string): Promise<{ message: string }> => {
    return http.post<{ message: string }>(ENDPOINTS.admin.resetPassword(id), {
      new_password: newPassword,
    });
  },

  deleteUser: async (id: string): Promise<{ message: string }> => {
    return http.delete<{ message: string }>(ENDPOINTS.admin.user(id));
  },

  getScans: async (params?: {
    scan_type?: string;
    scan_status?: string;
    limit?: number;
  }): Promise<AdminScanItem[]> => {
    return http.get<AdminScanItem[]>(ENDPOINTS.admin.scans, { params });
  },

  deleteScan: async (id: string): Promise<{ message: string }> => {
    return http.delete<{ message: string }>(ENDPOINTS.admin.scan(id));
  },

  clearCache: async (): Promise<{ message: string }> => {
    return http.post<{ message: string }>(ENDPOINTS.admin.clearCache, {});
  },

  getAuditLogs: async (limit = 100): Promise<AdminAuditLogItem[]> => {
    return http.get<AdminAuditLogItem[]>(ENDPOINTS.admin.auditLogs, { params: { limit } });
  },
};
