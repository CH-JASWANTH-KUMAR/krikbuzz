"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { IS_DEMO_MODE } from "@/lib/config";
import { AuthProvider } from "./auth-provider";

export type ThemeMode = "dark" | "light";

const THEME_STORAGE_KEY = "krikbuzz_theme";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside AppProviders");
  return ctx;
}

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

  // Hydration-safe theme state: SSR and initial client render both start in "dark".
  const [theme, setThemeState] = React.useState<ThemeMode>("dark");

  React.useEffect(() => {
    let active = true;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      queueMicrotask(() => {
        if (!active) return;
        setThemeState(saved);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = React.useCallback(() => {
    setThemeState((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const themeValue = React.useMemo<ThemeContextValue>(
    () => ({ theme, setTheme: setThemeState, toggleTheme }),
    [theme, toggleTheme],
  );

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
    <ThemeContext.Provider value={themeValue}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider delayDuration={150}>
            <ConnectionContext.Provider value={value}>
              <ServiceWorkerRegister />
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
    </ThemeContext.Provider>
  );
}
