"use client";

import * as React from "react";
import { apiClient } from "@/lib/api/client";
import type { AuthResponse, LoginRequest, SignupRequest } from "@/lib/api/contracts";

const STORAGE_KEY = "krikbuzz_auth_session";

interface StoredSession {
  token: string;
  user: AuthResponse["user"];
}

interface AuthContextValue {
  user: AuthResponse["user"] | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  login: (input: LoginRequest) => Promise<AuthResponse>;
  signup: (input: SignupRequest) => Promise<AuthResponse>;
  logout: () => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

function readStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: unknown; user?: unknown };
    if (typeof parsed.token === "string" && parsed.user && typeof parsed.user === "object") {
      return {
        token: parsed.token,
        user: parsed.user as AuthResponse["user"],
      };
    }
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return null;
}

/**
 * Hydration-safe session provider for JWT Bearer requests.
 * Server and initial client render ALWAYS start unauthenticated (`null`), then restore
 * `localStorage` asynchronously in a microtask/effect to eliminate React #418 hydration mismatches.
 *
 * NOTE: Client-stored role/user metadata is for UI convenience only.
 * All privileged actions (admin simulate, predictions, chat) are enforced strictly server-side.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<StoredSession | null>(null);
  const [isHydrated, setIsHydrated] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const restored = readStoredSession();
    queueMicrotask(() => {
      if (!active) return;
      if (restored) setSession(restored);
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistSession = React.useCallback((res: AuthResponse) => {
    setSession({ token: res.token, user: res.user });
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(res));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const login = React.useCallback(
    async (input: LoginRequest) => {
      const res = await apiClient.login(input);
      persistSession(res);
      return res;
    },
    [persistSession],
  );

  const signup = React.useCallback(
    async (input: SignupRequest) => {
      const res = await apiClient.signup(input);
      persistSession(res);
      return res;
    },
    [persistSession],
  );

  const logout = React.useCallback(() => {
    setSession(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token),
      isHydrated,
      login,
      signup,
      logout,
    }),
    [session, isHydrated, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
