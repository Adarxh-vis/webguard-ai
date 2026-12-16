import { type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "sonner";

import { TooltipProvider } from "@/components/ui/tooltip";
import { env } from "@/config/env";
import { queryClient } from "./queryClient";

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        {children}
        <Toaster
          position="bottom-right"
          closeButton
          richColors
          expand
          theme="system"
          toastOptions={{
            classNames: {
              toast:
                "border border-border bg-popover text-popover-foreground shadow-lg",
              description: "text-muted-foreground",
            },
          }}
        />
      </TooltipProvider>

      {env.isDev && (
        <ReactQueryDevtools
          initialIsOpen={false}
          buttonPosition="bottom-left"
        />
      )}
    </QueryClientProvider>
  );
}