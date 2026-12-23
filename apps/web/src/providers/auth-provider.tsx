"use client";

import * as React from "react";
import { apiClient } from "@/lib/api/client";
import type { AuthResponse, LoginRequest, SignupRequest } from "@/lib/api/contracts";

const STORAGE_KEY = "krikbuzz_auth_session";

interface AuthContextValue {
  user: AuthResponse["user"] | null;
  token: string | null;
  isAuthenticated: boolean;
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

/**
 * Client-side session holder for JWT Bearer requests.
 * NOTE: Client-stored role/user metadata is for UI convenience only.
 * All privileged actions (admin simulate, predictions, chat) are enforced strictly server-side.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<{
    token: string;
    user: AuthResponse["user"];
  } | null>(() => {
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
      window.localStorage.removeItem(STORAGE_KEY);
    }
    return null;
  });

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
      login,
      signup,
      logout,
    }),
    [session, login, signup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
