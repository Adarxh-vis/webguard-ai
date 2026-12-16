import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, KeyRound, Mail, Shield, Lock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP, ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getErrorMessage } from "@/lib/api/errors";

export function ForgotPasswordPage() {
  useDocumentTitle("Reset Password");
  const navigate = useNavigate();

  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Please enter your account email");
      return;
    }
    setLoading(true);
    try {
      const res = await http.post<{ message: string; reset_token?: string | null }>(
        ENDPOINTS.auth.forgotPassword,
        { email: email.trim() },
      );
      toast.success(res.message);
      if (res.reset_token) {
        setToken(res.reset_token);
      }
      setStep("reset");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      toast.error("Reset token is required");
      return;
    }
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      toast.error("Password must be 8+ chars with uppercase, lowercase, and a number");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await http.post<{ message: string }>(ENDPOINTS.auth.resetPassword, {
        token: token.trim(),
        new_password: newPassword,
      });
      toast.success(res.message);
      setStep("done");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Shield className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Account Recovery</h1>
            <p className="text-sm text-muted-foreground">
              {step === "request" && `Reset your ${APP.name} credentials securely`}
              {step === "reset" && "Enter your reset token and choose a new password"}
              {step === "done" && "Your password has been updated"}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8 space-y-5">
          {step === "request" && (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="recover-email" className="text-sm font-medium">
                  Account Email
                </label>
                <Input
                  id="recover-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  leftIcon={<Mail />}
                  required
                />
              </div>
              <Button type="submit" className="w-full" loading={loading}>
                Generate Reset Token
              </Button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={handleCompleteReset} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="reset-token" className="text-sm font-medium">
                  Reset Token
                </label>
                <Input
                  id="reset-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your 15-minute reset token"
                  leftIcon={<KeyRound />}
                  className="font-mono text-xs"
                  required
                />
                <p className="text-2xs text-muted-foreground">
                  In local development mode, valid reset tokens are pre-filled automatically.
                </p>
              </div>
              <div className="space-y-2">
                <label htmlFor="new-pw" className="text-sm font-medium">
                  New Password
                </label>
                <Input
                  id="new-pw"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower, number"
                  leftIcon={<Lock />}
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="confirm-pw" className="text-sm font-medium">
                  Confirm New Password
                </label>
                <Input
                  id="confirm-pw"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  leftIcon={<Lock />}
                  required
                />
              </div>
              <Button type="submit" className="w-full" loading={loading}>
                Update Password
              </Button>
            </form>
          )}

          {step === "done" && (
            <div className="space-y-4 text-center py-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="text-sm text-muted-foreground">
                Your password has been changed and all previous reset tokens have been invalidated.
              </p>
              <Button className="w-full" onClick={() => navigate(ROUTES.login)}>
                Continue to Sign In
              </Button>
            </div>
          )}

          <div className="border-t border-border/60 pt-4 text-center">
            <Link
              to={ROUTES.login}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
