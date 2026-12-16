import { useState } from "react";
import { Outlet } from "react-router-dom";

import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Footer } from "./Footer";
import { MobileNav } from "./MobileNav";
import { CommandPalette } from "./CommandPalette";
import { PaywallModal } from "@/features/billing/components/PaywallModal";
import { GeminiChatWidget } from "@/features/ai/components/GeminiChatWidget";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { initials } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [prefs] = useLocalStorage<{ compactMode?: boolean }>("webguard-preferences", {});
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const userForHeader = user
    ? {
        name: user.name,
        email: user.email,
        initials: initials(user.name),
      }
    : undefined;

  return (
    <div className="ambient-mesh relative isolate flex h-screen w-full overflow-hidden bg-background">
      <div className="aurora" aria-hidden />
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile Drawer */}
      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      {/* Upgrade / Paywall Modal */}
      <PaywallModal />

      {/* Floating Gemini AI Copilot */}
      <GeminiChatWidget />

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onMenuClick={() => setMobileOpen(true)}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          user={userForHeader}
          onLogout={logout}
        />

        <main className="flex flex-1 flex-col overflow-y-auto">
          <div
            className={cn(
              "mx-auto w-full max-w-7xl flex-1",
              prefs?.compactMode ? "p-3 sm:p-4" : "p-4 sm:p-6 lg:p-8",
            )}
          >
            <Outlet />
          </div>
          <Footer />
        </main>
      </div>
    </div>
  );
}
