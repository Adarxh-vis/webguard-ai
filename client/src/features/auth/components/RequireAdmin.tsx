import { useEffect, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { toast } from "sonner";

import { ROUTES } from "@/config/constants";
import { FullPageLoader } from "@/components/common/LoadingSpinner";
import { getStoredToken } from "@/lib/api/client";
import { useAuthStore } from "../store/authStore";

interface RequireAdminProps {
  children: ReactNode;
}

export function RequireAdmin({ children }: RequireAdminProps) {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  const hasToken = !!getStoredToken();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (isHydrated && isAuthenticated && hasToken && !isAdmin) {
      toast.error("Access Denied: Administrative privileges required.");
    }
  }, [isHydrated, isAuthenticated, hasToken, isAdmin]);

  if (!isHydrated) {
    return <FullPageLoader label="Verifying clearance..." />;
  }

  if (!isAuthenticated || !hasToken) {
    return <Navigate to={ROUTES.adminLogin} state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return <Navigate to={ROUTES.home} replace />;
  }

  return <>{children}</>;
}
