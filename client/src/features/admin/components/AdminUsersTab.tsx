import { useState } from "react";
import {
  Users,
  Search,
  UserPlus,
  ShieldCheck,
  ShieldX,
  KeyRound,
  Trash2,
  CheckCircle2,
  XCircle,
  MoreVertical,
  Clock,
  Scan,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AdminUserItem, CreateUserData } from "../types";
import { adminApi } from "../api";

interface AdminUsersTabProps {
  users: AdminUserItem[];
  onRefresh: () => void;
  currentUserId?: string;
}

export function AdminUsersTab({ users, onRefresh, currentUserId }: AdminUsersTabProps) {
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resetUser, setResetUser] = useState<AdminUserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [deleteUser, setDeleteUser] = useState<AdminUserItem | null>(null);

  // New user form state
  const [formData, setFormData] = useState<CreateUserData>({
    name: "",
    email: "",
    password: "",
    role: "user",
    is_active: true,
  });
  const [submitting, setSubmitting] = useState(false);

  // Filtered users
  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  // Action handlers
  const handleToggleRole = async (user: AdminUserItem) => {
    try {
      const newRole = user.role === "admin" ? "user" : "admin";
      await adminApi.updateUser(user.id, { role: newRole });
      toast.success(`Role updated: ${user.name} is now a ${newRole.toUpperCase()}`);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to update role");
    }
  };

  const handleToggleActive = async (user: AdminUserItem) => {
    try {
      const newActive = !user.is_active;
      await adminApi.updateUser(user.id, { is_active: newActive });
      toast.success(
        `Account ${newActive ? "activated" : "suspended"} for ${user.email}`,
      );
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to update user status");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.password) {
      toast.error("Please fill in all required fields");
      return;
    }
    try {
      setSubmitting(true);
      await adminApi.createUser(formData);
      toast.success(`User ${formData.email} created successfully`);
      setCreateOpen(false);
      setFormData({
        name: "",
        email: "",
        password: "",
        role: "user",
        is_active: true,
      });
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser || !newPassword || newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    try {
      setSubmitting(true);
      const res = await adminApi.resetPassword(resetUser.id, newPassword);
      toast.success(res.message);
      setResetUser(null);
      setNewPassword("");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to reset password");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;
    try {
      setSubmitting(true);
      const res = await adminApi.deleteUser(deleteUser.id);
      toast.success(res.message);
      setDeleteUser(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to delete user");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search users by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs"
          />
        </div>

        <Button
          onClick={() => setCreateOpen(true)}
          size="sm"
          className="gap-1.5 text-xs font-semibold"
        >
          <UserPlus className="h-4 w-4" />
          Provision New Account
        </Button>
      </div>

      {/* Users Table */}
      <Card className="border-border/60 bg-card/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">User Directory & Authorization Matrix</CardTitle>
          <CardDescription className="text-xs">
            Manage administrative privileges, account lifecycles, and security credentials
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-border/50 bg-muted/30 text-2xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">User Profile</th>
                  <th className="px-4 py-3 font-semibold">Security Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Activity</th>
                  <th className="px-4 py-3 font-semibold">Enrolled</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                      No user accounts found matching your query.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelf = currentUserId === user.id;
                    return (
                      <tr key={user.id} className="hover:bg-muted/20">
                        {/* Profile */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 font-bold uppercase text-primary">
                              {user.name.slice(0, 2)}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 font-medium text-foreground">
                                {user.name}
                                {isSelf && (
                                  <Badge variant="outline" className="text-3xs text-primary border-primary/30">
                                    You
                                  </Badge>
                                )}
                              </div>
                              <div className="text-2xs text-muted-foreground">{user.email}</div>
                            </div>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="px-4 py-3">
                          {user.role === "admin" ? (
                            <Badge className="gap-1 bg-purple-500/15 text-purple-400 border-purple-500/30">
                              <ShieldCheck className="h-3 w-3" /> ADMIN
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-muted-foreground">
                              USER
                            </Badge>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3">
                          {user.is_active ? (
                            <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" /> Active
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 border-rose-500/30 text-rose-400">
                              <XCircle className="h-3 w-3" /> Suspended
                            </Badge>
                          )}
                        </td>

                        {/* Activity */}
                        <td className="px-4 py-3 text-muted-foreground">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1" title="Scans initiated">
                              <Scan className="h-3 w-3 text-primary" /> {user.scans_count}
                            </span>
                            <span className="flex items-center gap-1" title="API Keys active">
                              <KeyRound className="h-3 w-3 text-amber-400" /> {user.api_keys_count}
                            </span>
                          </div>
                        </td>

                        {/* Enrolled */}
                        <td className="px-4 py-3 text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(user.created_at).toLocaleDateString()}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48 text-xs">
                              <DropdownMenuLabel>Account Controls</DropdownMenuLabel>
                              <DropdownMenuSeparator />

                              {/* Toggle Role */}
                              <DropdownMenuItem onClick={() => handleToggleRole(user)}>
                                {user.role === "admin" ? (
                                  <>
                                    <ShieldX className="mr-2 h-3.5 w-3.5 text-amber-400" />
                                    Demote to Standard User
                                  </>
                                ) : (
                                  <>
                                    <ShieldCheck className="mr-2 h-3.5 w-3.5 text-purple-400" />
                                    Grant Superuser Admin
                                  </>
                                )}
                              </DropdownMenuItem>

                              {/* Toggle Active */}
                              <DropdownMenuItem onClick={() => handleToggleActive(user)}>
                                {user.is_active ? (
                                  <>
                                    <XCircle className="mr-2 h-3.5 w-3.5 text-rose-400" />
                                    Suspend Account
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="mr-2 h-3.5 w-3.5 text-emerald-400" />
                                    Reactivate Account
                                  </>
                                )}
                              </DropdownMenuItem>

                              {/* Reset Password */}
                              <DropdownMenuItem onClick={() => setResetUser(user)}>
                                <KeyRound className="mr-2 h-3.5 w-3.5 text-primary" />
                                Reset Password
                              </DropdownMenuItem>

                              <DropdownMenuSeparator />

                              {/* Delete Account */}
                              <DropdownMenuItem
                                onClick={() => setDeleteUser(user)}
                                disabled={isSelf}
                                className="text-rose-500 focus:text-rose-500"
                              >
                                <Trash2 className="mr-2 h-3.5 w-3.5" />
                                Delete Account
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Provision New Account Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreateUser}>
            <DialogHeader>
              <DialogTitle className="text-base font-semibold">Provision New User Account</DialogTitle>
              <DialogDescription className="text-xs">
                Create a platform account with specified administrative clearance and permissions.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Full Name</label>
                <Input
                  required
                  placeholder="e.g. Jane Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Email Address</label>
                <Input
                  required
                  type="email"
                  placeholder="jane.doe@organization.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Initial Password</label>
                <Input
                  required
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="font-medium text-foreground">Privilege Level</label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as "admin" | "user" })}
                  >
                    <option value="user">Standard User</option>
                    <option value="admin">Superuser Administrator</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-medium text-foreground">Initial Status</label>
                  <select
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
                    value={formData.is_active ? "active" : "suspended"}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.value === "active" })}
                  >
                    <option value="active">Active (Immediate Access)</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                {submitting ? "Creating..." : "Provision Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Modal */}
      <Dialog open={!!resetUser} onOpenChange={(open) => !open && setResetUser(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleResetPassword}>
            <DialogHeader>
              <DialogTitle className="text-base font-semibold">
                Reset Credentials for {resetUser?.name}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Specify a new password for account {resetUser?.email}.
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 text-xs space-y-1.5">
              <label className="font-medium text-foreground">New Password</label>
              <Input
                required
                type="password"
                placeholder="Enter new password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="text-xs"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setResetUser(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting} className="text-xs">
                {submitting ? "Updating..." : "Update Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete User Modal */}
      <Dialog open={!!deleteUser} onOpenChange={(open) => !open && setDeleteUser(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-rose-500">
              Permanently Terminate Account
            </DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to delete user <strong>{deleteUser?.email}</strong>? All associated scans,
              API keys, and records will be deleted permanently. This action cannot be reversed.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 mt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteUser(null)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteUser}
              disabled={submitting}
              className="text-xs"
            >
              {submitting ? "Deleting..." : "Permanently Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
