"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, EyeOff, Info } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSignup && name.trim().length < 2) {
      setError("Please enter your display name (at least 2 characters).");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      toast.info(
        `Preview only: ${isSignup ? "POST /api/auth/signup" : "POST /api/auth/login"} is not connected yet.`,
      );
    }, 300);
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
      <h1 className="font-score text-3xl font-bold text-foreground">
        {isSignup ? "Create account" : "Sign in"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {isSignup
          ? "Join Krikbuzz Live to submit predictions and chat in Fan Zone."
          : "Welcome back. Sign in to track your predictions and rank."}
      </p>

      <div className="mt-4 flex items-start gap-2 rounded-lg border border-accent/35 bg-surface-raised px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
        <span>
          Frontend preview form ready for{" "}
          <code className="font-mono text-foreground">
            {isSignup ? "POST /api/auth/signup" : "POST /api/auth/login"}
          </code>
          . No JWT authentication is active yet.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        {isSignup && (
          <div className="space-y-1.5">
            <label htmlFor="auth-name" className="text-sm font-medium text-foreground">
              Display name
            </label>
            <Input
              id="auth-name"
              name="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cricket Fan"
              className="h-11 border-input bg-background text-foreground placeholder:text-text-subtle focus-visible:ring-ring"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="auth-email" className="text-sm font-medium text-foreground">
            Email address
          </label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="fan@example.com"
            className="h-11 border-input bg-background text-foreground placeholder:text-text-subtle focus-visible:ring-ring"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="auth-password" className="text-sm font-medium text-foreground">
            Password
          </label>
          <div className="relative">
            <Input
              id="auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-11 border-input bg-background pr-11 text-foreground placeholder:text-text-subtle focus-visible:ring-ring"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-danger/35 bg-danger-surface px-3 py-2 text-xs font-medium text-foreground"
          >
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={submitting}
          className="h-11 w-full bg-primary font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          {submitting
            ? "Validating…"
            : isSignup
              ? "Create account (Preview)"
              : "Sign in (Preview)"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        {isSignup ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-accent hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Krikbuzz Live?{" "}
            <Link href="/signup" className="font-semibold text-accent hover:underline">
              Create account
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
