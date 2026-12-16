import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

import { ROUTES } from "@/config/constants";
import { FullPageLoader } from "@/components/common/LoadingSpinner";
import { getStoredToken } from "@/lib/api/client";
import { useAuthStore } from "../store/authStore";

interface RequireAuthProps {
  children: ReactNode;
}

export function RequireAuth({ children }: RequireAuthProps) {
  const location = useLocation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  if (!isHydrated) {
    return <FullPageLoader label="Restoring session..." />;
  }

  if (!isAuthenticated || !getStoredToken()) {
    const isAdminRoute = location.pathname.startsWith("/admin");
    const target = isAdminRoute ? ROUTES.adminLogin : ROUTES.login;
    return <Navigate to={target} state={{ from: location }} replace />;
  }

  return <>{children}</>;
}