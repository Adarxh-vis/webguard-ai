import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ShieldAlert,
  Lock,
  Mail,
  ArrowRight,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { http } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getErrorMessage } from "@/lib/api/errors";
import {
  authResponseSchema,
  loginRequestSchema,
  type LoginRequest,
} from "@/lib/schemas/auth.schema";
import { useAuthStore } from "../store/authStore";

export function AdminLoginPage() {
  useDocumentTitle("Admin Portal · Sign In");
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: false,
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (payload: LoginRequest) => {
      const data = await http.post<unknown>(ENDPOINTS.auth.login, payload);
      return authResponseSchema.parse(data);
    },
    onSuccess: (data) => {
      if (data.user.role !== "admin") {
        toast.error("Access Denied: Administrative privileges required. You do not have clearance for the Admin Portal.");
        return;
      }
      setAuth(data.user, data.access_token);
      toast.success(`Administrator session verified: ${data.user.name}`);
      navigate(ROUTES.admin, { replace: true });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });

  const onSubmit = form.handleSubmit((data) => {
    loginMutation.mutate(data);
  });

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <div className="ambient-mesh relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden bg-background px-4 py-8">
      <div className="aurora" aria-hidden />

      <div className="animate-fade-up relative z-10 w-full max-w-md space-y-6">
        {/* Brand & Security Clearance Banner */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="btn-gradient-hero relative flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-xl">
            <ShieldAlert className="h-7 w-7" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500"></span>
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Admin Portal
              </h1>
              <Badge className="bg-purple-500/15 text-purple-400 border-purple-500/30 text-2xs font-semibold uppercase tracking-wider">
                Restricted Access
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              Master control interface for authorized system administrators and security analysts.
            </p>
          </div>
        </div>

        {/* Card Form */}
        <div className="liquid-glass glow-border rounded-2xl p-6 sm:p-8 space-y-5">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="text-xs font-semibold text-foreground">
                Administrator Email
              </label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="admin@webguard.ai"
                leftIcon={<Mail className="h-4 w-4" />}
                error={!!errors.email}
                className="text-xs"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-rose-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="admin-password" className="text-xs font-semibold text-foreground">
                  Security Password
                </label>
                <span className="text-2xs text-muted-foreground">Admin Clearance</span>
              </div>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                leftIcon={<Lock className="h-4 w-4" />}
                error={!!errors.password}
                className="text-xs"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-rose-500">{errors.password.message}</p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                id="admin-remember"
                type="checkbox"
                className="h-3.5 w-3.5 rounded border-input text-primary focus:ring-1 focus:ring-ring"
                {...register("remember")}
              />
              <label htmlFor="admin-remember" className="text-xs text-muted-foreground select-none">
                Maintain elevated administrative session for 30 days
              </label>
            </div>

            <Button
              type="submit"
              variant="hero"
              size="hero"
              loading={loginMutation.isPending || isSubmitting}
              disabled={loginMutation.isPending || isSubmitting}
              className="w-full gap-2 text-sm"
            >
              {loginMutation.isPending ? (
                "Authenticating Clearance..."
              ) : (
                <>
                  <UserCheck className="h-4 w-4" />
                  Sign In to Admin Console
                </>
              )}
            </Button>
          </form>

          {/* Switch to normal login */}
          <div className="border-t border-border/50 pt-4 text-center">
            <Link
              to={ROUTES.login}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>Standard User?</span>
              <span className="font-semibold text-primary underline underline-offset-4">
                Switch to Standard Sign In
              </span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center space-y-1">
          <p className="text-2xs text-muted-foreground">
            Session activity is continuously monitored and recorded in platform audit logs.
          </p>
          <p className="text-3xs text-muted-foreground/75">
            WebGuard AI Security Framework · Enterprise Administration
          </p>
        </div>
      </div>
    </div>
  );
}
