import { Navigate } from "react-router-dom";
import { Shield } from "lucide-react";

import { APP, ROUTES } from "@/config/constants";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useAuthStore } from "../store/authStore";
import { RegisterForm } from "../components/RegisterForm";

export function RegisterPage() {
  useDocumentTitle("Create account");

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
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
            <h1 className="text-2xl font-bold tracking-tight">
              Create your account
            </h1>
            <p className="text-sm text-muted-foreground">
              Start protecting your applications with {APP.name}
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="liquid-glass rounded-2xl p-6 sm:p-8">
          <RegisterForm />
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          By signing up, you agree to our Terms of Service
        </p>
      </div>
    </div>
  );
}