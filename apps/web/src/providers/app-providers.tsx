"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

export type ConnectionState = "preview" | "live" | "syncing" | "reconnecting" | "offline";

interface ConnectionContextValue {
  status: ConnectionState;
  lastSeq: number;
  setPreviewStatus: (status: ConnectionState) => void;
}

const ConnectionContext = React.createContext<ConnectionContextValue | null>(null);

export function useConnectionStatus() {
  const ctx = React.useContext(ConnectionContext);
  if (!ctx) {
    throw new Error("useConnectionStatus must be used inside AppProviders");
  }
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  // Frontend preview phase: clearly defaults to "preview" (no fake live WebSocket claimed).
  const [status, setStatus] = React.useState<ConnectionState>("preview");
  const lastSeq = 100;

  React.useEffect(() => {
    const handleOffline = () => setStatus("offline");
    const handleOnline = () => setStatus("preview");
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  const value = React.useMemo(
    () => ({
      status,
      lastSeq,
      setPreviewStatus: setStatus,
    }),
    [status, lastSeq],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={150}>
        <ConnectionContext.Provider value={value}>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              className:
                "!bg-surface-raised !text-foreground !border-border !shadow-lg !rounded-xl",
            }}
          />
        </ConnectionContext.Provider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
