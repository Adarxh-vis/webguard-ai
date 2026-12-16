import { lazy, Suspense, type ComponentType } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { FullPageLoader } from "@/components/common/LoadingSpinner";
import { ErrorState } from "@/components/common/ErrorState";
import { RequireAuth } from "@/features/auth/components/RequireAuth";
import { RequireAdmin } from "@/features/auth/components/RequireAdmin";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getStoredToken } from "@/lib/api/client";
import { ROUTES } from "@/config/constants";

// Lazy-loaded pages — code-split per route
const DashboardPage = lazy(() =>
  import("@/features/dashboard/pages/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
const PhishingPage = lazy(() =>
  import("@/features/phishing/pages/PhishingPage").then((m) => ({
    default: m.PhishingPage,
  })),
);
const AuditPage = lazy(() =>
  import("@/features/audit/pages/AuditPage").then((m) => ({
    default: m.AuditPage,
  })),
);
const AuditResultsPage = lazy(() =>
  import("@/features/audit/pages/AuditResultsPage").then((m) => ({
    default: m.AuditResultsPage,
  })),
);
const CompareScansPage = lazy(() =>
  import("@/features/audit/pages/CompareScansPage").then((m) => ({
    default: m.CompareScansPage,
  })),
);
const TargetsPage = lazy(() =>
  import("@/features/targets/pages/TargetsPage").then((m) => ({
    default: m.TargetsPage,
  })),
);
const HistoryPage = lazy(() =>
  import("@/features/history/pages/HistoryPage").then((m) => ({
    default: m.HistoryPage,
  })),
);
const SettingsPage = lazy(() =>
  import("@/features/settings/pages/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);
const AdminPage = lazy(() =>
  import("@/features/admin/pages/AdminPage").then((m) => ({
    default: m.AdminPage,
  })),
);
const LoginPage = lazy(() =>
  import("@/features/auth/pages/LoginPage").then((m) => ({
    default: m.LoginPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/features/auth/pages/ForgotPasswordPage").then((m) => ({
    default: m.ForgotPasswordPage,
  })),
);
const LandingPage = lazy(() =>
  import("@/features/marketing/pages/LandingPage").then((m) => ({
    default: m.LandingPage,
  })),
);
const PricingPage = lazy(() =>
  import("@/features/billing/pages/PricingPage").then((m) => ({
    default: m.PricingPage,
  })),
);
const CheckoutPage = lazy(() =>
  import("@/features/billing/pages/CheckoutPage").then((m) => ({
    default: m.CheckoutPage,
  })),
);
const AdminLoginPage = lazy(() =>
  import("@/features/auth/pages/AdminLoginPage").then((m) => ({
    default: m.AdminLoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import("@/features/auth/pages/RegisterPage").then((m) => ({
    default: m.RegisterPage,
  })),
);
const NotFoundPage = lazy(() =>
  import("@/components/common/NotFoundPage").then((m) => ({
    default: m.NotFoundPage,
  })),
);

function withSuspense(Component: ComponentType) {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Component />
    </Suspense>
  );
}

function withAuth(Component: ComponentType) {
  return (
    <RequireAuth>
      <Suspense fallback={<FullPageLoader />}>
        <Component />
      </Suspense>
    </RequireAuth>
  );
}

function withAdmin(Component: ComponentType) {
  return (
    <RequireAdmin>
      <Suspense fallback={<FullPageLoader />}>
        <Component />
      </Suspense>
    </RequireAdmin>
  );
}

function RootShellOrLanding() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const hasToken = !!getStoredToken();

  if (!isHydrated) {
    return <FullPageLoader label="Restoring session..." />;
  }

  if (!isAuthenticated || !hasToken) {
    return (
      <Suspense fallback={<FullPageLoader />}>
        <LandingPage />
      </Suspense>
    );
  }

  return <AppShell />;
}

export const router = createBrowserRouter([
  {
    path: ROUTES.welcome,
    element: withSuspense(LandingPage),
  },
  {
    path: ROUTES.pricing,
    element: withSuspense(PricingPage),
  },
  {
    path: ROUTES.checkout,
    element: withSuspense(CheckoutPage),
  },
  {
    path: ROUTES.login,
    element: withSuspense(LoginPage),
  },
  {
    path: ROUTES.adminLogin,
    element: withSuspense(AdminLoginPage),
  },
  {
    path: ROUTES.register,
    element: withSuspense(RegisterPage),
  },
  {
    path: ROUTES.forgotPassword,
    element: withSuspense(ForgotPasswordPage),
  },
  {
    path: "/",
    element: <RootShellOrLanding />,
    errorElement: (
      <ErrorState
        fullPage
        title="Page error"
        message="Something went wrong while rendering this page."
        showHomeLink
      />
    ),
    children: [
      {
        index: true,
        element: withSuspense(DashboardPage),
      },
      {
        path: "phishing",
        element: withAuth(PhishingPage),
      },
      {
        path: "audit",
        element: withAuth(AuditPage),
      },
      {
        path: "audit/compare",
        element: withAuth(CompareScansPage),
      },
      {
        path: "audit/:scanId",
        element: withAuth(AuditResultsPage),
      },
      {
        path: "targets",
        element: withAuth(TargetsPage),
      },
      {
        path: "history",
        element: withAuth(HistoryPage),
      },
      {
        path: "settings",
        element: withAuth(SettingsPage),
      },
      {
        path: "admin",
        element: withAdmin(AdminPage),
      },
      {
        path: "dashboard",
        element: <Navigate to={ROUTES.home} replace />,
      },
      {
        path: "*",
        element: withSuspense(NotFoundPage),
      },
    ],
  },
]);