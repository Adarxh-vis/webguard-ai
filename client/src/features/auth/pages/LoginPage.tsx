import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { Shield } from "lucide-react";

import { APP, ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { getStoredToken } from "@/lib/api/client";
import { useAuthStore } from "../store/authStore";
import { LoginForm } from "../components/LoginForm";

export function LoginPage() {
  useDocumentTitle("Sign in");

  const { isAuthenticated, logout } = useAuthStore();
  const hasToken = !!getStoredToken();

  useEffect(() => {
    if (!hasToken && isAuthenticated) {
      logout();
    }
  }, [hasToken, isAuthenticated, logout]);

  if (isAuthenticated && hasToken) {
    return <Navigate to={ROUTES.home} replace />;
  }

  return (
    <div className="ambient-mesh flex min-h-screen w-full items-center justify-center bg-background px-4 py-8">
      <div className="animate-fade-up w-full max-w-md space-y-8">
        {/* Brand */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="btn-gradient-hero flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg shadow-primary/25">
            <Shield className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">{APP.name}</h1>
            <p className="text-sm text-muted-foreground">
              Sign in to access your security dashboard
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="liquid-glass rounded-2xl p-6 sm:p-8">
          <LoginForm />
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          Protected by WebGuard AI · {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}