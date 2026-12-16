export interface SystemStatus {
  version: string;
  environment: string;
  demo_mode: boolean;
  python_version: string;
  platform: string;
  database_connected: boolean;
  redis_connected: boolean;
  redis_keys_count: number;
  celery_connected: boolean;
  active_celery_workers: string[];
  active_queues: string[];
}

export interface AdminStats {
  total_users: number;
  active_users: number;
  admin_users: number;
  total_scans: number;
  audit_scans: number;
  phishing_scans: number;
  running_scans: number;
  completed_scans: number;
  failed_scans: number;
  critical_findings: number;
  high_findings: number;
  system_status: SystemStatus;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  is_active: boolean;
  is_superuser: boolean;
  created_at: string;
  scans_count: number;
  api_keys_count: number;
}

export interface AdminScanItem {
  id: string;
  user_id: string | null;
  user_name: string | null;
  user_email: string | null;
  scan_type: "AUDIT" | "PHISHING" | "COMPREHENSIVE";
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
  target_url: string;
  score: number | null;
  verdict: "LEGITIMATE" | "SUSPICIOUS" | "PHISHING" | null;
  duration_ms: number | null;
  created_at: string;
  findings_count: number;
}

export interface CreateUserData {
  name: string;
  email: string;
  password: string;
  role: "admin" | "user";
  is_active: boolean;
}

export interface UpdateUserData {
  name?: string;
  email?: string;
  role?: "admin" | "user";
  is_active?: boolean;
}

export interface AdminAuditLogItem {
  id: string;
  user_id: string | null;
  user_email: string | null;
  event_type: string;
  status: string;
  ip_address: string | null;
  user_agent: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}
