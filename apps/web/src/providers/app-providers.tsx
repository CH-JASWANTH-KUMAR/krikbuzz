"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { IS_DEMO_MODE } from "@/lib/config";
import { AuthProvider } from "./auth-provider";

export type ConnectionState =
  | "preview"
  | "connecting"
  | "live"
  | "syncing"
  | "reconnecting"
  | "offline"
  | "error";

interface ConnectionContextValue {
  status: ConnectionState;
  lastSeq: number;
  setPreviewStatus: (status: ConnectionState) => void;
  setLastSeq: (seq: number) => void;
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

  // Demo mode stays explicitly labelled "preview"; real mode starts at "connecting" (never fake "live").
  const [status, setStatus] = React.useState<ConnectionState>(
    IS_DEMO_MODE ? "preview" : "connecting",
  );
  const [lastSeq, setLastSeq] = React.useState<number>(0);

  React.useEffect(() => {
    const handleOffline = () => setStatus("offline");
    const handleOnline = () => setStatus(IS_DEMO_MODE ? "preview" : "connecting");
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
      setLastSeq,
    }),
    [status, lastSeq],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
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
      </AuthProvider>
    </QueryClientProvider>
  );
}
